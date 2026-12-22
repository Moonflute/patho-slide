import { useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react'
import {planeBox} from './plane'
import { X } from 'lucide-react'
import { clamp, glandAt, intersection, section, inBlock, worldPoint, type Specimen, type Cut, type Stain, type View } from './anatomy'
import type { Overview } from './worker'
import { fieldWidth, sameSection, type OrganView } from './slide'
import {Ink} from './Ink'
import { useSlide,type FirstView } from './useSlide'
import { highlightCell, visibleCells, type CellSite } from './cells'
import { Mark, Navigator, zoomAt, type Measurement, type Tool } from './Navigation'

export function dragHandlers(change: (dx: number, dy: number) => void, pick: (x: number,y: number) => void) {
  return (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 || !e.isPrimary) return
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    const rect=planeBox(el),origin=rect.point(e)
    let dragged = false,frame=0,x=0,y=0
    const flush=()=>{frame=0;change(x,y)}
    el.onpointermove = event => {
      if (event.pointerId !== e.pointerId) return
      const p=rect.point(event),dx=(p.x-origin.x)/rect.width,dy=(p.y-origin.y)/rect.width
      if (Math.hypot(dx,dy) * rect.width > 3) dragged = true
      if (dragged){
        x=dx;y=dy
        if(!frame)frame=requestAnimationFrame(flush)
      }
    }
    el.onlostpointercapture = () => { cancelAnimationFrame(frame);el.onpointermove = el.onpointerup = null }
    el.onpointerup = event => {
      if(frame){cancelAnimationFrame(frame);flush()}
      if (!dragged) pick(rect.point(event).x/rect.width,rect.point(event).y/rect.height)
    }
  }
}

export type ViewerProps = { specimen: Specimen; cut: Cut; selected: number | null; select: (id: number | null) => void }

export function SlideViewer({ firstView,caption,organ,onMap,specimen, cut, cell, pickCell, onSites, compact=false, selected, select, stain, focus, view, change, labels, pickLabel,
  tool='pan', showMap=false, mark, measure, coordinates }: ViewerProps & {
  firstView?:RefObject<FirstView|null>;caption?:string;organ?:OrganView; onMap?:(map:Overview)=>void
  tool?:Tool; showMap?:boolean; mark?:Measurement | null; measure?:(m:Measurement)=>void; coordinates?:RefObject<HTMLSpanElement | null>
  onSites?: (s:CellSite[])=>void; cell?:number|null; pickCell?:(id:number)=>void; compact?:boolean
  stain: Stain; focus: number; view: View; change: (v: View) => void; labels: boolean; pickLabel: (s: string, id?:number) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const overlay = useRef<HTMLCanvasElement>(null)
  const [extend,setExtend]=useState(true)
  const wide=extend&&view.zoom===100
  const { size, tags, frame, overview } = useSlide(canvas, { ...cut, ...view, stain, focus, specimen,wide,...organ }, compact,firstView)
  useEffect(()=>{if(overview)onMap?.(overview)},[overview,onMap])
  useEffect(()=>{
    if (frame?.fine && onSites) onSites(visibleCells(frame.cells,frame.image.width,frame.image.height))
  },[frame,onSites])
  useEffect(()=>{
    if (frame?.fine && overlay.current && cell) highlightCell(overlay.current,frame.cells,frame.image.width,frame.image.height,cell)
  },[frame,cell])
  const width = fieldWidth(view.zoom)
  const height = width * (size.h || 1) / (size.w || 1)
  const plane = section(cut)
  const W = plane.halfWidth
  const target = selected === null ? null : intersection(selected, cut, specimen)
  const pan = (x:number,y:number) => change({ ...view,
    u: clamp(view.u - x*width, -W, W), v: clamp(view.v - y*width, plane.min, plane.max) })
  function pick(x:number,y:number) {
    const v = view.v + (y-.5)*height, u = view.u + (x-.5)*width
    const point=worldPoint(plane,u,v)
    if (!inBlock(point)) return
    if (compact) { pickLabel('대장샘'); return }
    if (frame && pickCell) {
      const cellID = frame.cells[Math.floor(y*frame.image.height)*frame.image.width + Math.floor(x*frame.image.width)]
      if (cellID) { pickCell(cellID); return }
    }
    if(organ) { select(null); return }
    const level = point.y
    const id = glandAt(point.x,point.z,level,specimen)
    if (id !== null) select(id)
    else if(level > -1.42) pickLabel('고유판')
    else select(null)
  }
  const [draft,start] = useState<Measurement | null>(null)
  const pinch = useRef<{span:number;view:View;x:number;y:number} | null>(null)
  function interact(e:PointerEvent<HTMLCanvasElement>) {
    if (tool==='pan' || !measure) return dragHandlers(pan,pick)(e)
    if (e.button!==0 || !e.isPrimary) return
    const el=e.currentTarget, box=planeBox(el)
    const point=(p:{clientX:number;clientY:number})=>({
      u:clamp(view.u+(box.point(p).x-box.width/2)*width/box.width,-W,W),
      v:clamp(view.v+(box.point(p).y-box.height/2)*width/box.width,plane.min,plane.max),
    })
    const a=point(e)
    el.setPointerCapture(e.pointerId)
    el.onpointermove=p=>start({kind:tool,a,b:point(p)})
    el.onpointerup=p=>{
      const b=point(p)
      if (Math.hypot(b.u-a.u,b.v-a.v)*box.width/width>3 && (tool==='length' || a.u!==b.u && a.v!==b.v)) measure({kind:tool,a,b})
    }
    el.onlostpointercapture=()=>{start(null); el.onpointermove=el.onpointerup=null}
  }
  useEffect(()=>{
    const el=canvas.current!
    let total=0, lastTime=0
    function wheel(e:WheelEvent) {
      if (e.ctrlKey || e.metaKey || !e.deltaY) return
      e.preventDefault()
      if (e.timeStamp-lastTime>170 || Math.sign(total)!==Math.sign(e.deltaY)) total=0
      lastTime=e.timeStamp
      total+=e.deltaY*(e.deltaMode?40:1)
      if (Math.abs(total)<45) return
      const zoom=clamp(view.zoom*(total>0?.5:2),100,800)
      total=0
      if (zoom===view.zoom) return
      const box=planeBox(el)
      change(zoomAt(view,cut,zoom,(box.point(e).x)/box.width-.5,(box.point(e).y-box.height/2)/box.width))
    }
    el.addEventListener('wheel',wheel,{passive:false})
    return ()=>el.removeEventListener('wheel',wheel)
  },[view,cut,change])
  const storage=['model',organ?.topic,organ?.disease,!!organ?.altered,specimen,cut.angle,cut.azimuth??0,cut.position].join('/')
  const drawing = draft ?? mark
  const distance = Math.max(1,Math.round(size.w/width))
  const bar = [5,10,20,25,50,100,200,500].filter(d=>d*distance/100<=Math.min(150,size.w*.27)).pop() ?? 5
  return <div className="viewport slide" data-tool={tool}>
    <canvas ref={canvas} tabIndex={0} aria-label={(organ?'장기 모형':'교육용 대장 점막')+' 절편. 드래그하거나 방향키로 이동합니다.'}
      onPointerDown={interact}
      onTouchStart={e=>{
        if (e.touches.length!==2) return
        const el=e.currentTarget, box=planeBox(el)
        el.onpointermove=el.onpointerup=null
        start(null)
        const a=e.touches[0], b=e.touches[1]
        const [x,y]=box.offsets(box.xy((a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2))
        pinch.current={span:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),view,
          x,y}
      }}
      onTouchMove={e=>{
        const initial=pinch.current
        if (!initial?.span || e.touches.length!==2) return
        const a=e.touches[0], b=e.touches[1]
        const scale=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/initial.span
        const zoom=clamp(initial.view.zoom * 2**Math.round(Math.log2(scale)),100,800)
        if (zoom!==view.zoom) change(zoomAt(initial.view,cut,zoom,initial.x,initial.y))
      }}
      onTouchEnd={()=>{pinch.current=null}}
      onTouchCancel={()=>{pinch.current=null}}
      onPointerMove={e=>{
        if (!coordinates?.current) return
        const box=planeBox(e.currentTarget)
        const x=view.u+(box.point(e).x-box.width/2)*width/box.width
        const y=view.v+(box.point(e).y-box.height/2)*width/box.width
        coordinates.current.textContent=wide&&!inBlock(worldPoint(plane,x,y))?'확장 조직 · 3D 블록 외부':inBlock(worldPoint(plane,x,y)) ?
          'X '+((x+W)*100).toFixed(1)+'   Y '+((y-plane.min)*100).toFixed(1)+' µm' : '절편 밖'
      }}
      onPointerLeave={()=>{if(coordinates?.current) coordinates.current.textContent='X —   Y — µm'}}
      onKeyDown={e => {
        if (e.key.startsWith('Arrow')) {
          e.preventDefault()
          pan(e.key === 'ArrowRight' ? -.1 : e.key === 'ArrowLeft' ? .1 : 0, e.key === 'ArrowUp' ? .1 : e.key === 'ArrowDown' ? -.1 : 0)
        }
      }}/>
    {!!cell && frame?.fine && <canvas ref={overlay} className="cell-highlight" aria-hidden="true"/>}
    <div className="markers">
    {target && <div className="highlight" style={{
      left: 50 + 100 * (target.u - view.u) / width + '%', top: 50 + 100 * (target.v - view.v) / height + '%',
      width: (target.width+.08)*100/width + '%', height: 100 * (target.end - target.start + .1) / height + '%'
    }}/>}
    </div>
    {selected !== null && <button className="chosen" onClick={() => select(null)}>
      {target ? '대장샘 ' + (selected + 1) : '절편 밖의 대장샘'} <X size={13}/>
    </button>}
    {!!cell && <button className="chosen" onClick={()=>pickCell?.(cell)}>세포 #{cell}</button>}
    <div className="markers">
    {labels && tool==='pan' && tags.map(l => <button className="tag" key={l.name}
      onClick={() => {
        const id=frame?.cells[Math.round(l.y*frame.image.height)*frame.image.width+Math.round(l.x*frame.image.width)]
        pickLabel(l.name,id)
      }} style={{ left: l.x*100+'%', top: l.y*100+'%' }}>{l.name}</button>)}
    </div>
    <Ink key={storage} storage={storage}
      canvas={canvas} center={view} span={width} scale={bar/100} mark={mark} locked={tool!=='pan'}
      caption={(caption??organ?.topic??specimen)+' · '+stain+' · '+view.zoom+'×'+(wide?' · 확장 조직':'')}/>
    {drawing && <Mark mark={drawing} view={view} w={size.w} h={size.h}/>}
    {view.zoom===100&&<button className="wide-switch" title="3D 블록 주변 조직까지 이어서 생성합니다. 세포 선택은 블록 안에서 가능합니다." aria-pressed={wide} onClick={()=>setExtend(!extend)}>{wide?'넓은 시야 켜짐':'넓은 시야 꺼짐'}</button>}
    <span className="scale"><b>{bar} µm</b><i style={{width:bar*size.w/width/100}}/></span>
    {showMap && overview && sameSection(overview.view,{...overview.view,...cut,stain,specimen,...organ}) &&
      <Navigator image={overview} view={view} cut={cut} height={height} change={change}/>}
  </div>
}
