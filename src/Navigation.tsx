import { useLayoutEffect, useRef, type PointerEvent } from 'react'
import { clamp, section, type Cut, type View } from './anatomy'
import { fieldWidth } from './slide'
import type { Overview } from './worker'

export type Tool = 'pan' | 'length' | 'area'
export type Point = {u:number;v:number}
export type Measurement = {kind:'length'|'area';a:Point;b:Point}

export function measureText({kind,a,b}:Measurement) {
  const x = Math.abs(a.u-b.u)*100, y = Math.abs(a.v-b.v)*100
  return kind === 'length' ? Math.hypot(x,y).toFixed(1)+' µm' : (x*y).toFixed(1)+' µm²'
}

export function Mark({mark,view,w,h}:{mark:Measurement;view:View;w:number;h:number}) {
  const scale = w/fieldWidth(view.zoom)
  const project = (p:Point) => ({x:w/2 + (p.u-view.u)*scale, y:h/2 + (p.v-view.v)*scale})
  const a = project(mark.a), b = project(mark.b)
  const dx = b.x-a.x, dy = b.y-a.y
  return <div className="measurement">
    <svg width="100%" height="100%" aria-hidden="true">
      {mark.kind==='length' ? <line x1={a.x} y1={a.y} x2={b.x} y2={b.y}/> :
        <rect x={Math.min(a.x,b.x)} y={Math.min(a.y,b.y)} width={Math.abs(dx)} height={Math.abs(dy)}/>}
      <circle cx={a.x} cy={a.y} r="4"/><circle cx={b.x} cy={b.y} r="4"/>
    </svg>
    <span style={{left:(a.x+b.x)/2,top:mark.kind==='length'?(a.y+b.y)/2:Math.min(a.y,b.y)}}>{measureText(mark)}</span>
  </div>
}

export function Navigator({image,view,cut,height,change}:{
  image:Overview;view:View;cut:Cut;height:number;change:(v:View)=>void
}) {
  const map = useRef<HTMLCanvasElement>(null)
  const {min,max,halfWidth:W} = section(cut)
  const range = max-min
  const width = fieldWidth(view.zoom)
  useLayoutEffect(()=>{
    map.current!.getContext('2d')!.putImageData(image.overview,0,0)
  },[image])
  function navigate(e:PointerEvent<HTMLCanvasElement>) {
    if (!e.isPrimary || e.button !== 0) return
    const canvas = e.currentTarget, box = canvas.getBoundingClientRect()
    canvas.setPointerCapture(e.pointerId)
    const move = (event:{clientX:number;clientY:number}) => change({zoom:view.zoom,
      u:(clamp((event.clientX-box.left)/box.width)*2-1)*W, v:min+clamp((event.clientY-box.top)/box.height)*range})
    move(e)
    canvas.onpointermove = move
    canvas.onlostpointercapture = ()=>{canvas.onpointermove=null}
  }
  return <div className="navigator" title="전체 절편에서 위치 이동">
    <canvas ref={map} width={image.view.w} height={image.view.h} aria-label="전체 절편 지도" onPointerDown={navigate}/>
    <i style={{left:100*(view.u+W-width/2)/(2*W)+'%', top:100*(view.v-min-height/2)/range+'%',
      width:100*width/(2*W)+'%',height:100*height/range+'%'}}/>
  </div>
}

export function zoomAt(view:View,cut:Cut,zoom:number,x:number,y:number): View {
  const shift = fieldWidth(view.zoom)-fieldWidth(zoom)
  const plane = section(cut)
  return {zoom, u:clamp(view.u+x*shift,-plane.halfWidth,plane.halfWidth),v:clamp(view.v+y*shift,plane.min,plane.max)}
}
