import {useEffect,useRef,useState} from 'react'
import type {Cut,Specimen,Stain} from './anatomy'
import type {OrganView} from './slide'

const positions=[20,35,50,65,80]
export function SerialSections({cut,onCut,specimen,organ,stain}:{
  cut:Cut;onCut:(c:Cut)=>void;stain:Stain;specimen?:Specimen;organ?:OrganView
}){
  const [open,toggle]=useState(false)
  const ref=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if(!open)return
    const worker=new Worker(new URL('./serialWorker.ts',import.meta.url),{type:'module'})
    worker.onmessage=({data:{position,image}})=>{
      const el=ref.current?.querySelectorAll('canvas')[positions.indexOf(position)]
      if(!el)return
      el.width=image.width;el.height=image.height
      el.getContext('2d')!.putImageData(image,0,0)
    }
    worker.postMessage({positions,view:{...cut,...organ,stain,specimen}})
    return ()=>worker.terminate()
  },[open,cut.angle,cut.azimuth,organ?.topic,organ?.altered,organ?.mask,stain,specimen])
  return <div className="serial-sections">
    <button aria-expanded={open} onClick={()=>toggle(!open)}>연속 절편 {open?'접기':'보기'}</button>
    {open&&<div className="slice-strip" ref={ref}>{positions.map(position=>
      <button key={position} aria-pressed={position===cut.position} onClick={()=>onCut({...cut,position})}>
        <canvas/>{position}%</button>)}</div>}
  </div>
}
