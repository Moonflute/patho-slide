import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {source,type Specimen} from './directory'
import type {Model,Frame,Result} from './raster'

export type Cache=Map<Specimen,Uint8Array>
type Reply={raw?:Uint8Array;found?:boolean;ready?:boolean;error?:'volume'|'renderer';result?:Result}

export function useField(id:Specimen,cache:Cache,want3d:boolean){
  const worker=useRef<Worker|null>(null)
  const [version,reload]=useState(0)
  const [data,set]=useState<Uint8Array|undefined>(()=>cache.get(id))
  const [error,fail]=useState<Reply['error']>()
  const [loaded,found]=useState(false),[ready,setup]=useState(false)
  const [result,receive]=useState<Result>()
  const started=useRef(false)
  useLayoutEffect(()=>{
    const current=new Worker(new URL('./volumeWorker.ts',import.meta.url),{type:'module'})
    worker.current=current
    const cached=cache.get(id)
    set(cached);receive(undefined);fail(undefined)
    found(false);setup(false);started.current=false
    current.onerror=()=>fail(cache.has(id)?'renderer':'volume')
    current.onmessage=({data:r}:MessageEvent<Reply>)=>{
      if(r.error){fail(r.error);return}
      if(r.result){receive(r.result);return}
      if(r.ready){setup(true);return}
      const raw=r.raw??cached
      if(raw){
        cache.delete(id)
        cache.set(id,raw)
        if(cache.size>2)cache.delete(cache.keys().next().value!)
        set(raw);found(true)
      }
    }
    current.postMessage({url:new URL(source(id+'.vol'),document.baseURI).href,id,cached})
    return ()=>{
      current.onmessage=current.onerror=null
      worker.current=null
      current.terminate()
    }
  },[id,cache,version])
  useEffect(()=>{
    if(!loaded||!want3d||started.current||error)return
    worker.current?.postMessage({draw:true})
    started.current=true
  },[loaded,want3d,error])
  return {worker:ready&&!error?worker.current:null,data,result,error,retry:()=>reload(n=>n+1)}
}

export function useDraw(worker:Worker|null,model:Model,w:number,h:number){
  const serial=useRef(0)
  const {id,axis,trim,at,smooth,channels,gain,mono,matrix,x,y,zoom,projection,surface}=model
  // Moving a crosshair or scrubbing XY with clipping off changes the
  // vector overlay only. Never re-integrate a whole volume in that case.
  const slice=trim?at:0,cut=trim?axis:2
  useLayoutEffect(()=>{
    if(!worker||!w||!h)return
    const ratio=Math.min(devicePixelRatio||1,Math.sqrt(225000/(w*h)))
    const stamp=++serial.current
    const frame:Frame={
      id,axis:cut,trim,at:slice,smooth,channels,gain,mono,matrix,x,y,zoom,projection,surface,
      seq:stamp,w:Math.max(1,Math.round(w*ratio)),h:Math.max(1,Math.round(h*ratio)),fine:false
    }
    const raf=requestAnimationFrame(()=>worker.postMessage(frame))
    const timer=window.setTimeout(()=>{
      // A throttled animation frame must not supersede the settled view.
      cancelAnimationFrame(raf)
      worker.postMessage({...frame,fine:true})
    },116)
    return ()=>{cancelAnimationFrame(raf);clearTimeout(timer)}
  },[worker,id,cut,trim,slice,smooth,channels,gain,mono,matrix,x,y,zoom,projection,surface,w,h])
}
