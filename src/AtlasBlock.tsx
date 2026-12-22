import {useLayoutEffect,useRef,useState} from 'react'
import {Minus,Plus,Scan} from 'lucide-react'
import {clamp,type Cut,type Stain} from './anatomy'
import {initialCamera,spaceCast} from './volumeView'
import {dragHandlers} from './Viewers'
import {volumeEngine} from './volumeEngine'
import type {OrganView} from './slide'

export default function AtlasBlock({organ,cut,stain}:{organ:OrganView;cut:Cut;stain:Stain}){
  const {topic,altered,mask}=organ
  const initial=initialCamera(topic)
  const [camera,move]=useState(initial)
  const [open,toggle]=useState(false)
  const [loaded,ready]=useState(false)
  const canvas=useRef<HTMLCanvasElement>(null)
  const engine=useRef<ReturnType<typeof volumeEngine>|null>(null)
  const [size,resize]=useState(0)
  useLayoutEffect(()=>{
    const el=canvas.current!
    engine.current=volumeEngine(el,{topic,altered},()=>ready(true))
    const observer=new ResizeObserver(()=>resize(i=>i+1))
    observer.observe(el)
    return ()=>{observer.disconnect();engine.current?.dispose();engine.current=null}
  },[topic,altered])
  useLayoutEffect(()=>{
    engine.current?.render({...camera,...cut,open,mask,stain,selected:null})
  },[camera,cut,open,mask,stain,size])
  function zoom(by:number){move(c=>({...c,zoom:clamp(c.zoom*by,.45,4.1)}))}
  function rotate(x:number,y:number){move({...camera,yaw:camera.yaw-x*4,pitch:clamp(camera.pitch+y*3,-1.56,1.56)})}
  return <div className="model-stage">
    <div className="viewport model">
      {!loaded&&<span className="model-loading">조직 모델 불러오는 중…</span>}
      <canvas ref={canvas} tabIndex={0} aria-label="3D 장기 조직. 드래그하거나 방향키로 회전합니다."
        data-region={mask}
        onKeyDown={e=>{
          if(!e.key.startsWith('Arrow'))return
          e.preventDefault()
          rotate(e.key==='ArrowLeft'?-.05:e.key==='ArrowRight'?.05:0,e.key==='ArrowUp'?-.07:e.key==='ArrowDown'?.07:0)
        }} onPointerDown={dragHandlers(rotate,()=>{})}/>
    </div>
    {mask?<span className="region-active">{spaceCast(topic,mask)?'공간 분리':'구조 분리'}</span>:
      <div className="mode-switch">
        <button title="주변 조직 일부를 걷어낸 입체 모형" aria-pressed={!open} onClick={()=>toggle(false)}>전체</button>
        <button aria-pressed={open} onClick={()=>toggle(true)}>단면</button>
      </div>}
    <div className="view-tools">
      <button aria-label="3D 보기 초기화" onClick={()=>move(initial)}><Scan/></button>
      <button aria-label="3D 축소" onClick={()=>zoom(.8)}><Minus/></button>
      <button aria-label="3D 확대" onClick={()=>zoom(1.25)}><Plus/></button>
    </div>
  </div>
}
