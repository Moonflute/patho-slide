import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {Maximize2,Minimize2,RotateCcw} from 'lucide-react'
import {clamp} from '../anatomy'
import type {RenderRequest,Surface} from './tomogram'

type Props={worker:Worker;chest:boolean;at:number;cut:number;mode:number;reverse:boolean;large:boolean;onExpand:()=>void}
const initial={yaw:-.42,pitch:.22,zoom:1}

// One in-flight projection and one replaceable request. The slice canvases
// never wait for a ray projection and only the final view gets a fine pass.
function bind(canvas:HTMLCanvasElement,worker:Worker){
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
    const scale=Math.min(devicePixelRatio,(fast?119:481)/Math.min(w,h),Math.sqrt((fast?17300:222000)/(w*h)))
    next={...options,seq:++seq,fast,w:Math.ceil(w*scale),h:Math.ceil(h*scale)}
    send()
  }
  const update=(state?:Surface)=>{
    if(state)options=state
    clearTimeout(timer)
    paint(true)
    timer=window.setTimeout(()=>paint(false),152)
  }
  const receive=({data}:MessageEvent<{frame:Uint32Array<ArrayBuffer>;request:RenderRequest}>)=>{
    if(!data.frame)return
    const {w,h,seq,fast}=data.request
    if(seq>displayed&&(fast||!busy)){
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      ctx.putImageData(new ImageData(new Uint8ClampedArray(data.frame.buffer),w,h),0,0)
      displayed=seq
      canvas.dataset.quality=fast?'motion':'fine'
    }
    if(seq===busy)busy=0
    send()
  }
  worker.addEventListener('message',receive)
  const obs=new ResizeObserver(()=>update())
  obs.observe(canvas)
  return {update,close(){
    obs.disconnect();clearTimeout(timer);worker.removeEventListener('message',receive)
  }}
}
export function RayPanel({worker,chest,at,cut,mode,reverse,large,onExpand}:Props){
  const ref=useRef<HTMLCanvasElement>(null)
  const system=useRef<ReturnType<typeof bind>>(null)
  const [pose,set]=useState(initial)
  const drag=useRef<number[]>(null)
  useLayoutEffect(()=>{
    const el=ref.current!
    const renderer=bind(el,worker)
    system.current=renderer
    const wheel=(e:WheelEvent)=>{e.preventDefault();set(p=>({...p,zoom:clamp(p.zoom*Math.exp(-e.deltaY*.0019),.5,5)}))}
    el.addEventListener('wheel',wheel,{passive:false})
    return ()=>{renderer.close();el.removeEventListener('wheel',wheel);system.current=null}
  },[worker])
  useEffect(()=>system.current?.update({...pose,at,cut,mode,reverse}),[worker,pose,at,cut,mode,reverse])
  return <div className="mp-cell mp-ray" data-plane={3}>
    <canvas aria-label="볼륨 렌더링. 드래그 또는 방향키로 회전" ref={ref} tabIndex={0} onDoubleClick={onExpand}
      onPointerDown={e=>{
        if(!e.isPrimary)return
        drag.current=[e.clientX,e.clientY,pose.yaw,pose.pitch]
        e.currentTarget.setPointerCapture(e.pointerId)
      }} onPointerMove={e=>{
        const d=drag.current
        if(!d)return
        set(p=>({...p,yaw:d[2]-(e.clientX-d[0])*.009,pitch:clamp(d[3]+(e.clientY-d[1])*.009,-1.57,1.57)}))
      }} onLostPointerCapture={()=>{drag.current=null}}
      onKeyDown={e=>{
        if(!e.key.startsWith('Arrow'))return
        e.preventDefault()
        set(p=>({...p,yaw:p.yaw+(e.key==='ArrowRight'?-.12:e.key==='ArrowLeft'?.12:0),
          pitch:clamp(p.pitch+(e.key==='ArrowUp'?-.12:e.key==='ArrowDown'?.12:0),-1.57,1.57)}))
      }}/>
    <b>{mode===2?chest?'MIP':'누적':'3D'} <small>{Math.round(pose.zoom*100)}%</small></b>
    <div className="mp-hud">
      <button title="입체 영상 초기화" onClick={()=>set(initial)}><RotateCcw/></button>
      <button title={large?'분할 보기':'입체 영상 크게 보기'} onClick={onExpand}>{large?<Minimize2/>:<Maximize2/>}</button>
    </div>
    <div className="mp-help">드래그 회전　·　휠 확대</div>
  </div>
}
