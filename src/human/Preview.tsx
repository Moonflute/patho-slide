import {lazy,Suspense,useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ChevronRight,Expand,RotateCcw} from 'lucide-react'
import type {CameraRef} from './AnatomyView'

const Interactive=lazy(async()=>{
  const [{AnatomyView,opening},{gross}]=await Promise.all([import('./AnatomyView'),import('./atlas')])
  function Model({name,camera,choose,index,ready}:{ready:()=>void;name:string;camera:React.RefObject<CameraRef|null>;choose:(i:number,title:string)=>void;index:number}){
    const model=gross(name)
    useLayoutEffect(ready,[])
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
  const drag=useRef<{id:number;x:number;y:number;moved:boolean}>(null)
  const pending=useRef<{x:number;y:number;tap?:[number,number]}>({x:0,y:0})
  function flush(){
    if(!cam.current)return
    const {x,y,tap}=pending.current
    if(x||y)cam.current.turn(-x*.008,y*.008)
    if(tap)cam.current.tap(...tap)
    pending.current={x:0,y:0}
  }
  function stop(){clearTimeout(timer.current)}
  function enter(){
    if(started)return
    stop()
    timer.current=window.setTimeout(()=>start(true),175)
  }
  useEffect(()=>stop,[])
  return <div className="ha-thumb" onPointerEnter={enter} onPointerLeave={stop}
    onPointerDown={e=>{
      if((e.target as Element).closest('button,canvas')||drag.current)return
      stop();start(true)
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false}
    }}
    onPointerMove={e=>{
      const d=drag.current
      if(!d||d.id!==e.pointerId)return
      const dx=e.clientX-d.x,dy=e.clientY-d.y
      if(!d.moved&&Math.hypot(dx,dy)<3)return
      drag.current={id:d.id,x:e.clientX,y:e.clientY,moved:true}
      pending.current.x+=dx;pending.current.y+=dy
      flush()
    }}
    onLostPointerCapture={e=>{if(drag.current?.id===e.pointerId)drag.current=null}}
    onPointerUp={e=>{
      const d=drag.current
      if(!d||d.id!==e.pointerId)return
      if(!d.moved){
        const b=e.currentTarget.getBoundingClientRect()
        pending.current.tap=[2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height]
        flush()
      }
      drag.current=null
    }}>
    <img className="ha-poster" src={'./specimens/human-'+name+'.webp'} alt={label} draggable={false} loading="lazy"/>
    {started&&<Suspense fallback={null}><Interactive name={name} camera={cam} ready={flush} choose={(i,s)=>select([i,s])} index={selected}/></Suspense>}
    <button title="장기 모델 확대" className="ha-expand" onClick={open}><Expand/></button>
    <button title="초기 방향" className="ha-home" onClick={()=>{select([0,label]);pending.current={x:0,y:0};cam.current?.home()}}><RotateCcw/></button>
    <button className="ha-info" onClick={open}>{selected?title:label}<ChevronRight/></button>
  </div>
}
