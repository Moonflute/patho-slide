import {useLayoutEffect,useRef,useState,type RefObject} from 'react'
import {filename,type Field as Level,type Vector} from './fields'
import {position,type Model,type Request} from './raster'

export type Container=RefObject<HTMLElement|null>
export type Cache=Partial<Record<Level,Uint8Array>>
export function useBox(root:Container){
  const [box,update]=useState({w:0,h:0})
  useLayoutEffect(()=>{
    const node=root.current!
    function read(){
      const w=node.clientWidth,h=node.clientHeight
      update(b=>b.w===w&&b.h===h?b:{w,h})
    }
    const watch=new ResizeObserver(read)
    watch.observe(node);read()
    return ()=>watch.disconnect()
  },[root])
  return box
}

export function useWheel(root:Container,handler:(event:WheelEvent)=>void){
  const wheel=useRef(handler)
  wheel.current=handler
  useLayoutEffect(()=>{
    const node=root.current!
    function handle(e:WheelEvent){e.preventDefault();wheel.current(e)}
    node.addEventListener('wheel',handle,{passive:false})
    return ()=>node.removeEventListener('wheel',handle)
  },[root])
}

type Rendered=Request&{buffer:ArrayBuffer;serial:number}
type Reply={frame?:Rendered;progress?:number;error?:'volume'|'renderer';ready?:boolean;raw?:Uint8Array}
export function useGrid(level:Level,cache:Cache,retry:number){
  const [raw,store]=useState<Uint8Array|undefined>(cache[level])
  const [progress,advance]=useState(0)
  const [error,fail]=useState<Reply['error']>()
  const [decoder,expose]=useState<Worker>()
  const [ready,activate]=useState<Worker>()
  const receive=useRef<((frame:Rendered)=>void)|null>(null)
  useLayoutEffect(()=>{
    fail(undefined);activate(undefined);advance(0)
    const worker=new Worker(new URL('./surfaceWorker.ts',import.meta.url),{type:'module'})
    expose(worker)
    worker.onerror=()=>fail(cache[level]?'renderer':'volume')
    worker.onmessage=({data}:MessageEvent<Reply>)=>{
      if(data.error)fail(data.error)
      if(data.progress)advance(data.progress)
      if(data.raw){cache[level]=data.raw;store(data.raw)}
      if(data.ready)activate(worker)
      if(data.frame)receive.current?.(data.frame)
    }
    const url=new URL('./specimens/'+filename(level),document.baseURI).href
    if(!cache[level])worker.postMessage({level,url})
    return ()=>{worker.onmessage=null;worker.onerror=null;worker.terminate()}
  },[level,cache,retry])
  return {raw,progress,error,ready,receive,decoder}
}

export function useRaster(grid:ReturnType<typeof useGrid>,model:Model,w:number,h:number,playing:boolean){
  const canvas=useRef<HTMLCanvasElement>(null)
  const live=useRef<Rendered|undefined>(undefined)
  const pool=useRef<{preview?:ArrayBuffer;fine?:ArrayBuffer}>({})
  const requested=useRef(0)
  const [shown,display]=useState<Request>()
  grid.receive.current=frame=>{
    const layer=canvas.current
    if(!layer||frame.fine&&frame.serial!==requested.current)return
    const ctx=layer.getContext('2d')
    if(!ctx)return
    const {w,h,buffer}=frame
    if(layer.width!==w)layer.width=w
    if(layer.height!==h)layer.height=h
    ctx.putImageData(new ImageData(new Uint8ClampedArray(buffer,0,w*h*4),w,h),0,0)
    layer.dataset.quality=frame.fine?'fine':'moving'
    layer.dataset.serial=String(frame.serial)
    if(live.current)pool.current[live.current.fine?'fine':'preview']=live.current.buffer
    live.current=frame
    display(frame)
  }
  const {ready,decoder,raw}=grid
  const initialized=useRef<Worker|undefined>(undefined)
  const visible=!!(w&&h)
  useLayoutEffect(()=>{
    if(!visible||!decoder||!raw||initialized.current===decoder)return
    initialized.current=decoder
    decoder.postMessage({source:raw,level:model.level})
  },[visible,decoder,raw,model.level])

  // Coalesce rapid pointer updates without cancelling the only request
  // every time an event arrives just before the next refresh.
  const sendNext=useRef<(()=>void)|undefined>(undefined)
  const scheduled=useRef<number|undefined>(undefined)
  useLayoutEffect(()=>()=>{
    if(scheduled.current!==undefined)cancelAnimationFrame(scheduled.current)
    scheduled.current=undefined
  },[])
  useLayoutEffect(()=>{
    if(!ready||!(w&&h))return
    const serial=++requested.current
    function send(fine:boolean){
      const key=fine?'fine':'preview'
      const buffer=pool.current[key]
      pool.current[key]=undefined
      const dpr=fine?Math.min(devicePixelRatio,2):1
      ready!.postMessage({...model,w:Math.round(w*dpr),h:Math.round(h*dpr),fine,buffer,serial},buffer?[buffer]:[])
    }
    sendNext.current=()=>send(false)
    scheduled.current??=requestAnimationFrame(()=>{
      scheduled.current=undefined
      sendNext.current?.()
    })
    const full=playing?0:window.setTimeout(()=>{
      // A busy or hidden tab can delay the preview frame beyond this timer.
      // A late coarse job would cancel the fine render in the worker.
      sendNext.current=undefined
      send(true)
    },100)
    return ()=>{sendNext.current=undefined;clearTimeout(full)}
  },[ready,model,w,h,playing])
  function pick(x:number,y:number):Vector|undefined{
    const frame=live.current
    if(!frame||x<0||y<0||x>=1||y>=1)return
    const {w,h,level,buffer}=frame
    const index=new Uint32Array(buffer,w*h*4,w*h)[Math.floor(x*w)+w*Math.floor(y*h)]
    if(index)return position(level,index-1)
  }
  return {canvas,shown,pick}
}
