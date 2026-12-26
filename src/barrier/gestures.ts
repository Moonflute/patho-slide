import {useRef,type PointerEvent} from 'react'

type Point={x:number;y:number}
type Delta={x:number;y:number;dx:number;dy:number;ratio:number;pan:boolean;multi:boolean}
type Start=Point&{shift:boolean}
export function useGestures({down,drag,tap}:{
  down?: (p:Start)=>void
  drag:(e:Delta)=>void
  tap:(p:Point)=>void
}){
  const points=useRef(new Map<number,Point>()).current
  const first=useRef<Start|null>(null)
  const moved=useRef(false)
  function point(e:PointerEvent):Point{
    const r=e.currentTarget.getBoundingClientRect()
    return {x:e.clientX-r.left,y:e.clientY-r.top}
  }
  function onPointerDown(e:PointerEvent){
    if(e.button>1||points.size>=2||(e.target as Element).closest('button'))return
    e.currentTarget.setPointerCapture(e.pointerId)
    const p=point(e)
    if(!points.size){
      first.current={...p,shift:e.shiftKey||e.button===1}
      moved.current=false
      down?.(first.current)
    }else moved.current=true
    points.set(e.pointerId,p)
  }
  function onPointerMove(e:PointerEvent){
    const last=points.get(e.pointerId),start=first.current
    if(!start||!last)return
    const p=point(e)
    const dx=p.x-last.x,dy=p.y-last.y
    if(!moved.current&&Math.hypot(p.x-start.x,p.y-start.y)<3)return
    moved.current=true
    points.set(e.pointerId,p)
    const other=Array.from(points.values()).find(q=>q!==p)
    if(other){
      const dist=(a:Point)=>Math.max(12,Math.hypot(a.x-other.x,a.y-other.y))
      drag({x:(p.x+other.x)/2,y:(p.y+other.y)/2,dx:dx/2,dy:dy/2,ratio:dist(p)/dist(last),pan:true,multi:true})
    }else drag({...p,dx,dy,ratio:1,pan:start.shift,multi:false})
  }
  function stop(e:PointerEvent){
    if(!points.delete(e.pointerId))return
    if(!points.size)first.current=null
  }
  function onPointerUp(e:PointerEvent){
    if(points.size===1&&points.has(e.pointerId)&&!moved.current)tap(point(e))
    stop(e)
  }
  return {onPointerDown,onPointerMove,onPointerUp,onPointerCancel:stop,onLostPointerCapture:stop}
}
