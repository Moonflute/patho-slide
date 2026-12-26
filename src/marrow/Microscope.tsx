import {useEffect,useLayoutEffect,useMemo,useRef,useState,type PointerEvent} from 'react'
import {Focus,Maximize,Minus,Plus,RotateCcw,RotateCw,Trash2} from 'lucide-react'
import {clamp} from '../blood/field'
import {frame,locate, type Selection,type Site} from './catalog'
import type {Field} from './fields'
import {aim,bound,corners,depth,dims,inverse,length,matrix,middle,niceScale,origin,project,shift,within,
  type Lens,type Point,type Segment,type Size} from './optics'

// Stitch a single selected field at native resolution once. No resampling or
// pixel processing on gesture frames. Do not retain decoded slides in a cache.
function Photograph({f,transform}:{f:Field;transform:string}){
  const source=useRef<HTMLCanvasElement>(null)
  const [status,change]=useState('pending'),[revision,retry]=useState(0)
  useEffect(()=>{
    const el=source.current!,ctx=el.getContext('2d',{alpha:false})!
    let disposed=false
    const images=Array.from({length:f.cols*f.rows},(_,n)=>{
      const img=new Image()
      img.decoding='async'
      img.fetchPriority='high'
      img.src=frame(f,n)
      return img
    })
    Promise.all(images.map(img=>img.decode())).then(()=>{
      if(disposed)return
      for(const [slot,img] of images.entries()){
        if(img.naturalWidth!==1024||img.naturalHeight!==1024)throw Error('Incomplete frame')
        ctx.drawImage(img,slot%f.cols*1024,Math.floor(slot/f.cols)*1024)
      }
      change('ready')
    }).catch(()=>{if(!disposed)change('error')})
    return ()=>{disposed=true;for(const image of images)image.removeAttribute('src')}
  },[f,revision])
  const {width,height}=dims(f)
  return <>
    <canvas className="mr-negative" style={{transform}} width={width} height={height} ref={source}
      data-state={status} aria-label="골수 흡인 도말 · Pappenheim"/>
    {status!=='ready'&&<div className="mr-state" role="status">
      {status==='pending'?'골수도말 불러오는 중…':<button onClick={()=>{change('pending');retry(x=>x+1)}}>원본 사진 다시 불러오기</button>}
    </div>}
  </>
}

type Props={
  selection:Selection;choose:(s:Site,focus:boolean)=>void;highlight:number|null;outlines:boolean
  tool:boolean;exit:()=>void;blind:boolean
}
function drawBoxes(f:Field,tag:number|null){
  let d=''
  for(const [x,y,w,h,k] of f.boxes)if(tag===null||k===tag)d+='M'+x+' '+y+'h'+w+'v'+h+'h-'+w+'Z'
  return d
}
function Measure({f,v,line,box}:{f:Field;v:Lens;line:Segment;box:Size}){
  const a=project(f,v,line.from),b=project(f,v,line.to)
  const l=length(f,line),cx=box.width/2,cy=box.height/2
  const left=clamp(cx+(a.x+b.x)/2,54,box.width-54),top=clamp(cy+(a.y+b.y)/2-28,15,box.height-17)
  return <>
    <svg className="mr-caliper"><g transform={'translate('+cx+' '+cy+')'}>
      <path d={'M'+a.x+' '+a.y+'L'+b.x+' '+b.y} stroke="#102433" strokeWidth="3.5"/>
      <path d={'M'+a.x+' '+a.y+'L'+b.x+' '+b.y} stroke="#fff18b" strokeWidth="1.7"/>
      {[a,b].map((p,i)=><circle key={i} cx={p.x} cy={p.y} r="4" fill="#fff18b" stroke="#102433" strokeWidth="1.5"/>)}
    </g></svg>
    <output className="mr-length" style={{left,top}}>{l?l.toFixed(2)+' µm':'끝점 선택'}</output>
  </>
}
export default function Microscope({selection,choose,highlight,outlines,tool,exit,blind}:Props){
  const {at}=selection,f=at.field
  const el=useRef<HTMLDivElement>(null)
  const [box,resize]=useState({width:1,height:1})
  const [camera,orient]=useState<Lens|null>(null)
  const v=camera??aim(selection,box)
  const [line,mark]=useState<Segment|null>(null)
  const [hidden,hide]=useState(false)
  const pending=useRef<Point|null>(null)
  const gesture=useRef({points:new Map<number,Point>(),anchor:origin,drag:false,pinch:false})
  const position=useRef(v),scheduled=useRef(0)
  const initial=useRef(selection)
  const all=useMemo(()=>drawBoxes(f,highlight),[f,highlight])
  const m=matrix(f,v,box),d=corners(at,v.scale),ruler=niceScale(v.scale,box.width)
  const zoom=v.scale*f.step[0]
  useLayoutEffect(()=>{
    const node=el.current!
    const measure=()=>resize({width:node.clientWidth||1,height:node.clientHeight||1})
    const observer=new ResizeObserver(measure)
    observer.observe(node);measure()
    function clear(){cancelAnimationFrame(scheduled.current);scheduled.current=0}
    return ()=>{observer.disconnect();clear()}
  },[])
  useLayoutEffect(()=>{
    if(initial.current!==selection){
      initial.current=selection
      cancelAnimationFrame(scheduled.current);scheduled.current=0
      if(selection.view!=='keep')orient(null)
      mark(null);pending.current=null
    }
    if(!scheduled.current)position.current=v
  })
  useEffect(()=>{
    if(!tool){pending.current=null;mark(null)}
  },[tool])
  function update(next:Lens){
    position.current=next
    if(scheduled.current)return
    scheduled.current=requestAnimationFrame(()=>{
      scheduled.current=0
      orient(position.current)
    })
  }
  function rel(e:{clientX:number;clientY:number}){
    const rect=el.current!.getBoundingClientRect()
    return {x:e.clientX-rect.left-rect.width/2,y:e.clientY-rect.top-rect.height/2}
  }
  useEffect(()=>{
    function wheel(e:WheelEvent){
      e.preventDefault()
      const v=position.current,p=rel(e),dy=clamp(e.deltaY*(e.deltaMode?20:1),-300,300)
      update(shift(f,v,p,p,e.shiftKey?v.scale:v.scale*Math.exp(-dy*.00195),v.degrees+(e.shiftKey?dy*.16:0)))
    }
    const target=el.current!
    target.addEventListener('wheel',wheel,{passive:false})
    return ()=>target.removeEventListener('wheel',wheel)
  },[f])
  function start(e:PointerEvent<HTMLDivElement>){
    const g=gesture.current
    if(e.button||g.points.size>=2||(e.target as HTMLElement).closest('button'))return
    const p=rel(e)
    e.currentTarget.setPointerCapture(e.pointerId)
    if(!g.points.size){g.anchor=p;g.drag=false;g.pinch=false}
    else g.pinch=true
    g.points.set(e.pointerId,p)
  }
  function slide(e:PointerEvent<HTMLDivElement>){
    const g=gesture.current,p=g.points.get(e.pointerId)
    if(!p)return
    const now=rel(e),v=position.current
    if(!g.drag&&!g.pinch&&depth(now,g.anchor)<4)return
    g.drag=true
    g.points.set(e.pointerId,now)
    const peer=[...g.points].find(([id])=>id!==e.pointerId)?.[1]
    if(peer){
      update(shift(f,v,middle(p,peer),middle(now,peer),v.scale*depth(now,peer)/Math.max(1,depth(p,peer))))
      return
    }
    if(tool&&!g.pinch){
      mark({from:pending.current??bound(f,inverse(f,v,g.anchor)),to:bound(f,inverse(f,v,now))})
    }else update(shift(f,v,p,now))
  }
  function end(e:PointerEvent<HTMLDivElement>){
    const g=gesture.current
    if(!g.points.delete(e.pointerId)||g.pinch)return
    const v=position.current,pt=rel(e),p=inverse(f,v,pt)
    if(tool){
      if(g.drag||pending.current){
        mark({from:pending.current??bound(f,inverse(f,v,g.anchor)),to:bound(f,p)})
        pending.current=null
      }else if(within(f,p)){
        pending.current=p
        mark({from:p,to:p})
      }
      return
    }
    if(g.drag)return
    if(!blind){
      const found=locate(at.index,p.x,p.y)
      if(found){
        orient(v)
        choose(found,false)
      }
    }
  }
  function rescale(r:number,turn=0){update(shift(f,v,origin,origin,v.scale*r,v.degrees+turn))}
  function reset(){update(aim({at,view:'fit'},box))}
  function focus(){update(aim({at,view:'cell'},box,v.degrees))}
  return <>
    <div className={'mr-field'+(tool?' measure':'')} tabIndex={0} aria-label="골수도말 관찰 창" ref={el}
      onPointerDown={start} onPointerMove={slide} onPointerUp={end}
      onLostPointerCapture={e=>gesture.current.points.delete(e.pointerId)}
      onDoubleClick={e=>{
        if(tool||(e.target as HTMLElement).closest('button'))return
        const here=rel(e),p=inverse(f,v,here)
        const found=blind?null:locate(at.index,p.x,p.y)
        if(found)choose(found,true)
        else update(shift(f,v,here,origin,v.scale*1.6))
      }}
      onKeyDown={e=>{
        if(e.target!==e.currentTarget||e.altKey||e.metaKey||e.ctrlKey)return
        const x=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0,y=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0
        if(x||y)update(shift(f,v,{x:x*54,y:y*54},origin))
        else if(e.key==='+'||e.key==='=')rescale(1.25)
        else if(e.key==='-')rescale(.8)
        else if(e.key==='Home')reset()
        else if(e.key==='Enter')focus()
        else if(e.key===' ')hide(true)
        else return
        e.preventDefault();e.stopPropagation()
      }}
      onKeyUp={e=>{if(e.key===' ')hide(false)}} onBlur={()=>hide(false)}>
      <Photograph f={f} transform={m}/>
      {!hidden&&<svg className="mr-overlay" aria-hidden="true"><g transform={m} fill="none" strokeLinejoin="miter">
        {!blind&&outlines&&<path className="mr-index" d={all} stroke={highlight===null?'#063563a8':'#064990'} strokeWidth="1.35" vectorEffect="non-scaling-stroke"/>}
        <path d={d} stroke="#172d3c" strokeWidth="4.4" vectorEffect="non-scaling-stroke"/>
        <path d={d} stroke="#ffdf56" strokeWidth="2.1" vectorEffect="non-scaling-stroke"/>
      </g></svg>}
      {line&&<Measure f={f} v={v} line={line} box={box}/>}
      <div className="mr-scale" title="DICOM Pixel Spacing"><i style={{width:ruler.px}}/>{ruler.um} µm</div>
      {tool&&<div className="mr-hint">{line?length(f,line).toFixed(2)+' µm':'두 점 선택 또는 드래그'}
        {line&&<button title="측정 지우기" aria-label="측정 지우기" onClick={()=>{pending.current=null;mark(null)}}><Trash2/></button>}
        <button onClick={exit}>종료</button>
      </div>}
    </div>
    <div className="bf-local mr-local">
      <button title="전체 시야 (Home)" aria-label="전체 시야" onClick={reset}><Maximize/></button>
      <button title="가로 원본 픽셀 비율" aria-label="원본 크기" onClick={()=>rescale(1/zoom)}>1:1</button>
      <button title="선택한 세포 확대 (Enter)" aria-label="선택 확대" onClick={focus}><Focus/></button><i/>
      <button title="축소" aria-label="골수도말 축소" onClick={()=>rescale(.8)}><Minus/></button>
      <output title="원본 가로 픽셀 대비 화면 확대율">{Math.round(zoom*100)}%</output>
      <button title="확대" aria-label="골수도말 확대" onClick={()=>rescale(1.25)}><Plus/></button><i/>
      <button title="왼쪽 회전" aria-label="왼쪽 회전" onClick={()=>rescale(1,-90)}><RotateCcw/></button>
      <button className="bf-angle" title="회전 초기화" onClick={()=>rescale(1,-v.degrees)}>{Math.round(v.degrees)%360}°</button>
      <button title="오른쪽 회전" aria-label="오른쪽 회전" onClick={()=>rescale(1,90)}><RotateCw/></button>
    </div>
  </>
}
