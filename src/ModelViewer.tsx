import { useLayoutEffect, useRef, useState } from 'react'
import { Minus, Plus, Scan } from 'lucide-react'
import { home, clamp, type Camera, type Specimen } from './anatomy'
import type { Layers } from './layers'
import type { Stain } from './anatomy'
import { volumeEngine } from './volumeEngine'
import { modelEngine } from './modelEngine'
import { Axes } from './Icons'
import { dragHandlers, type ViewerProps } from './Viewers'

export default function ModelViewer({ cutaway, specimen, cut, selected, select, moving, camera, change, layers, stain }: ViewerProps & {
  cutaway:boolean; layers: Layers|null; stain:Stain; moving: boolean; camera: Camera; change: (c:Camera) => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<ReturnType<typeof modelEngine> | null>(null)
  const volume = useRef<ReturnType<typeof volumeEngine> | null>(null)
  const internal=!!layers
  const motion = useRef(0)
  const visible = useRef(true)
  const [size,resize] = useState(0)
  const [ready, loaded] = useState<Specimen | null>(null)
  useLayoutEffect(() => {
    const el = canvas.current!
    loaded(null)
    el.dataset.quality='preview'
    if(internal)engine.current=modelEngine(el,specimen,()=>loaded(specimen))
    else volume.current=volumeEngine(el,{specimen},()=>loaded(specimen))
    const observer = new ResizeObserver(() => resize(i => i+1))
    observer.observe(el)
    const visibility = new IntersectionObserver(([entry]) => { visible.current = entry.isIntersecting })
    visibility.observe(el)
    return () => {
      visibility.disconnect()
      observer.disconnect()
      engine.current?.dispose()
      volume.current?.dispose()
      engine.current = null
      volume.current = null
    }
  }, [specimen,internal])
  useLayoutEffect(() => {
    const draw = () => {
      const offset=moving?Math.sin(motion.current)*.006:0
      if(layers)engine.current?.render({...camera,...cut,selected,layers,stain,motion:offset})
      else volume.current?.render({...camera,...cut,selected,stain,mask:0,open:cutaway,yaw:camera.yaw+offset})
    }
    const frame = layers ? 0 : requestAnimationFrame(draw)
    if(layers) draw()
    const timer = moving && window.setInterval(() => {
      if (!document.hidden && visible.current) { motion.current += .095; draw() }
    }, 75)
    return () => { cancelAnimationFrame(frame); if (timer) clearInterval(timer) }
  }, [camera, cut, cutaway, moving, selected, size, specimen,layers,stain])
  const rotate = (x: number, y: number) => change({ ...camera, yaw: camera.yaw - x * 5, pitch: clamp(camera.pitch + y * 4, .05, 1.54) })
  const zoom = (factor: number) => change({ ...camera, zoom: clamp(camera.zoom * factor, .55, 2.5) })
  return <div className="viewport model">
    {ready !== specimen && <span className="model-loading">조직 모델 불러오는 중…</span>}
    <canvas style={{opacity:ready === specimen ? 1 : 0}} ref={canvas} tabIndex={0} aria-label="3D 대장 점막 모형. 드래그하거나 방향키로 회전합니다."
      onPointerDown={dragHandlers(rotate, (x,y) => {
        if (ready===specimen) (volume.current??engine.current)?.pick(x,y,select)
      })}
      onKeyDown={e => {
        if (e.key.startsWith('Arrow')) {
          e.preventDefault()
          rotate(e.key === 'ArrowRight' ? .05 : e.key === 'ArrowLeft' ? -.05 : 0, e.key === 'ArrowUp' ? -.05 : e.key === 'ArrowDown' ? .05 : 0)
        }
      }}/>
    {layers && ready===specimen && canvas.current?.dataset.backend==='fallback' && <span className="internal-note">조직 내부 보기에는 WebGL 2가 필요합니다.</span>}
    <span className="projection-status" aria-hidden="true">미리보기</span>
    <Axes {...camera}/>
    <div className="view-tools">
      <button onClick={() => zoom(.83)} disabled={camera.zoom <= .55} aria-label="모델 축소" title="축소"><Minus/></button>
      <button onClick={() => zoom(1.2)} disabled={camera.zoom >= 2.5} aria-label="모델 확대" title="확대"><Plus/></button>
      <i className="divider"/>
      <button onClick={() => change(home)} aria-label="시점 복원" title="시점 복원"><Scan/></button>
    </div>
  </div>
}
