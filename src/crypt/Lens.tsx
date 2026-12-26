import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent} from 'react'
import {Expand,Hand,Maximize,Minimize,Minus,MoveHorizontal,Plus,RefreshCw} from 'lucide-react'
import {placement,type Box} from './view'
import type {Sheet} from './sheets'

type Pt={x:number;y:number}
type View=Pt&{scale:number}
type Drag={start:Pt;view:View;span:number}
const initial:View={x:0,y:0,scale:1}
const bounded=(s:number)=>Math.min(4,Math.max(1,s))
const icon=(expanded:boolean)=>expanded?<Minimize/>:<Maximize/>
type Props={
  image?:Sheet; box?:Box; label:string; message:string; mode:'fine'|'preview'|'error'|'loading'
  large:boolean; expand:()=>void; retry:()=>void
  rotate?:{frame:number;move:(n:number)=>void;reset:()=>void}
  inspect?:(x:number,y:number)=>void
}

function midpoint(points:Map<number,Pt>){
  const [a,b]=[...points.values()]
  return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,span:Math.hypot(a.x-b.x,a.y-b.y)}:{...a,span:0}
}

export default function Lens({image,box,label,message,mode,large,expand,retry,rotate,inspect}:Props){
  const canvas=useRef<HTMLCanvasElement>(null)
  const [view,move]=useState(initial)
  const [hand,pan]=useState(false)
  const [size,resize]=useState([0,0])
  const points=useRef(new Map<number,Pt>())
  const drag=useRef<Drag|undefined>(undefined)
  const frame=useRef(0)
  const tap=useRef(false)
  const rotateMode=rotate&&!hand
  const [w,h]=size
  const {scale,x,y}=view
  const target=box&&placement(box,w,h,scale,x,y)
  const current=useRef(view)
  current.current=view

  useLayoutEffect(()=>{
    const node=canvas.current!
    const measure=()=>resize([node.clientWidth,node.clientHeight])
    const observer=new ResizeObserver(measure)
    observer.observe(node)
    measure()
    return ()=>observer.disconnect()
  },[])
  useLayoutEffect(()=>{
    if(!w||!h)return
    const node=canvas.current!
    const ctx=node.getContext('2d',{alpha:false})
    if(!ctx)return
    const dpr=Math.min(2,devicePixelRatio||1)
    const cw=Math.round(w*dpr),ch=Math.round(h*dpr)
    if(node.width!==cw||node.height!==ch){node.width=cw;node.height=ch}
    ctx.setTransform(cw/w,0,0,ch/h,0,0)
    ctx.fillStyle='#000'
    ctx.fillRect(0,0,w,h)
    if(!image||!box||!target)return
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(image,...box,...target)
  },[w,h,image,box,view])
  useEffect(()=>{
    const node=canvas.current!
    function wheel(e:WheelEvent){
      if(e.ctrlKey)return
      e.preventDefault()
      const delta=e.deltaY*(e.deltaMode===1?20:1)
      move(v=>({...v,scale:bounded(v.scale*Math.exp(-.002*delta))}))
    }
    node.addEventListener('wheel',wheel,{passive:false})
    return ()=>node.removeEventListener('wheel',wheel)
  },[])
  function begin(){
    const p=midpoint(points.current)
    if(rotate)frame.current=rotate.frame
    drag.current={start:p,span:p.span,view:current.current}
  }
  function down(e:PointerEvent<HTMLCanvasElement>){
    if(e.button!==0||points.current.size>1)return
    const el=e.currentTarget
    el.focus({preventScroll:true})
    el.setPointerCapture(e.pointerId)
    points.current.set(e.pointerId,{x:e.clientX,y:e.clientY})
    tap.current=points.current.size===1
    begin()
  }
  function change(e:PointerEvent<HTMLCanvasElement>){
    if(!points.current.has(e.pointerId)||!drag.current)return
    points.current.set(e.pointerId,{x:e.clientX,y:e.clientY})
    const {start,span,view:v}=drag.current
    const p=midpoint(points.current),dx=p.x-start.x,dy=p.y-start.y
    if(Math.hypot(dx,dy)>4)tap.current=false
    if(rotateMode&&p.span===0){rotate.move(frame.current+Math.round(dx*96/Math.max(235,w*.81)));return}
    if(!box)return
    const zoom=span?bounded(v.scale*p.span/span):v.scale
    const [,,width,height]=placement(box,w,h,zoom,0,0)
    const bound=(offset:number,dist:number)=>dist<=0?0:Math.max(-1,Math.min(1,offset/(dist/2)))
    move({scale:zoom,x:bound(dx+v.x*Math.max(0,(width-w)/2),width-w),y:bound(dy+v.y*Math.max(0,(height-h)/2),height-h)})
  }
  function end(e:PointerEvent<HTMLCanvasElement>){
    if(!points.current.delete(e.pointerId))return
    if(points.current.size){begin();return}
    drag.current=undefined
    if(e.type!=='pointerup'||!target||!tap.current||!inspect)return
    const rect=e.currentTarget.getBoundingClientRect()
    const u=(e.clientX-rect.left-target[0])/target[2],v=(e.clientY-rect.top-target[1])/target[3]
    if(u>=0&&u<1&&v>=0&&v<1)inspect(u,v)
  }
  function clear(){
    move(initial)
    pan(false)
    rotate?.reset()
  }
  function magnify(factor:number){move(v=>({...v,scale:bounded(v.scale*factor)}))}
  const resizeTitle=large?'두 창으로 보기':label+' 크게 보기'

  return <div className="cr-lens">
    <canvas ref={canvas} tabIndex={0} aria-label={label} data-quality={mode}
      data-action={rotateMode?'rotate':scale>1?'move':inspect?'detail':'idle'}
      onPointerDown={down} onPointerMove={change} onPointerLeave={e=>{if(!e.currentTarget.hasPointerCapture(e.pointerId))end(e)}}
      onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}
      onKeyDown={e=>{
        if(e.ctrlKey||e.metaKey||e.altKey)return
        if(e.key==='+'||e.key==='=')magnify(1.25)
        else if(e.key==='-')magnify(.8)
        else if(e.key==='0')clear()
        else if(e.key.startsWith('Arrow')){
          const dx=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0
          const dy=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0
          if(rotateMode&&dx)rotate.move(rotate.frame+dx*(e.shiftKey?8:1))
          else move(v=>({...v,x:Math.max(-1,Math.min(1,v.x-dx*.22)),y:Math.max(-1,Math.min(1,v.y-dy*.22))}))
        }else return
        e.preventDefault()
        e.stopPropagation()
      }}/>
    {mode==='loading'&&<div className="cr-wait" role="status">영상 여는 중…</div>}
    {mode==='error'&&<button className="cr-try" onClick={retry}><RefreshCw/>{image?'정밀 시점':'사진'} 다시 불러오기</button>}
    <div className="cr-lensbar">
      <span className="cr-caption">{message}</span>
      <div className="cr-tools">
        {rotate&&<button type="button" aria-label="확대한 샘 이동" title="회전과 이동 전환" aria-pressed={hand}
          onClick={()=>{if(!hand&&scale===1)magnify(1.5);pan(!hand)}}>{hand?<MoveHorizontal/>:<Hand/>}</button>}
        <button type="button" title="축소" aria-label={label+' 축소'} disabled={scale<=1} onClick={()=>magnify(.8)}><Minus/></button>
        <button type="button" className="cr-fit" title="원래 크기와 위치" aria-label={label+' 처음으로'} onClick={clear}>
          {scale===1?<Expand/>:Math.round(scale*100)+'%'}
        </button>
        <button type="button" title="확대" aria-label={label+' 확대'} disabled={scale>=4} onClick={()=>magnify(1.25)}><Plus/></button>
        <button type="button" title={resizeTitle} aria-label={resizeTitle} aria-pressed={large} onClick={expand}>{icon(large)}</button>
      </div>
    </div>
  </div>
}
