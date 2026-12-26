import {lazy,Suspense,useEffect,useRef,useState} from 'react'
import {ChevronRight,Expand,RotateCcw} from 'lucide-react'
import type {CameraRef} from './AnatomyView'

const Interactive=lazy(async()=>{
  const [{AnatomyView,opening},{gross}]=await Promise.all([import('./AnatomyView'),import('./atlas')])
  function Model({name,camera,choose,index}:{name:string;camera:React.RefObject<CameraRef|null>;choose:(i:number,title:string)=>void;index:number}){
    const model=gross(name)
    return <AnatomyView ref={camera} model={model} flags={{...opening(model),choice:index}}
      onPick={i=>choose(index===i?0:i,model.parts[i-1]?.ko??model.name)} small/>
  }
  return {default:Model}
})
export default function Preview({name,label,open}:{name:string;label:string;open:()=>void}){
  const [[selected,title],select]=useState<[number,string]>([0,label])
  const cam=useRef<CameraRef>(null)
  const [started,start]=useState(false)
  const timer=useRef(0)
  function stop(){clearTimeout(timer.current)}
  function enter(){
    if(started)return
    stop()
    timer.current=window.setTimeout(()=>start(true),175)
  }
  useEffect(()=>stop,[])
  return <div className="ha-thumb" onPointerEnter={enter} onPointerLeave={stop}
    onPointerDown={event=>{if(!(event.target as Element).closest('button'))start(true)}}>
    <img className="ha-poster" src={'./specimens/human-'+name+'.webp'} alt={label} draggable={false} loading="lazy"/>
    {started&&<Suspense fallback={null}><Interactive name={name} camera={cam} choose={(i,s)=>select([i,s])} index={selected}/></Suspense>}
    <button title="장기 모델 확대" className="ha-expand" onClick={open}><Expand/></button>
    <button title="초기 방향" className="ha-home" onClick={()=>{select([0,label]);cam.current?.home()}}><RotateCcw/></button>
    <button className="ha-info" onClick={open}>{selected?title:label}<ChevronRight/></button>
  </div>
}
