import {useEffect,useImperativeHandle,useLayoutEffect,useRef,useState,type Ref} from 'react'
import {clamp} from '../anatomy'
import type {UnitPart,UnitRecord} from './unitIndex'

export type PlateRef={reset:()=>void; zoom:(by:number)=>void; focus:(part:UnitPart)=>void}
type Props={ref:Ref<PlateRef>;unit:UnitRecord;selected:number;colored:boolean;pick:(i:number)=>void;hover:(i:number)=>void;scale:(n:number)=>void}
type Point={x:number;y:number}
const colors=['#1774ad','#c96421','#993d82','#2e8964','#8245b2','#be393b','#377c8a','#96671e','#504f9b','#497321','#b14b5a',
  '#9360a7','#277a78','#53571d','#398ade','#d67486','#775342','#087595','#212b71','#974207','#427446','#8c2d38']
export const swatch=(id:number)=>colors[(id-1)%colors.length]
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y)
const mid=(a:Point,b:Point)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})

async function decode(url:string,w:number,h:number,signal:AbortSignal){
  const r=await fetch(url,{signal})
  if(!r.ok||!r.body)throw Error('map')
  const body=r.body.pipeThrough(new DecompressionStream('deflate'))
  const ids=new Uint8Array(await new Response(body).arrayBuffer())
  if(ids.length!==w*h)throw Error('map size')
  return ids
}

// Rasterise the class mask only when its state changes. Zoom and pan merely
// reposition the two aligned layers, with no per-path DOM or per-frame readback.
function colorize(c:HTMLCanvasElement,data:ImageData,ids:Uint8Array,n:number,chosen:number,all:boolean){
  if(!n||(!chosen&&!all)){c.hidden=true;return}
  c.hidden=false
  const ctx=c.getContext('2d')!
  const table=new Uint8ClampedArray(4*256)
  for(let i=1;i<=n;i++){
    const rgb=parseInt(swatch(i).slice(1),16)
    table.set([rgb>>16,(rgb>>8)&255,rgb&255,chosen?(chosen===i?152:all?12:0):92],4*i)
  }
  const palette=new Uint32Array(table.buffer)
  const pixels=new Uint32Array(data.data.buffer)
  for(let i=0;i<ids.length;i++)pixels[i]=palette[ids[i]]
  ctx.putImageData(data,0,0)
}

export function UnitView(props:Props){
  const {unit,ref,colored,selected}=props
  const {width:w,height:h}=unit
  const base='./specimens/unit-'+unit.key
  const outer=useRef<HTMLDivElement>(null),frame=useRef<HTMLDivElement>(null),overlay=useRef<HTMLCanvasElement>(null)
  const tools=useRef<PlateRef>(null),current=useRef(props)
  const buffer=useRef<ImageData>(null)
  const [ids,ready]=useState<Uint8Array>(),[error,fail]=useState(false),[attempt,retry]=useState(0)
  const [loaded,complete]=useState(false)
  useLayoutEffect(()=>{current.current=props})
  useImperativeHandle(ref,()=>({
    reset:()=>tools.current?.reset(),zoom:k=>tools.current?.zoom(k),focus:p=>tools.current?.focus(p)
  }),[])
  useEffect(()=>{
    const task=new AbortController()
    decode(base+'.vol',w,h,task.signal).then(data=>{if(!task.signal.aborted)ready(data)})
      .catch(()=>{if(!task.signal.aborted)fail(true)})
    return ()=>task.abort()
  },[base,w,h,attempt])
  useLayoutEffect(()=>{
    if(!ids)return
    buffer.current??=new ImageData(w,h)
    colorize(overlay.current!,buffer.current,ids,Math.max(...unit.parts.map(p=>p.id)),selected,colored)
  },[ids,selected,colored,unit,w,h])
  useLayoutEffect(()=>{
    const el=outer.current!,pan=frame.current!
    const fingers=new Map<number,Point>()
    let width=1,height=1,fit=1,k=1,x=w/2,y=h/2,raf=0
    let press:Point|undefined,moved=false
    const draw=()=>{
      raf=0
      x=clamp(x,Math.min(w*.5,width*.3/k),Math.max(w*.5,w-width*.3/k))
      y=clamp(y,Math.min(h*.5,height*.3/k),Math.max(h*.5,h-height*.3/k))
      pan.style.transform='translate3d('+(width/2-x*k)+'px,'+(height/2-y*k)+'px,0) scale('+k+')'
      current.current.scale(Math.round(k/fit*100))
    }
    const refresh=()=>{if(!raf)raf=requestAnimationFrame(draw)}
    const reset=()=>{k=fit;x=w*.5;y=h*.5;refresh()}
    const change=(by:number,p:Point,q=p)=>{
      const nk=clamp(k*by,fit,Math.max(3.6,fit*12))
      x+=(p.x-width/2)/k-(q.x-width/2)/nk
      y+=(p.y-height/2)/k-(q.y-height/2)/nk
      k=nk;refresh()
    }
    const point=(e:MouseEvent)=>{const r=el.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}}
    const hit=(p:Point)=>{
      const u=Math.floor(x+(p.x-width/2)/k),v=Math.floor(y+(p.y-height/2)/k)
      return u>=0&&v>=0&&u<w&&v<h&&ids?ids[v*w+u]:0
    }
    const wheel=(e:WheelEvent)=>{
      e.preventDefault()
      const n=e.deltaY*(e.deltaMode===1?21:e.deltaMode===2?240:1)
      change(Math.exp(clamp(-n*.0023,-.84,.84)),point(e))
    }
    const down=(e:PointerEvent)=>{
      if(e.button!==0||fingers.size>=2||e.target instanceof HTMLButtonElement)return
      el.setPointerCapture(e.pointerId)
      press=point(e);fingers.set(e.pointerId,press)
      moved=fingers.size>1
    }
    const drag=(e:PointerEvent)=>{
      const p=point(e),prev=fingers.get(e.pointerId)
      if(!prev){current.current.hover(hit(p));return}
      const other=Array.from(fingers).find(([id])=>id!==e.pointerId)?.[1]
      if(!moved&&press&&gap(press,p)<3)return
      current.current.hover(0);moved=true
      fingers.set(e.pointerId,p)
      if(other)change(gap(p,other)/Math.max(2,gap(prev,other)),mid(other,prev),mid(other,p))
      else change(1,prev,p)
    }
    const release=(e:PointerEvent)=>{
      if(!fingers.delete(e.pointerId))return
      if(!moved&&e.type==='pointerup')current.current.pick(hit(point(e)))
      moved=true
    }
    const key=(e:KeyboardEvent)=>{
      if(e.key==='0'||e.key==='Home')reset()
      else if(['+','=','-'].includes(e.key))tools.current?.zoom(e.key==='-'?.8:1.25)
      else if(e.key.startsWith('Arrow')){
        x+=(e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0)*65/k
        y+=(e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0)*65/k
        refresh()
      }else return
      e.preventDefault()
    }
    tools.current={reset,zoom:by=>change(by,{x:width/2,y:height/2}),focus:part=>{
      x=part.x;y=part.y;k=clamp(Math.min(width,height)/Math.max(65,20*part.r),fit,Math.min(2.05,fit*6.5))
      refresh()
    }}
    const observer=new ResizeObserver(()=>{
      const relative=k/fit
      width=el.clientWidth;height=el.clientHeight
      fit=Math.max(.01,Math.min((width-8)/w,(height-8)/h))
      k=relative*fit;refresh()
    })
    observer.observe(el)
    const ctrl=new AbortController(),opts={signal:ctrl.signal}
    el.addEventListener('wheel',wheel,{passive:false,...opts})
    el.addEventListener('keydown',key,opts)
    el.addEventListener('pointerdown',down,opts);el.addEventListener('pointermove',drag,opts)
    el.addEventListener('pointerleave',()=>current.current.hover(0),opts)
    el.addEventListener('pointerup',release,opts);el.addEventListener('pointercancel',release,opts)
    el.addEventListener('lostpointercapture',release,opts)
    el.addEventListener('dblclick',e=>change(1.9,point(e)),opts)
    return ()=>{ctrl.abort();observer.disconnect();cancelAnimationFrame(raf);tools.current=null}
  },[w,h,ids])
  return <div className="hu-viewport" ref={outer} role="group" aria-label={unit.ko+' 도해'} tabIndex={0} data-loaded={!!(ids&&loaded)}>
    <div ref={frame} style={{width:w,height:h}}>
      <img key={attempt} src={base+'.webp'} alt={unit.en} draggable={false} onLoad={()=>complete(true)} onError={()=>fail(true)}/>
      <canvas ref={overlay} width={w} height={h} hidden={!ids} aria-hidden/>
    </div>
    {error?<button onPointerDown={e=>e.stopPropagation()} onClick={()=>{fail(false);retry(attempt+1)}}>도해 다시 불러오기</button>:
      (!ids||!loaded)&&<span>조직 지도 여는 중…</span>}
  </div>
}
