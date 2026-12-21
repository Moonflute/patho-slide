import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Maximize, Minimize, Minus, Plus, Scan, X } from 'lucide-react'
import { clamp, glandAt, glands, intersection, profile, section, W, type Specimen, type Cut, type Stain, type View } from './anatomy'
import { createModel, home, type Camera } from './model'
import { createFallback } from './fallback'
import { fieldWidth } from './slide'
import { useSlide } from './useSlide'
import { Axes } from './Icons'
import { highlightCell, visibleCells, type CellSite } from './cells'

export function Panel({ title, icon, expanded, expand, toggle, enabled, onToggle, children }: {
  title: string; icon: ReactNode; expanded: boolean; expand: () => void
  toggle: string; enabled: boolean; onToggle: () => void; children: ReactNode
}) {
  return <section className={'panel' + (expanded ? ' expanded' : '')} aria-label={title}>
    <header className="panel-header">
      <h2>{icon}{title}</h2>
      <button className="switch" role="switch" aria-checked={enabled} onClick={onToggle}>
        {toggle}<span/>
      </button>
      <i className="divider"/>
      <button className="icon-button" aria-label={title + (expanded ? ' 축소' : ' 전체 화면')} title={expanded ? '축소' : '전체 화면'} onClick={expand}>
        {expanded ? <Minimize/> : <Maximize/>}
      </button>
    </header>
    {children}
  </section>
}

function dragHandlers(change: (dx: number, dy: number) => void, pick: (x: number,y: number) => void) {
  return (e: PointerEvent<HTMLCanvasElement>) => {
    if (e.button !== 0 || !e.isPrimary) return
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    const rect = el.getBoundingClientRect()
    let dragged = false
    el.onpointermove = event => {
      const dx = (event.clientX - e.clientX) / rect.width, dy = (event.clientY - e.clientY) / rect.width
      if (Math.hypot(dx,dy) * rect.width > 3) dragged = true
      if (dragged) change(dx,dy)
    }
    el.onlostpointercapture = () => { el.onpointermove = el.onpointerup = null }
    el.onpointerup = event => {
      if (!dragged) pick((event.clientX-rect.left)/rect.width, (event.clientY-rect.top)/rect.height)
    }
  }
}

type ViewerProps = { specimen: Specimen; cut: Cut; selected: number | null; select: (id: number | null) => void }

export function ModelViewer({ specimen, cut, selected, select, moving, camera, change }: ViewerProps & {
  moving: boolean; camera: Camera; change: (c:Camera) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<ReturnType<typeof createModel | typeof createFallback> | null>(null)
  const motion = useRef(0)
  const visible = useRef(true)
  const [size,resize] = useState(0)
  useEffect(() => {
    const el = canvas.current!
    engine.current = el.getContext('webgl2', { alpha: true, antialias: true }) ? createModel(el,specimen) : createFallback(el,specimen)
    const observer = new ResizeObserver(() => resize(i => i+1))
    observer.observe(el)
    const visibility = new IntersectionObserver(([entry]) => { visible.current = entry.isIntersecting })
    visibility.observe(el)
    return () => { visibility.disconnect(); observer.disconnect(); engine.current?.dispose() }
  }, [specimen])
  useEffect(() => {
    const draw = () => engine.current?.render({ ...camera, ...cut, selected, motion: Math.sin(motion.current) * .006 })
    draw()
    if (!moving) return
    const timer = window.setInterval(() => {
      if (!document.hidden && visible.current) { motion.current += .095; draw() }
    }, 75)
    return () => clearInterval(timer)
  }, [camera, cut, moving, selected, size, specimen])
  const rotate = (x: number, y: number) => change({ ...camera, yaw: camera.yaw - x * 5, pitch: clamp(camera.pitch + y * 4, .05, 1.54) })
  const zoom = (factor: number) => change({ ...camera, zoom: clamp(camera.zoom * factor, .55, 2.5) })
  return <div className="viewport model">
    <canvas ref={canvas} tabIndex={0} aria-label="3D 대장 점막 모형. 드래그하거나 방향키로 회전합니다."
      onPointerDown={dragHandlers(rotate, (x,y) => {
        const p = engine.current?.pick(x,y)
        select(p ? glandAt(p.x,p.z) : null)
      })}
      onKeyDown={e => {
        if (e.key.startsWith('Arrow')) {
          e.preventDefault()
          rotate(e.key === 'ArrowRight' ? .05 : e.key === 'ArrowLeft' ? -.05 : 0, e.key === 'ArrowUp' ? -.05 : e.key === 'ArrowDown' ? .05 : 0)
        }
      }}/>
    <Axes {...camera}/>
    <div className="view-tools">
      <button onClick={() => zoom(.83)} disabled={camera.zoom <= .55} aria-label="모델 축소" title="축소"><Minus/></button>
      <button onClick={() => zoom(1.2)} disabled={camera.zoom >= 2.5} aria-label="모델 확대" title="확대"><Plus/></button>
      <i className="divider"/>
      <button onClick={() => change(home)} aria-label="시점 복원" title="시점 복원"><Scan/></button>
    </div>
  </div>
}

export function SlideViewer({ specimen, cut, cell, pickCell, onSites, compact=false, selected, select, stain, focus, view, change, labels, pickLabel }: ViewerProps & {
  onSites?: (s:CellSite[])=>void; cell?:number|null; pickCell?:(id:number)=>void; compact?:boolean
  stain: Stain; focus: number; view: View; change: (v: View) => void; labels: boolean; pickLabel: (s: string, id?:number) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const overlay = useRef<HTMLCanvasElement>(null)
  const { size, tags, frame } = useSlide(canvas, { ...cut, ...view, stain, focus, specimen }, compact)
  useEffect(()=>{
    if (frame && onSites) onSites(visibleCells(frame.cells,frame.image.width,frame.image.height))
  },[frame,onSites])
  useEffect(()=>{
    if (frame && overlay.current && cell) highlightCell(overlay.current,frame.cells,frame.image.width,frame.image.height,cell)
  },[frame,cell])
  const width = fieldWidth(view.zoom)
  const height = width * size.h / (size.w || 1)
  const plane = section(cut)
  const target = selected === null ? null : intersection(selected, cut, specimen)
  const pan = (x:number,y:number) => change({ ...view,
    u: clamp(view.u - x*width, -W, W), v: clamp(view.v - y*width, plane.min, plane.max) })
  return <div className="viewport slide">
    <canvas ref={canvas} tabIndex={0} aria-label="교육용 대장 점막 절편. 드래그하거나 방향키로 이동합니다."
      onPointerDown={dragHandlers(pan, (x,y) => {
        const v = view.v + (y-.5)*height, u = view.u + (x-.5)*width
        if (v < plane.min || v > plane.max || Math.abs(u)>W) return
        if (compact) { pickLabel('대장샘'); return }
        if (frame && pickCell) {
          const cellID = frame.cells[Math.floor(y*frame.image.height)*frame.image.width + Math.floor(x*frame.image.width)]
          if (cellID) { pickCell(cellID); return }
        }
        const level = plane.y-plane.sin*v
        const id = glandAt(u-profile(specimen,level).shift, plane.z+plane.cos*v)
        if (id !== null && level > glands[id].bottom-glands[id].radius) select(id)
        else if(level > -1.42) pickLabel('고유판')
        else select(null)
      })}
      onKeyDown={e => {
        if (e.key.startsWith('Arrow')) {
          e.preventDefault()
          pan(e.key === 'ArrowRight' ? -.1 : e.key === 'ArrowLeft' ? .1 : 0, e.key === 'ArrowUp' ? .1 : e.key === 'ArrowDown' ? -.1 : 0)
        }
      }}/>
    {!!cell && <canvas ref={overlay} className="cell-highlight" aria-hidden="true"/>}
    {target && <div className="highlight" style={{
      left: 50 + 100 * (target.u - view.u) / width + '%', top: 50 + 100 * (target.v - view.v) / height + '%',
      width: (specimen==='normal'?94:108)/width + '%', height: 100 * (target.end - target.start + .1) / height + '%'
    }}/>}
    {selected !== null && <button className="chosen" onClick={() => select(null)}>
      {target ? '대장샘 ' + (selected + 1) : '절편 밖의 대장샘'} <X size={13}/>
    </button>}
    {!!cell && <button className="chosen" onClick={()=>pickCell?.(cell)}>세포 #{cell}</button>}
    {labels && tags.map(l => <button className="tag" key={l.name}
      onClick={() => {
        const id=frame?.cells[Math.round(l.y*frame.image.height)*frame.image.width+Math.round(l.x*frame.image.width)]
        pickLabel(l.name,id)
      }} style={{ left: l.x*100+'%', top: l.y*100+'%' }}>{l.name}</button>)}
    <span className="scale" style={{width: 10000/view.zoom/width+'%'}}>
      {10000/view.zoom} μm
    </span>
    {!compact && <div className="view-tools">
      <button onClick={() => change({ ...view, u: 0, v: 0 })} title="가운데로 이동" aria-label="슬라이드 가운데로 이동"><Scan/></button>
    </div>}
  </div>
}
