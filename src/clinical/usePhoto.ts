import {useEffect,useLayoutEffect,useRef,useState,type KeyboardEvent,type PointerEvent,type MouseEvent} from 'react'
import {fit,frame,midpoint,nextView,start,locate,type View,type Point} from './photoView'

// Journal photographs and WSI windows share view coordinates, not physical
// scale. Convert taps back through the inverse camera before recording a mark.
export function usePhoto(w:number,h:number,view:View,update:(v:View)=>void,choose:()=>void,place?:(p:Point)=>void){
  const area=useRef<HTMLDivElement>(null)
  const [size,resize]=useState({w:1,h:1})
  const [version,retry]=useState(0)
  const [state,publish]=useState('loading')
  const points=useRef(new Map<number,Point>())
  const live=useRef(view)
  const center={x:size.w/2,y:size.h/2}
  const pose=fit(view,size,w,h)
  const {x,y,scale}=frame(pose,size,w,h)
  useLayoutEffect(()=>{
    const node=area.current!
    const observer=new ResizeObserver(()=>{
      const w=node.clientWidth,h=node.clientHeight
      if(w&&h)resize({w,h})
    })
    observer.observe(node)
    resize({w:node.clientWidth||1,h:node.clientHeight||1})
    return ()=>observer.disconnect()
  },[])
  useLayoutEffect(()=>{live.current=pose})
  function change(v:View){
    live.current=v
    update(v)
  }
  function point(event:{clientX:number;clientY:number}){
    const r=area.current!.getBoundingClientRect()
    return {x:event.clientX-r.left,y:event.clientY-r.top}
  }
  function zoom(factor:number,p=center){
    change(nextView(live.current,size,w,h,p,p,factor))
  }
  const wheel=useRef<(e:WheelEvent)=>void>(()=>{})
  useLayoutEffect(()=>{
    wheel.current=e=>{
      e.preventDefault()
      e.stopPropagation()
      const delta=e.deltaY*(e.deltaMode===1?15:e.deltaMode===2?size.h:1)
      zoom(Math.exp(-Math.max(-320,Math.min(320,delta))*.0026),point(e))
    }
  })
  useEffect(()=>{
    const node=area.current!
    const run=(e:WheelEvent)=>wheel.current(e)
    node.addEventListener('wheel',run,{passive:false})
    return ()=>node.removeEventListener('wheel',run)
  },[])
  const tap=useRef<{id:number;p:Point}|null>(null)
  function down(e:PointerEvent<HTMLDivElement>){
    if(e.button||points.current.size>=2)return
    e.currentTarget.setPointerCapture(e.pointerId)
    const p=point(e)
    tap.current=place&&state==='ready'&&points.current.size===0?{id:e.pointerId,p}:null
    points.current.set(e.pointerId,p)
    choose()
  }
  function move(e:PointerEvent<HTMLDivElement>){
    const m=points.current
    if(!m.has(e.pointerId))return
    const from=midpoint(m)
    const p=point(e)
    if(tap.current){
      if(Math.hypot(tap.current.p.x-p.x,tap.current.p.y-p.y)<4)return
      tap.current=null
    }
    m.set(e.pointerId,p)
    const to=midpoint(m)
    change(nextView(live.current,size,w,h,from,to,to.d/from.d))
  }
  function end(e:PointerEvent<HTMLDivElement>){
    if(!points.current.delete(e.pointerId))return
    const last=tap.current
    tap.current=null
    if(e.type!=='pointerup'||last?.id!==e.pointerId||!place)return
    const p=point(e)
    if(Math.hypot(last.p.x-p.x,last.p.y-p.y)>=5)return
    const q=locate(live.current,size,w,h,p)
    if(q.x>=0&&q.x<=1&&q.y>=0&&q.y<=1)place(q)
  }
  function keydown(e:KeyboardEvent){
    if(e.metaKey||e.ctrlKey||e.altKey)return
    const shifts:Record<string,number[]>={ArrowLeft:[38,0],ArrowRight:[-38,0],ArrowUp:[0,38],ArrowDown:[0,-38]}
    const delta=shifts[e.key]
    if(delta)change(nextView(pose,size,w,h,center,{x:center.x+delta[0],y:center.y+delta[1]}))
    else if(place&&state==='ready'&&e.key==='Enter')place({x:pose.x,y:pose.y})
    else if(e.key==='+'||e.key==='=')zoom(1.4)
    else if(e.key==='-')zoom(1/1.4)
    else if(e.key==='0'||e.key==='Home')change(start)
    else if(e.key.toLowerCase()==='r')change(fit({...pose,turn:pose.turn+1},size,w,h))
    else return
    e.preventDefault();e.stopPropagation()
  }
  function onDoubleClick(e:MouseEvent){
    if(place)return
    if(pose.zoom>1)change(start)
    else zoom(2.5,point(e))
  }
  const events={onPointerDown:down,onPointerMove:move,onPointerCancel:end,onPointerUp:end,onLostPointerCapture:end,onDoubleClick,onKeyDown:keydown}
  const turnRight=()=>change(fit({...pose,turn:pose.turn+1},size,w,h))
  const focus=(x:number,y:number,zoom:number)=>change(fit({x,y,turn:pose.turn,zoom},size,w,h))
  return {area,events,size,pose,x,y,scale,state,publish,version,retry,zoom,change,turnRight,focus}
}
