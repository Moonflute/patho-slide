import {useEffect,useImperativeHandle,useLayoutEffect,useMemo,useRef,useState,type PointerEvent,type Ref} from 'react'
import {ChevronDown,ChevronUp,RotateCcw,X} from 'lucide-react'
import {updateInk,type InkFrame} from './ink'
import {clamp} from '../anatomy.ts'
import {scanFor,scans} from '../wsi.ts'
import {tileRoot,tileViewer,type TileState} from '../tiles.ts'
import {at,constrain,distance,fields,limits,oriented,powerText,refocus,scaleBar,slideName,stainFor,type Position,type Size,type SlidePose} from './optics.ts'
import {boxPath,download,drawLegend,drawMarks,enclosed,inScan,inside,selectMark,validPolygon,type Mark,type Tool} from './marks.ts'

export type StageRef={size:()=>Size;export:()=>void;finish:()=>boolean;cancel:()=>boolean}
export type Adjustment={brightness:number;contrast:number;saturation:number}
export const original:Adjustment={brightness:100,contrast:100,saturation:100}
const filter=({brightness,contrast,saturation}:Adjustment)=>brightness===100&&contrast===100&&saturation===100?'none':
  'brightness('+brightness+'%) contrast('+contrast+'%) saturate('+saturation+'%)'
export type Pane=0|1
export const peer=(idx:Pane):Pane=>idx?0:1
type Props={
  ref:Ref<StageRef>;view:SlidePose;idx:Pane;active:boolean;dual:boolean;lock:boolean;masked:boolean;map:boolean;bar:boolean
  activate:()=>void;update:(next:SlidePose)=>void;onClose:()=>void
  tool:Tool;ink:string;marks:Mark[];selected:string;visible:boolean
  commit:(m:Mark)=>void;select:(m?:Mark)=>void;report:(msg:string)=>void
  pointer:(p:Position|null)=>void;adjust:Adjustment
}
export const thumbnail=(key:SlidePose['key'])=>tileRoot(key)+'0/0/0.webp'
function Overview({view,box,jump}:{view:SlidePose;box:Size;jump:(v:SlidePose)=>void}){
  const [closed,toggle]=useState(false)
  const {w,h}=limits(view.key),ratio=w/h
  const corners=[{x:0,y:0},{x:box.w,y:0},{x:box.w,y:box.h},{x:0,y:box.h}]
  const points=corners.map(q=>{const p=at(view,box,q);return (p.x/w*100)+','+(p.y/h*100)}).join(' ')
  function move(e:PointerEvent<HTMLDivElement>){
    const bounds=e.currentTarget.getBoundingClientRect()
    jump(constrain({...view,x:w*(e.clientX-bounds.left)/bounds.width,y:h*(e.clientY-bounds.top)/bounds.height}))
  }
  return <div className={'ps-map'+(closed?' closed':'')} onDoubleClick={e=>e.stopPropagation()}>
    <button title={closed?'탐색도 펼치기':'탐색도 접기'} aria-expanded={!closed} onClick={()=>toggle(!closed)}>
      <span>탐색도</span>{closed?<ChevronDown/>:<ChevronUp/>}
    </button>
    {!closed&&<div className="ps-map-body" title="드래그하여 시야 이동" style={{aspectRatio:ratio,width:(Math.min(1,ratio*1.05)*100)+'%'}}
      onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);move(e)}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))move(e)}}>
      <img src={thumbnail(view.key)} draggable={false} alt="슬라이드 전체 영상"/>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <polygon points={points} fill="#ff22100a" stroke="#c51a0b" vectorEffect="non-scaling-stroke" strokeWidth="1.6"/>
      </svg>
      {view.key!=='colon'&&fields(view.key).map((p,i)=><i key={i} style={{left:p.x/w*100+'%',top:p.y/h*100+'%'}}/>)}
    </div>}
  </div>
}

const origin=(e:{clientX:number;clientY:number},el:HTMLElement)=>{
  const b=el.getBoundingClientRect()
  return {x:e.clientX-b.left,y:e.clientY-b.top}
}
const blank:TileState={sample:0,level:'base',status:'preview',count:0,missing:1}
export function resolution(v:SlidePose,level:TileState['level'],sample=0){
  const mpp=scans[v.key].mpp
  if(level==='mixed')return '혼합 해상도'
  const real=sample||mpp/(level==='detail'?4:1)
  return (level==='detail'||v.key==='colon'&&real===mpp?'원해상도 ':'개요 ')+real.toFixed(2)+' µm/px'
}
function halfway(a:Position,b:Position){return {x:(a.x+b.x)/2,y:(a.y+b.y)/2}}
export default function Stage({ref,view,idx,active,dual,lock,masked,map,bar,activate,update,onClose,tool,ink,marks,selected,visible,commit,select,report,pointer,adjust}:Props){
  const canvas=useRef<HTMLCanvasElement>(null),overlay=useRef<HTMLCanvasElement>(null),area=useRef<HTMLDivElement>(null)
  const [box,resize]=useState({w:1,h:1}),[state,setState]=useState(blank)
  const progress=useRef<HTMLProgressElement>(null),loading=useRef(blank)
  const [draft,sketch]=useState<Mark>(),shape=useRef<Mark|undefined>(undefined)
  const [hover,pointAt]=useState<Position>()
  const [dragging,drag]=useState(false)
  const touches=useRef(new Map<number,Position>())
  const gesture=useRef<{kind:Tool|'pinch';start:Position;lens:SlidePose;span?:number;item?:Mark;last?:Position}|null>(null)
  const engine=useRef<ReturnType<typeof tileViewer>|null>(null)
  const current=useRef(view),zoom=useRef(update),space=useRef(false)
  const {key}=view,mpp=scans[key].mpp,world=oriented(box,view.angle)
  const w=Math.ceil(world.w-1e-6),h=Math.ceil(world.h-1e-6),scale=scaleBar(view.k,box.w)
  const list=useMemo(()=>visible?marks.filter(m=>m.key===key&&m.id!==draft?.id):[],[visible,marks,key,draft?.id])
  const info=resolution(view,state.level,state.sample)
  const surface=filter(adjust)
  function setDraft(m?:Mark){shape.current=m;sketch(m)}
  function move(v:SlidePose){current.current=constrain(v);zoom.current(current.current)}
  function cancel(){
    const had=!!gesture.current||!!shape.current
    touches.current.clear();gesture.current=null;setDraft();pointAt(undefined);drag(false)
    return had
  }
  function finish(){
    const m=shape.current
    if(!m)return false
    if(enclosed(m)&&!validPolygon(m.path)){
      report('점 3개 이상으로 선이 교차하지 않는 영역을 그려 주세요.')
      return false
    }
    if(m.type==='box'&&m.path.some(p=>!inScan(key,p))){
      report('표본 밖을 포함한 사각형입니다. 범위를 줄여 주세요.');cancel();return false
    }
    commit(m);cancel();return true
  }
  useLayoutEffect(()=>{
    current.current=view;zoom.current=update
  })
  useLayoutEffect(()=>{
    const el=area.current!
    const measure=()=>{
      const w=Math.max(1,el.clientWidth),h=Math.max(1,el.clientHeight)
      resize(o=>o.w===w&&o.h===h?o:{w,h})
    }
    measure()
    const ro=new ResizeObserver(measure)
    ro.observe(el)
    function wheel(e:WheelEvent){
      e.preventDefault()
      if(gesture.current)return
      const pos=origin(e,el),v=current.current
      const delta=clamp(e.deltaY*(e.deltaMode===1?15:e.deltaMode===2?120:1),-240,240)
      move(refocus(v,{w:el.clientWidth,h:el.clientHeight},pos,e.shiftKey?{angle:v.angle+delta*.1,k:v.k}:
        {angle:v.angle,k:v.k*Math.exp(delta*(e.ctrlKey?.009:.00235))}))
    }
    function down(e:KeyboardEvent){if(e.code==='Space'&&!/INPUT|TEXTAREA|SELECT|BUTTON/.test((e.target as HTMLElement)?.tagName))space.current=true}
    function release(){space.current=false}
    function up(e:KeyboardEvent){if(e.code==='Space')release()}
    el.addEventListener('wheel',wheel,{passive:false})
    window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',release)
    return ()=>{
      ro.disconnect();el.removeEventListener('wheel',wheel)
      window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',release)
    }
  },[])
  function reportProgress(){
    if(!progress.current)return
    const {count,missing}=loading.current
    progress.current.max=count||1
    progress.current.value=Math.max(0,count-missing)
  }
  useLayoutEffect(reportProgress,[bar,state.status])
  useLayoutEffect(()=>{
    loading.current=blank
    setState(blank)
    engine.current=tileViewer(canvas.current!,()=>{},scanFor(key),next=>{
      // The progress value alone can change on every batch of decoded
      // tiles. Keep the minimap, toolbar and gesture layer out of that work.
      const last=loading.current
      loading.current=next
      reportProgress()
      if(last.sample!==next.sample||last.status!==next.status||last.level!==next.level||last.count!==next.count){
        setState(next)
      }
    })
    return ()=>engine.current?.dispose()
  },[key])
  useLayoutEffect(()=>{
    if(w<2||h<2)return
    engine.current?.set({x:view.x/mpp,y:view.y/mpp,organ:key,zoom:82000/(w*view.k),linked:false},w*view.k,{w,h,k:view.k,angle:view.angle})
  },[view,w,h,mpp,key])
  useEffect(()=>{cancel()},[key,tool])
  useEffect(()=>{if(!active)cancel()},[active])
  const cache=useRef<InkFrame|undefined>(undefined)
  useLayoutEffect(()=>updateInk(overlay.current!,cache,view,box,list,selected,
    draft?.type==='polygon'&&hover?{...draft,path:[...draft.path,hover]}:draft),
    [box,view,list,selected,draft,hover])
  useImperativeHandle(ref,()=>({
    size:()=>box,cancel,finish,
    export(){
      if(state.status!=='fine'||canvas.current?.dataset.quality!=='fine'){report('타일이 모두 로드되면 다시 시도하세요.');return}
      const c=document.createElement('canvas'),ctx=c.getContext('2d')!,r=Math.min(2,Math.max(1,canvas.current!.width/canvas.current!.clientWidth))
      c.width=Math.round(box.w*r);c.height=Math.round((box.h+64)*r)
      ctx.scale(r,r);ctx.save()
      ctx.translate(box.w/2,box.h/2);ctx.rotate(view.angle*Math.PI/180);ctx.filter=surface
      const image=canvas.current!
      ctx.drawImage(image,-image.clientWidth/2,-image.clientHeight/2,image.clientWidth,image.clientHeight)
      ctx.restore()
      drawMarks(ctx,view,box,list)
      drawLegend(ctx,view,{w:box.w,h:box.h+64},info+(surface!=='none'?' · 표시 조정':''))
      c.toBlob(b=>{if(b)download(b,'PS-'+key+'-'+Date.now()+'.png')})
    }
  }))
  function down(e:PointerEvent<HTMLCanvasElement>){
    e.preventDefault()
    if(!active)activate()
    const p=origin(e,e.currentTarget),v=current.current,q=at(v,box,p)
    e.currentTarget.focus({preventScroll:true})
    e.currentTarget.setPointerCapture(e.pointerId)
    touches.current.set(e.pointerId,p)
    const touch=[...touches.current.values()]
    if(touch.length>1){
      const [a,b]=touch
      if(tool!=='polygon')setDraft()
      gesture.current={kind:'pinch',start:halfway(a,b),span:Math.max(1,distance(a,b)),lens:v}
      return
    }
    const use:Tool=(space.current||e.button===1||e.button===2||e.altKey)?'pan':tool
    if(use==='pan'||use==='rotate'||use==='zoom'){
      gesture.current={kind:use,start:p,lens:v}
      drag(true)
      return
    }
    if(!inScan(key,q))return
    if(use==='select'){
      const item=selectMark(q,list,v.k*(e.pointerType==='touch'?14:7))
      select(item)
      if(item)gesture.current={kind:'select',item,start:q,lens:v}
      return
    }
    const m:Mark={id:crypto.randomUUID?.()??String(Date.now())+Math.random(),type:use,key,stroke:ink,path:[q],label:'',angle:v.angle,k:v.k}
    if(use==='point'||use==='count'){commit(m);return}
    if(use==='polygon'){
      const prev=shape.current
      if(!prev)setDraft(m)
      else if(prev.path.length>=3&&distance(prev.path[0],q)<10*v.k)finish()
      else if(prev.path.length<500&&distance(prev.path.at(-1)!,q)>v.k*2)setDraft({...prev,path:[...prev.path,q]})
      pointAt(undefined)
      return
    }
    setDraft(m)
    gesture.current={kind:use,start:p,lens:v}
  }
  function travel(e:PointerEvent<HTMLCanvasElement>){
    const p=origin(e,e.currentTarget),v=current.current,q=at(v,box,p),g=gesture.current
    if(active)pointer(inScan(key,q)?q:null)
    if(touches.current.has(e.pointerId))touches.current.set(e.pointerId,p)
    if(!g){
      if(shape.current?.type==='polygon')pointAt(inside(key,q))
      return
    }
    if(!touches.current.has(e.pointerId))return
    const {start,lens}=g
    if(g.kind==='pinch'){
      const [a,b]=[...touches.current.values()]
      if(a&&b)move(refocus(lens,box,halfway(a,b),{angle:lens.angle,k:lens.k*g.span!/Math.max(1,distance(a,b))},at(lens,box,start)))
    }else if(g.kind==='pan'){
      move(refocus(lens,box,p,lens,at(lens,box,start)))
    }else if(g.kind==='rotate'){
      move({...lens,angle:lens.angle+(p.x-start.x)*.45})
    }else if(g.kind==='zoom'){
      move(refocus(lens,box,start,{angle:lens.angle,k:lens.k*Math.exp((p.y-start.y)/140)}))
    }else if(g.item){
      const path=g.item.path.map(pt=>({x:pt.x+q.x-start.x,y:pt.y+q.y-start.y}))
      if(path.every(pt=>inScan(key,pt)))setDraft({...g.item,path})
    }else if(shape.current){
      const m=shape.current,a=m.path[0],b=inside(key,q)
      if(g.kind==='pen'&&(m.path.length>=10000||distance(m.path.at(-1)!,b)<view.k*1.5))return
      setDraft({...m,path:g.kind==='pen'?[...m.path,b]:g.kind==='box'?boxPath(v,box,a,b):[a,b]})
    }
    g.last=p
  }
  function up(e:PointerEvent<HTMLCanvasElement>){
    const g=gesture.current,p=origin(e,e.currentTarget)
    if(!touches.current.has(e.pointerId))return
    if(g&&g.kind!=='pinch'&&(!g.last||distance(p,g.last)>0))travel(e)
    touches.current.delete(e.pointerId)
    if(!g)return
    if(g.kind==='pinch'&&touches.current.size){
      gesture.current={kind:'pan',start:[...touches.current.values()][0],lens:current.current}
      return
    }
    gesture.current=null;drag(false)
    if(g.kind==='zoom'&&distance(g.start,p)<4){
      move(refocus(g.lens,box,p,{k:g.lens.k*(e.shiftKey?2:.5),angle:g.lens.angle}))
    }
    if(g.item&&shape.current){
      if(distance(g.start,at(g.lens,box,p))>view.k*2)finish()
      else setDraft()
    }else if(g.kind==='ruler'||g.kind==='box'||g.kind==='pen'){
      if(distance(g.start,p)<3&&g.kind!=='pen'||(shape.current?.path.length??0)<2||!finish())setDraft()
    }
  }
  return <div className={'ps-pane'+(active?' current':'')} data-slide={key} data-active={active} onPointerDownCapture={activate}>
    {dual&&<div className="ps-split-title"><b>{idx===0?'A':'B'}</b><span>{masked?'표본 '+(idx+1):slideName(key)}</span>
      <span>{stainFor(key)}</span><strong>{powerText(view)}</strong><button title="이 창 닫기" onClick={onClose}><X/></button></div>}
    <div className="ps-field" ref={area}>
      <canvas className="ps-plate" ref={canvas} style={{filter:surface}} aria-hidden/>
      <canvas ref={overlay} className="ps-ink" aria-hidden/>
      <canvas width={0} height={0} tabIndex={0} className={'ps-draw '+tool+(dragging?' moving':'')}
        aria-label={(masked?'가림 표본':slideName(key))+' '+stainFor(key)+' 슬라이드. 휠로 확대, 드래그로 이동, Shift와 휠로 회전'}
        onFocus={activate} onPointerDown={down} onPointerMove={travel} onPointerUp={up}
        onPointerCancel={cancel} onContextMenu={e=>e.preventDefault()} onPointerLeave={()=>pointer(null)}
        onDoubleClick={e=>{
          if(tool==='polygon'){finish();return}
          if(tool!=='pan')return
          const v=current.current
          move(refocus(v,box,origin(e,e.currentTarget),{angle:v.angle,k:v.k*(e.shiftKey?2:.5)}))
        }}/>
      {map&&<Overview view={view} box={box} jump={move}/>}
      {bar&&<div className="ps-ruler"><span>{scale.label}</span><i style={{width:scale.pixels}}/></div>}
      {bar&&<div className={'ps-source '+state.level} title={lock?'배율과 이동 거리가 연동됩니다':info}>
        {state.status==='preview'&&<progress ref={progress} aria-label="현재 시야 로딩"/>}
        {info}</div>}
      {state.status==='error'&&<button className="ps-retry" onClick={()=>engine.current?.retry()}><RotateCcw/> 타일 다시 읽기</button>}
      {draft?.type==='polygon'&&<div className="ps-polygon-done"><span>꼭짓점 {draft.path.length}개</span>
        <button disabled={draft.path.length<3} onClick={finish}>완료</button><button title="그리기 취소" onClick={cancel}><X/></button></div>}
    </div>
  </div>
}
