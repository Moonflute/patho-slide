import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {Crosshair,Eye,EyeOff,ExternalLink,Maximize2,Minimize2,Minus,Plus,Scan} from 'lucide-react'
import {useGestures} from '../barrier/gestures'
import {useBox,useWheel} from '../barrier/useGrid'
import {identity,zoomTo} from '../molecular/camera'
import {photoImage} from '../imageRequest'
import {source} from './directory'
import {clamp} from './grid'
import {channelPair,lessons,paperLabels,stains,type Photo} from './photos'

type Props={tab:'wall'|'biopsy';path:string;start:string;link:(s:string)=>void;go:(s:string)=>void}
type Pane={photo:Photo;show:boolean;mark:boolean;side:number;detail:boolean;expand:()=>void;active:boolean}
const base={x:0,y:0,zoom:1,matrix:identity()}

function Field({photo,show,mark,side,detail,expand,active}:Pane){
  const root=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null)
  const [state,set]=useState(base)
  const [loaded,image]=useState<HTMLImageElement>()
  const [error,fail]=useState(false),[attempt,retry]=useState(0)
  const {w,h}=useBox(root)
  const {box,paper,spot}=photo
  const [left,top,width,height]=box
  const factor=state.zoom*Math.min(w/width,h/height)
  const x=(.5+state.x)*w-.5*width*factor,y=(.5+state.y)*h-.5*height*factor
  useEffect(()=>{
    const controller=new AbortController(),{signal}=controller
    image(undefined);fail(false)
    photoImage(source(paper+'.jpg'),signal).then(v=>{if(!signal.aborted)image(v)}).catch(()=>{if(!signal.aborted)fail(true)})
    return ()=>controller.abort()
  },[paper,attempt])
  useLayoutEffect(()=>{
    if(!loaded||!w||!h||!active)return
    const node=canvas.current!
    const dpr=Math.min(2,devicePixelRatio||1,Math.sqrt(1650000/(w*h)))
    const a=Math.round(w*dpr),b=Math.round(h*dpr)
    if(a!==node.width)node.width=a
    if(b!==node.height)node.height=b
    const ctx=node.getContext('2d')!
    ctx.setTransform(a/w,0,0,b/h,0,0)
    ctx.clearRect(0,0,w,h)
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(loaded,left,top,width,height,x,y,width*factor,height*factor)
    node.dataset.quality='fine'
    node.dataset.panel=box.join(',')
  },[loaded,left,top,width,height,factor,x,y,w,h,active,box])
  useWheel(root,e=>{
    const r=root.current!.getBoundingClientRect()
    set(v=>zoomTo(v,Math.exp(-clamp(e.deltaY,-220,220)*.002),(e.clientX-r.left)/w-.5,(e.clientY-r.top)/h-.5))
  })
  const gestures=useGestures({tap:({x,y})=>set(v=>v.zoom>1?base:zoomTo(v,2,x/w-.5,y/h-.5)),
    drag:e=>set(v=>zoomTo({...v,x:v.x+e.dx/w,y:v.y+e.dy/h},e.ratio,e.x/w-.5,e.y/h-.5))})
  const title=show?photo.label:'직장 생검 '+(side+1)
  return <section hidden={!active} className="px-photo" aria-label={title}>
    <div className="px-tool">
      <strong>{title}</strong>
      <span className="px-fill"/>
      <button title="사진 축소" onClick={()=>set(v=>zoomTo(v,1/1.28))}><Minus/></button>
      <button title="사진 맞춤" onClick={()=>set(base)}><Scan/></button>
      <button title="사진 확대" onClick={()=>set(v=>zoomTo(v,1.28))}><Plus/></button>
      <button title={detail?'두 시야로 돌아가기':'이 사진 크게 보기'} aria-pressed={detail} onClick={expand}>{detail?<Minimize2/>:<Maximize2/>}</button>
    </div>
    <div className="px-image px-lens" ref={root} {...gestures}>
      {loaded?<canvas ref={canvas} aria-label={title+' · '+photo.field}/>:
        error?<div className="px-loading-error">사진을 불러올 수 없습니다.<button onClick={()=>retry(attempt+1)}>다시 시도</button></div>:<span className="px-loading">사진 여는 중…</span>}
      {mark&&loaded&&spot&&<span className="px-roi" style={{width:2*factor*spot[2],height:2*factor*spot[2],left:x+factor*(spot[0]-left),top:y+factor*(spot[1]-top)}}/>}
      <span className="px-value px-magnify">{state.zoom.toFixed(1)}배 확대</span>
    </div>
    <div className="px-caption">
      <a href={source(paper+'.jpg')} target="_blank" rel="noreferrer" title={paperLabels[paper]+' · 전체 그림 열기'}>{photo.field}<ExternalLink/></a>
      <small>{paperLabels[paper]}</small>
    </div>
    {show&&<p className="px-explain">{photo.note}</p>}
  </section>
}

export default function Slides({tab,path,start,link,go}:Props){
  const series=lessons[tab]
  const lesson=series.find(v=>v.key===start)??series[0]
  const [mark,flag]=useState(false),[show,reveal]=useState(true)
  const [channel,tint]=useState(3),[focus,select]=useState(-1)
  const multi=lesson.key==='wall-markers'
  const panels=multi?channelPair(channel):lesson.photos
  const compare=(key:string)=>{
    select(-1)
    link(path.slice(8)+'/'+key)
  }
  return <div className="px-study">
    <div className="px-tool px-studies">
      {series.map(s=><button aria-pressed={s===lesson} onClick={()=>compare(s.key)} key={s.key}>{s.title}</button>)}
      <span className="px-fill"/>
      {multi?stains.map((s,i)=><button key={s} aria-pressed={channel===i} onClick={()=>tint(i)}>{s}</button>):
        <button aria-pressed={mark} onClick={()=>flag(!mark)}><Crosshair/>관찰 표시</button>}
      {tab==='biopsy'&&<button aria-pressed={!show} onClick={()=>reveal(!show)}>{show?<EyeOff/>:<Eye/>}{show?'소견 가리기':'소견 보기'}</button>}
    </div>
    <div className="px-task">
      <span>{tab==='biopsy'?'직장 생검':'결장벽 종단면'}</span><strong>{lesson.task}</strong>
    </div>
    <div className="px-photos" data-focus={focus!==-1}>
      {panels.map((photo,i)=><Field key={lesson.key+'-'+i} {...{photo,show,mark,side:i,detail:focus===i,active:focus===-1||focus===i,expand:()=>select(focus===i?-1:i)}}/>)}
    </div>
    <section className="px-summary">
      <p>{show?lesson.detail:'이름과 설명을 가렸습니다. 원 그림에 인쇄된 화살표와 문자는 남아 있습니다. 각 사진의 근거를 말하고 소견 보기를 누르세요.'}</p>
      <div className="px-footlinks">
        <small>공초점 3D와 별도 검체 · 사진을 누르면 확대됩니다.</small>
        <button onClick={()=>go('slide/mucosa')}>대장 점막 전장 H&E</button>
        <button onClick={()=>link('crypt/straight')}>대장샘 3D</button>
      </div>
    </section>
  </div>
}
