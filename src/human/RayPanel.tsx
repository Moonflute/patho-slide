import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {Maximize2,Minimize2,RotateCcw} from 'lucide-react'
import {clamp} from '../anatomy'
import {gray,type Data,type RenderRequest,type Surface,type Windowing} from './tomogram'
import {grids,type Vec} from './grid'
import {hitPoint,projectPoint,rayGrid} from './rayCamera'

type Props={worker:Worker;chest:boolean;at:number;cut:number;mode:number;reverse:boolean;large:boolean;onExpand:()=>void
  data:Data;point:Vec;name?:string;pick:(site:Vec)=>void;cross:boolean;enabled:number;win?:Windowing;palette?:number[]}
const initial={yaw:-.42,pitch:.22,zoom:1}

// One in-flight projection and one replaceable request. The slice canvases
// never wait for a ray projection and only the final view gets a fine pass.
function bind(canvas:HTMLCanvasElement,worker:Worker,marker:HTMLElement,source:Data){
  const {study}=source
  const field=rayGrid(grids[study],study)
  let mapped:ImageData|undefined
  let map:Uint32Array|undefined,shown:RenderRequest|undefined,point:Vec|undefined
  const locate=(site?:Vec)=>{
    point=site
    marker.hidden=true
    if(!site||!shown)return
    const [x,y]=projectPoint(field,shown,site)
    if(x<0||x>1||y<0||y>1)return
    marker.style.left=x*100+'%';marker.style.top=y*100+'%'
    marker.hidden=false
  }
  const identify=(x:number,y:number)=>{
    if(!map||!shown||x<0||y<0||x>=1||y>=1)return
    const key=map[Math.floor(y*shown.h)*shown.w+Math.floor(x*shown.w)]
    if(key)return hitPoint(field,key-1)
  }
  const ctx=canvas.getContext('2d',{alpha:false})!
  let seq=0,displayed=0,busy=0,timer=0
  let next:RenderRequest|undefined
  let options:Surface|undefined
  const send=()=>{
    if(busy||!next)return
    if(next.fast)busy=next.seq
    worker.postMessage(next);next=undefined
  }
  const paint=(fast:boolean)=>{
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!options||!w||!h)return
    const pixels=options.mode===2?10368:16000
    const scale=Math.min(devicePixelRatio,(fast?119:481)/Math.min(w,h),Math.sqrt((fast?pixels:222000)/(w*h)))
    next={...options,seq:++seq,fast,w:Math.ceil(w*scale),h:Math.ceil(h*scale)}
    send()
  }
  const update=(state?:Surface)=>{
    if(state)options=state
    clearTimeout(timer)
    if(state?.mode===2&&study==='chest'&&state.win&&shown?.mode===2&&!shown.fast&&map&&mapped&&
      state.yaw===shown.yaw&&state.pitch===shown.pitch&&state.zoom===shown.zoom&&
      state.cut===shown.cut&&state.at===shown.at&&state.reverse===shown.reverse){
      // Each MIP pixel retains the exact voxel responsible for the maximum.
      // A window change needs a lookup, not a second trip through the volume.
      const pixels=new Uint32Array(mapped.data.buffer)
      for(let i=0;i<map.length;i++)pixels[i]=0xff000000+(map[i]?65793*gray(source.pixels[map[i]-1],state.win):0)
      ctx.putImageData(mapped,0,0)
      shown={...shown,win:state.win}
      return
    }
    map=undefined;mapped=undefined
    paint(true)
    timer=window.setTimeout(()=>paint(false),152)
  }
  const receive=({data}:MessageEvent<{frame:Uint32Array<ArrayBuffer>;hits?:Uint32Array;request:RenderRequest}>)=>{
    if(!data.frame)return
    const {w,h,seq,fast}=data.request
    if(seq>displayed&&(fast||!busy)){
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      const img=new ImageData(new Uint8ClampedArray(data.frame.buffer),w,h)
      ctx.putImageData(img,0,0)
      mapped=data.request.mode===2&&data.hits?img:undefined
      displayed=seq
      shown=data.request
      map=data.hits
      locate(point)
      canvas.dataset.mode=String(data.request.mode)
      canvas.dataset.enabled=String(data.request.enabled)
      canvas.dataset.seq=String(seq)
      canvas.dataset.quality=fast?'motion':'fine'
    }
    if(seq===busy)busy=0
    send()
  }
  worker.addEventListener('message',receive)
  const obs=new ResizeObserver(()=>update())
  obs.observe(canvas)
  return {update,identify,locate,close(){
    obs.disconnect();clearTimeout(timer);worker.removeEventListener('message',receive)
  }}
}
export function RayPanel({worker,chest,at,cut,mode,reverse,large,onExpand,data,cross,point,pick,enabled,palette,name,win}:Props){
  const marker=useRef<HTMLSpanElement>(null)
  const ref=useRef<HTMLCanvasElement>(null)
  const system=useRef<ReturnType<typeof bind>>(null)
  const [pose,set]=useState(initial)
  const drag=useRef<number[]>(null)
  useLayoutEffect(()=>{
    const el=ref.current!
    const renderer=bind(el,worker,marker.current!,data)
    system.current=renderer
    const wheel=(e:WheelEvent)=>{e.preventDefault();set(p=>({...p,zoom:clamp(p.zoom*Math.exp(-e.deltaY*.0019),.5,5)}))}
    el.addEventListener('wheel',wheel,{passive:false})
    return ()=>{renderer.close();el.removeEventListener('wheel',wheel);system.current=null}
  },[worker,data])
  useLayoutEffect(()=>{system.current?.locate(cross?point:undefined)},[worker,data,point,cross])
  useEffect(()=>system.current?.update({...pose,at,cut,mode,reverse,enabled,palette,win}),[worker,pose,at,cut,mode,reverse,enabled,palette,win])
  const selectable=mode!==2||chest
  return <div className="mp-cell mp-ray" data-plane={3}>
    <canvas aria-label="볼륨 렌더링. 드래그 또는 방향키로 회전" ref={ref} tabIndex={0} onDoubleClick={onExpand}
      onPointerDown={e=>{
        if(!e.isPrimary)return
        drag.current=[e.clientX,e.clientY,pose.yaw,pose.pitch]
        e.currentTarget.setPointerCapture(e.pointerId)
      }} onPointerMove={e=>{
        const d=drag.current
        if(!d)return
        if(!d[4]&&Math.hypot(e.clientX-d[0],e.clientY-d[1])<=4)return
        d[4]=1
        set(p=>({...p,yaw:d[2]-(e.clientX-d[0])*.009,pitch:clamp(d[3]+(e.clientY-d[1])*.009,-1.57,1.57)}))
      }} onPointerUp={e=>{
        const d=drag.current
        drag.current=null
        if(!d||d[4]||!selectable||!e.isPrimary||e.button!==0)return
        const b=e.currentTarget.getBoundingClientRect()
        const p=system.current?.identify((e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height)
        if(p)pick(p)
      }} onLostPointerCapture={()=>{drag.current=null}}
      onKeyDown={e=>{
        if(!e.key.startsWith('Arrow'))return
        e.preventDefault()
        set(p=>({...p,yaw:p.yaw+(e.key==='ArrowRight'?-.12:e.key==='ArrowLeft'?.12:0),
          pitch:clamp(p.pitch+(e.key==='ArrowUp'?-.12:e.key==='ArrowDown'?.12:0),-1.57,1.57)}))
      }}/>
    <span ref={marker} className="mp-spot" hidden aria-hidden="true"/>
    <b>{mode===2?chest?'MIP':'누적':name?'3D · '+name:'3D'} <small>{Math.round(pose.zoom*100)}%</small></b>
    <div className="mp-hud">
      <button title="입체 영상 초기화" onClick={()=>set(initial)}><RotateCcw/></button>
      <button title={large?'분할 보기':'입체 영상 크게 보기'} onClick={onExpand}>{large?<Minimize2/>:<Maximize2/>}</button>
    </div>
    <div className="mp-help">드래그 회전　·　휠 확대{selectable&&(mode===2?'　·　클릭 최대값 위치':'　·　클릭 단면 이동')}</div>
  </div>
}
