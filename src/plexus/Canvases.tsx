import {useLayoutEffect,useMemo,useRef,useState,type Dispatch,type SetStateAction} from 'react'
import {useBox,useWheel} from '../barrier/useGrid'
import {useGestures} from '../barrier/gestures'
import {rotate,zoomTo} from '../molecular/camera'
import {bounded,clamp,distance,position,scale,section,type Vec} from './grid'
import {depthAxis} from './grid'
import {footprint,framing,project,type View,type Result,type Model} from './raster'
import {flat,scaleBar,type Flat,type Point} from './panes'
import {detailedSection} from './native'
import {useNative} from './useNative'
import {useDraw} from './useField'
import type {DisplayState} from './learning'
import type {Specimen} from './directory'

function Ruler({factor,w}:{factor:number;w:number}){
  const s=scaleBar(factor,w)
  return <span className="px-ruler"><i style={{width:s.width}}/>{s.length} μm</span>
}
function Target({x,y}:{x:number;y:number}){
  return <span className="px-marker" style={{left:x,top:y}} aria-hidden="true"/>
}
function pixels(w:number,h:number,buffer:ArrayBufferLike){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const ctx=canvas.getContext('2d')!
  const image=ctx.createImageData(w,h)
  image.data.set(new Uint8ClampedArray(buffer,0,w*h*4))
  ctx.putImageData(image,0,0)
  return canvas
}
type Base={id:Specimen;state:DisplayState;locate:(p:Vec)=>void;cross:boolean;active:boolean}
type SectionProps=Base&{
  data:Uint8Array;running:boolean;jump:number;view:Flat;set:Dispatch<SetStateAction<Flat>>;step:(n:number)=>void
  measure:boolean;marks:Vec[];mark:(val:Vec[])=>void
}
export function Optical({id,state,data,running,jump,view,set,step,locate,cross,measure,marks,mark,active}:SectionProps){
  const root=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null)
  const size=useBox(root),{w,h}=size
  const {axis,p,channels,gain,smooth,mono,radius}=state,at=p[axis]
  const {raw,failed,reload}=useNative(data,id,p[2],active&&!running&&axis===2&&!radius)
  const transform=flat(id,axis,size,view)
  const point=transform.screen(p),pitch=scale(id)[axis]
  const applied=useRef(0)
  useLayoutEffect(()=>{
    if(!active||!w||!h||applied.current===jump)return
    applied.current=jump
    if(point.x<20||point.x>w-20||point.y<20||point.y>h-20){
      set(v=>({...v,x:v.x+.5-point.x/w,y:v.y+.5-point.y/h}))
    }
  },[active,w,h,jump,point.x,point.y,set])
  const sample=useMemo(()=>{
    if(!active)return
    const image=raw?detailedSection(id,raw,{channels,gain,smooth,mono}):section(data,{id,axis,at,radius},{channels,gain,smooth,mono})
    return pixels(image.w,image.h,image.image.buffer)
  },[data,id,axis,at,radius,channels,gain,smooth,mono,active,raw])
  useLayoutEffect(()=>{
    if(!w||!h||!sample)return
    const layer=canvas.current!,ctx=layer.getContext('2d')!
    const ratio=Math.min(2,devicePixelRatio||1,Math.sqrt(1700000/(w*h)))
    const a=Math.round(w*ratio),b=Math.round(h*ratio)
    if(layer.width!==a)layer.width=a
    if(layer.height!==b)layer.height=b
    ctx.setTransform(a/w,0,0,b/h,0,0)
    ctx.clearRect(0,0,w,h)
    ctx.imageSmoothingEnabled=view.zoom<4
    const t=flat(id,axis,{w,h},view)
    ctx.drawImage(sample,t.x,t.y,t.w,t.h)
    layer.dataset.quality='fine'
    layer.dataset.slice=String(at)
    layer.dataset.source=raw?'native':'grid'
  },[sample,w,h,view,axis,id,at,raw])
  useWheel(root,e=>{
    if(e.shiftKey){step(e.deltaY>0?1:-1);return}
    const b=root.current!.getBoundingClientRect()
    const f=Math.exp(-clamp(e.deltaY,-240,240)*.002)
    set(v=>zoomTo({...v,matrix:[]},f,(e.clientX-b.left)/w-.5,(e.clientY-b.top)/h-.5))
  })
  function choose(m:Point){
    const found=transform.grid(m,at)
    if(!found)return
    if(measure)mark(marks.length===1?[marks[0],found]:[found])
    else locate(found)
  }
  const gestures=useGestures({tap:choose,drag:e=>{
    set(v=>zoomTo({...v,matrix:[],x:v.x+e.dx/w,y:v.y+e.dy/h},e.ratio,e.x/w-.5,e.y/h-.5))
  }})
  const dots=marks.map(transform.screen)
  const note=measure?marks.length===2?distance(id,marks[0],marks[1]).toFixed(1)+' μm':marks.length?'끝점 선택':'시작점 선택':''
  return <div ref={root} className="px-image px-optical" {...gestures} aria-label="공초점 단면">
    <canvas ref={canvas} aria-label="드래그로 이동, 클릭으로 관찰 위치 선택, 휠로 확대, Shift와 휠로 깊이 이동"/>
    {cross&&!measure&&<Target {...point}/>}
    {measure&&<svg className="px-lines">
      {dots.length===2&&<line x1={dots[0].x} y1={dots[0].y} x2={dots[1].x} y2={dots[1].y}/>}
      {dots.map((q,i)=><circle key={i} cx={q.x} cy={q.y} r={3}/>)}
    </svg>}
    {note&&<span className="px-value px-distance">{note}</span>}
    <span className="px-value px-origin">{depthAxis[axis]} {(at*pitch).toFixed(1)} μm{radius?' · 최대강도':raw?' · 원본 간격':' · 2×2 평균'}</span>
    {failed&&<button className="px-refetch" onClick={reload}>정밀 단면 다시 받기</button>}
    <Ruler factor={transform.factor} w={w}/>
    <span className="px-value px-magnify">{Math.round(view.zoom*100)}%</span>
  </div>
}

function Gizmo({matrix:m}:{matrix:number[]}){
  return <svg className="px-orient" width="69" height="69" viewBox="0 0 69 69" aria-label="입체 방향">
    {['X','Y','Z'].map((name,i)=><g key={i} transform="translate(34,34)" color={['#feae9a','#a2db94','#9cd0ff'][i]}>
      <line x2={m[i]*22} y2={m[i+3]*22} stroke="currentColor"/>
      <text textAnchor="middle" x={m[i]*29} y={4+m[i+3]*29} fill="currentColor">{name}</text>
    </g>)}
  </svg>
}
type VolumeProps=Base&{worker:Worker|null;result?:Result;model:Model;set:Dispatch<SetStateAction<View>>;stop:()=>void}
export function Volume({state,worker,id,result,model,set,locate,cross,stop,active}:VolumeProps){
  const root=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null)
  const {w,h}=useBox(root)
  const {p,axis}=state
  const [miss,report]=useState(false)
  useDraw(active?worker:null,model,w,h)
  useLayoutEffect(()=>{
    if(!result||!active)return
    const {w,h,buffer}=result
    const node=canvas.current!,ctx=node.getContext('2d')!
    if(node.width!==w)node.width=w
    if(node.height!==h)node.height=h
    const image=ctx.createImageData(w,h)
    image.data.set(new Uint8ClampedArray(buffer,0,w*h*4))
    ctx.putImageData(image,0,0)
    node.dataset.quality=result.fine?'fine':'motion'
    node.dataset.seq=String(result.seq)
    node.dataset.ms=String(Math.round(result.elapsed))
    node.dataset.cut=result.trim?result.axis+'-'+result.at+'-'+result.trim:'none'
    report(false)
  },[result,active])
  useWheel(root,e=>{
    const b=root.current!.getBoundingClientRect()
    stop()
    set(v=>zoomTo(v,Math.exp(-clamp(e.deltaY,-240,240)*.002),(e.clientX-b.left)/w-.5,(e.clientY-b.top)/h-.5))
  })
  const gestures=useGestures({
    down:stop,
    drag:({dx,dy,pan,ratio,x,y})=>set(v=>{
      if(pan)return zoomTo({...v,x:v.x+dx/w,y:v.y+dy/h},ratio,x/w-.5,y/h-.5)
      return {...v,matrix:rotate(v.matrix,dx*.009,-dy*.009)}
    }),
    tap:({x,y})=>{
      if(!result)return
      const i=clamp(Math.floor(y*result.h/h),0,result.h-1)*result.w+clamp(Math.floor(x*result.w/w),0,result.w-1)
      const hit=new Uint32Array(result.buffer,result.w*result.h*4)[i]
      report(!hit)
      if(hit)locate(bounded(id,position(id,hit-1)))
    }
  })
  const frame={...(result??model),w,h}
  const point=project(frame,p)
  const corner=footprint(id,axis,p[axis]).map(q=>project(frame,q))
  const content=corner.map(([x,y])=>x+','+y).join(' ')
  const factor=framing(frame).factor/scale(id)[0]
  return <div ref={root} className="px-image px-space" {...gestures}>
    <canvas ref={canvas} aria-label="드래그로 회전, Shift와 드래그로 이동, 휠로 확대, 신호를 클릭해 단면으로 이동"/>
    {!result&&<span className="px-loading">입체 재구성 중…</span>}
    {result&&<>
      {state.plane&&<svg className="px-lines" aria-label="단면 위치"><polygon points={content}/></svg>}
      {cross&&<Target x={point[0]} y={point[1]}/>}
      <Gizmo matrix={frame.matrix}/>
      {miss&&<span className="px-value px-miss">밝은 구조 위를 선택하세요</span>}
      <Ruler factor={factor} w={w}/>
      <span className="px-value px-magnify">{Math.round(frame.zoom*100)}%</span>
    </>}
  </div>
}
