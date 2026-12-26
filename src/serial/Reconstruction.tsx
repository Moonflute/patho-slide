import {useLayoutEffect,useRef,useState} from 'react'
import {clamp} from '../anatomy'
import {Minus,Plus,RotateCcw} from 'lucide-react'
import {type GeometryView,engine,origin} from './glands'
import {type Key,basis,glandAt,sequence,stageCamera,surfaceScale} from './series'
import {Stack,type Layers,useSize} from './View'

function Glands({fallback,...view}:GeometryView&{fallback:()=>void}){
  const [ref,{w,h}]=useSize()
  const [wall,show]=useState<HTMLImageElement>()
  useLayoutEffect(()=>{
    const img=new Image()
    img.decoding='async'
    img.onload=()=>show(img)
    img.src='./specimens/seq-margin.webp'
    return ()=>{img.onload=null}
  },[])
  const graphics=useRef<ReturnType<typeof engine>|null>(null)
  useLayoutEffect(()=>{
    const el=ref.current!
    try{
      graphics.current=engine(el)
    }catch{fallback();return}
    el.addEventListener('webglcontextlost',fallback)
    return ()=>{
      el.removeEventListener('webglcontextlost',fallback)
      graphics.current?.dispose();graphics.current=null
    }
  },[ref,fallback])
  useLayoutEffect(()=>{graphics.current?.draw({...view,wall})},[view,w,h,wall])
  return <canvas ref={ref} data-serial="surface" aria-label="네 개의 대장샘 윤곽으로 보간한 입체 표면"/>
}

type Props={id:Key;index:number;images:(HTMLImageElement|undefined)[];image:Layers;selected:number;guides:boolean
  onSelect:(n:number)=>void;pick:(i:number)=>void;onSurface:(v:boolean)=>void;surface:boolean}
export function Reconstruction({id,index,images,image,selected,guides,onSelect,pick,surface,onSurface}:Props){
  const list=sequence(id)
  const [rotation,turn]=useState(stageCamera),[gap,spread]=useState(24)
  const [cut,slice]=useState(true),[solo,isolate]=useState(false)
  const stage=useRef<HTMLDivElement>(null)
  const [noGL,unsupported]=useState(false)
  const [fallback]=useState(()=>()=>unsupported(true))
  const active=surface&&!noGL
  const drag=useRef<{x:number;y:number;sx:number;sy:number}|undefined>(undefined)
  const zoom=(factor:number)=>turn(r=>({...r,zoom:clamp(r.zoom*factor,.5,4)}))
  useLayoutEffect(()=>{
    const el=stage.current!
    function wheel(e:WheelEvent){
      if(e.ctrlKey||e.metaKey)return
      e.preventDefault()
      zoom(Math.exp(-clamp(e.deltaY*(e.deltaMode?18:1),-150,150)*.002))
    }
    el.addEventListener('wheel',wheel,{passive:false})
    return ()=>el.removeEventListener('wheel',wheel)
  },[])
  return <div className="ss-right">
    <div className="ss-row">
      {id==='colon'&&<button aria-pressed={active} disabled={noGL} onClick={()=>onSurface(true)}>샘 표면</button>}
      <button aria-pressed={!active} onClick={()=>onSurface(false)}>절편 배열</button>
      <i/>
      {active&&<button aria-pressed={selected>=0&&solo} disabled={selected<0} onClick={()=>isolate(!solo)}>선택만</button>}
      <button aria-pressed={cut} onClick={()=>slice(!cut)}>{active?'단면 절단':'상층 숨김'}</button>
    </div>
    <div className="ss-geometry" ref={stage} tabIndex={0} aria-label="연속 절편 입체 회전"
      onDoubleClick={()=>turn(stageCamera)}
      onKeyDown={e=>{
        if(e.key==='a'||e.key==='d')turn(r=>({...r,yaw:r.yaw+(e.key==='d'?1:-1)*.15}))
        if(e.key==='w'||e.key==='s')turn(r=>({...r,tilt:clamp(r.tilt+(e.key==='w'?1:-1)*.15,.01,1.54)}))
      }}
      onPointerDown={e=>{
        if(e.button!==0||e.target instanceof Element&&e.target.closest('button'))return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY}
      }}
      onPointerMove={e=>{
        const prev=drag.current
        if(!prev||!e.currentTarget.hasPointerCapture(e.pointerId))return
        const dx=e.clientX-prev.x,dy=e.clientY-prev.y
        turn(r=>({...r,yaw:r.yaw+.009*dx,tilt:clamp(r.tilt-.009*dy,0,1.54)}))
        prev.x=e.clientX;prev.y=e.clientY
      }}
      onLostPointerCapture={()=>{drag.current=undefined}}
      onPointerUp={e=>{
        const prev=drag.current
        if(!prev||!active||Math.hypot(prev.sx-e.clientX,prev.sy-e.clientY)>4)return
        const b=e.currentTarget.getBoundingClientRect(),s=surfaceScale(gap,b.width,b.height,rotation.zoom)
        const ax=(e.clientX-b.left-b.width/2)/s,ay=(e.clientY-b.top-b.height/2)/s
        const [a,c,,m,d,t]=basis(rotation),det=a*d-c*m
        if(Math.abs(det)<.04)return
        for(let i=cut?index:list.length-1;i>=0;i--){
          const v=ay-t*(i-3.5)*gap
          const g=glandAt(list[i],{x:origin.x+(ax*d-c*v)/det,y:origin.y+(a*v-m*ax)/det})
          if(g>=0&&(!solo||selected<0||g===selected)){onSelect(g);break}
        }
      }}>
      {active?<Glands fallback={fallback} rotation={rotation} selected={selected} gap={gap} index={index} cut={cut}
          solo={solo&&selected>=0} low={image.low??image.preview} high={image.high}/>:
        <Stack list={list} index={index} images={images} image={image} rotation={rotation} gap={gap*5} isolate={cut}
          guides={id==='colon'&&guides} selected={selected} pick={pick}/>}
      <span className="ss-caption">#{list[index].n}　{active?'샘 외곽 · 교육용 재구성':'촬영면의 상대 위치'}</span>
      <div className="ss-float">
        <button aria-label="입체 축소" onClick={()=>zoom(.8)}><Minus/></button>
        <button aria-label="입체 회전 초기화" onClick={()=>turn(stageCamera)}><RotateCcw/></button>
        <button aria-label="입체 확대" onClick={()=>zoom(1.25)}><Plus/></button>
      </div>
      <span className="ss-drag">{noGL?'WebGL 미지원 · ':''}드래그 회전　휠 확대</span>
    </div>
    <div className="ss-row ss-gap"><label>표시 간격<input type="range" aria-label="절편 표시 간격" value={gap} min="6" max="46" onChange={e=>spread(+e.target.value)}/></label>
      <small>깊이 비율 임의</small></div>
  </div>
}
