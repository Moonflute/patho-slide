import {useLayoutEffect,useRef,useState} from 'react'
import {Minus,Plus,Scan,Tags} from 'lucide-react'
import {clamp,type Camera,type Cut,type Stain} from './anatomy'
import {initialCamera,spaceCast} from './volumeView'
import {dragHandlers} from './Viewers'
import {volumeEngine} from './volumeEngine'
import {organLabels} from './atlasCatalog'
import {anchors,type Anchor} from './atlasLabels'
import type {OrganView} from './slide'

type Props={
  organ:OrganView;cut:Cut;stain:Stain;expanded:boolean;onMask:(mask:number)=>void
  initialPose?:{camera:Camera;open:boolean};trackCamera:(c:Camera)=>void
}
export default function AtlasBlock({organ,cut,stain,expanded,onMask,initialPose,trackCamera}:Props){
  const {topic,altered,mask}=organ
  const names=organLabels(topic)
  const initial=initialCamera(topic)
  const [camera,move]=useState(initialPose?.camera??initial)
  const [open,toggle]=useState(initialPose?.open??false)
  useLayoutEffect(()=>trackCamera(camera),[camera,trackCamera])
  const [loaded,ready]=useState(false)
  const [showNames,label]=useState(true)
  const [marks,place]=useState<Anchor[]>([])
  const [focus,setFocus]=useState(0)
  const canvas=useRef<HTMLCanvasElement>(null)
  const hint=useRef<HTMLSpanElement>(null)
  const engine=useRef<ReturnType<typeof volumeEngine>|null>(null)
  const [size,resize]=useState(0)
  const show=expanded&&!mask&&showNames
  function layout(){
    const el=canvas.current!
    if(el.dataset.quality!=='fine'||el.dataset.backend!=='volume'||el.clientWidth<760)return
    const ids=engine.current?.inspect()
    if(ids)place(anchors(ids,el.width,el.height))
  }
  useLayoutEffect(()=>{
    const el=canvas.current!
    engine.current=volumeEngine(el,{topic,altered},()=>{
      ready(true)
      layout()
    })
    const observer=new ResizeObserver(()=>resize(i=>i+1))
    observer.observe(el)
    return ()=>{observer.disconnect();engine.current?.dispose();engine.current=null}
  },[topic,altered])
  useLayoutEffect(()=>{
    const el=canvas.current!
    engine.current?.render({...camera,...cut,open,mask,stain,selected:null})
    if(el.dataset.quality!=='fine'){
      place(prev=>prev.length?[]:prev)
      if(hint.current)hint.current.hidden=true
    }
  },[camera,cut,open,mask,stain,size])
  function zoom(by:number){move(c=>({...c,zoom:clamp(c.zoom*by,.45,4.1)}))}
  function rotate(x:number,y:number){move({...camera,yaw:camera.yaw-x*4,pitch:clamp(camera.pitch+y*3,-1.56,1.56)})}
  function pick(x:number,y:number){
    engine.current?.pick(x,y,region=>{if(region!==null)onMask(mask?0:region+1)})
  }
  return <div className="model-stage atlas-stage">
    <div className="viewport model">
      {!loaded&&<span className="model-loading">조직 모델 불러오는 중…</span>}
      <canvas ref={canvas} tabIndex={0} aria-label="3D 장기 조직. 드래그하거나 방향키로 회전하고 구조를 눌러 분리합니다."
        data-region={mask}
        onKeyDown={e=>{
          if(!e.key.startsWith('Arrow'))return
          e.preventDefault()
          rotate(e.key==='ArrowLeft'?-.05:e.key==='ArrowRight'?.05:0,e.key==='ArrowUp'?-.07:e.key==='ArrowDown'?.07:0)
        }} onPointerDown={dragHandlers(rotate,pick)}
        onPointerLeave={()=>{hint.current!.hidden=true}}
        onPointerMove={e=>{
          const el=e.currentTarget,tip=hint.current!
          tip.hidden=true
          if(e.buttons||e.pointerType==='touch'||el.dataset.quality!=='fine')return
          const ids=engine.current?.inspect()
          if(!ids)return
          const {offsetX:x,offsetY:y}=e.nativeEvent
          const id=ids[Math.floor(y/el.clientHeight*el.height)*el.width+Math.floor(x/el.clientWidth*el.width)]
          if(!id)return
          tip.textContent=names[id-1]
          tip.style.left=clamp(x+12,5,el.clientWidth-120)+'px'
          tip.style.top=(y<50?y+18:y-37)+'px'
          tip.hidden=false
        }}/>
      <span className="atlas-hover" hidden ref={hint}/>
      {show&&marks.map(({id,x,y,side,row})=><div key={id} className={'atlas-key '+side+(focus===id?' active':'')}>
        <svg width="100%" height="100%" aria-hidden="true">
          <line x1={side==='left'?'13%':'87%'} y1={row*100+'%'} x2={x*100+'%'} y2={y*100+'%'}/>
          <circle cx={x*100+'%'} cy={y*100+'%'} r="4"/>
        </svg>
        <button style={{top:row*100+'%'}} onClick={()=>{setFocus(0);onMask(id)}}
          onFocus={()=>setFocus(id)} onBlur={()=>setFocus(0)}
          onPointerEnter={()=>setFocus(id)} onPointerLeave={()=>setFocus(0)}
          aria-label={names[id-1]+' 위치에서 분리'}>{names[id-1]}</button>
      </div>)}
    </div>
    {mask?<button className="region-active" onClick={()=>onMask(0)}>{spaceCast(topic,mask)?'공간 분리':'구조 분리'} · {names[mask-1]} ×</button>:
      <div className="mode-switch">
        <button title="주변 조직 일부를 걷어낸 입체 모형" aria-pressed={!open} onClick={()=>toggle(false)}>전체</button>
        <button aria-pressed={open} onClick={()=>toggle(true)}>단면</button>
      </div>}
    {expanded&&!mask&&<button className="atlas-legend" aria-pressed={showNames} onClick={()=>label(!showNames)}><Tags size={15}/>구조명</button>}
    <div className="atlas-zoom">{Math.round(camera.zoom/initial.zoom*100)}%</div>
    <div className="view-tools">
      <button aria-label="3D 보기 초기화" onClick={()=>move(initial)}><Scan/></button>
      <button aria-label="3D 축소" onClick={()=>zoom(.8)}><Minus/></button>
      <button aria-label="3D 확대" onClick={()=>zoom(1.25)}><Plus/></button>
    </div>
  </div>
}
