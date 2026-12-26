import {memo,useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties,type PointerEvent,type ReactNode} from 'react'
import {ChevronLeft,ChevronRight,Focus,Maximize,Minus,Plus,RotateCcw,RotateCw,Star} from 'lucide-react'
import {frontScale} from './plane'
import {directory,families} from './directory'
import {traces,spline} from './traces'
import {cell,imagePath,label,number,step,type Cell} from './study'
import {clamp,fit,home,move,screen,type Point,type Pose} from './field'

type Tag={index:number;on:boolean}
type Props={
  c:Cell;title:string;v:Pose;active:boolean;starred:boolean;mark:Tag;tag:(n:number)=>void
  select:()=>void;set:(p:Pose)=>void;toggle:()=>void;choose:(c:Cell)=>void
  blind?:boolean;locked?:boolean;model?:boolean
}
const middle=(a:Point,b:Point)=>({x:(a.x+b.x)*.5,y:(a.y+b.y)*.5})
const distance=(a:Point,b:Point)=>Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
const zero={x:0,y:0}
const trace=(line:number[])=>'M'+spline(line).join(' ')+'Z'

const Contour=memo(function Contour({c}:{c:Cell}){
  const {outline,nucleus}=traces[c.kind]
  return <svg className="bf-outlines" viewBox="0 0 360 363" aria-hidden="true">
    <path d={trace(outline)}/>{nucleus.length>0&&<path d={trace(nucleus)}/>}
  </svg>
},(a,b)=>a.c.kind===b.c.kind)

function Pins({p,width,height,c,active,pick}:{
  p:Pose;width:number;height:number;c:Cell;active:number;pick:(i:number)=>void
}){
  const {center:[cx,cy],points}=traces[c.kind]
  return <div className="bf-pins">{points.map(([x,y,name],i)=>{
    const {x:u,y:v}=screen(p,x,y)
    const center=screen(p,cx,cy)
    const a=width/2+u,b=height/2+v,l=Math.hypot(u-center.x,v-center.y)||1
    if(a<0||a>=width||b<0||b>=height)return null
    const left=clamp(a+(u-center.x)*48/l,18,width-18),top=clamp(b+(v-center.y)*48/l,19,height-19)
    return <div key={name} className={active===i?'current':''}>
      <svg width={width} height={height} aria-hidden="true">
        <line x1={left} y1={top} x2={a} y2={b}/><circle cx={a} cy={b} r={active===i?5:3}/>
      </svg>
      <button title={name} aria-label={name} aria-pressed={active===i} onClick={()=>pick(i)} style={{left,top}}>{i+1}</button>
    </div>
  })}</div>
}
function Source({source,alt,style,children}:{source:string;alt:string;style:CSSProperties;children:ReactNode}){
  const [state,status]=useState('loading'),[rev,retry]=useState(0)
  return <>
    <div className="bf-original" style={style}>
      <img key={rev} data-state={state} alt={alt} draggable={false} fetchPriority="high" src={source}
      onLoad={()=>status('ok')} onError={()=>status('error')}/>
      {state==='ok'&&children}
    </div>
    {state==='error'&&<button className="bf-retry" onClick={()=>{status('loading');retry(rev+1)}}>사진 다시 불러오기</button>}
  </>
}
export default function Photo(props:Props){
  const {c,title,active,v,select,set,mark,tag,choose,starred,toggle,blind=false,locked,model}=props
  const view=useRef<HTMLDivElement>(null),fingers=useRef(new Map<number,Point>())
  const [box,resize]=useState({w:0,h:0})
  const {w,h}=box
  const [x,y,r]=traces[c.kind].center
  const initial=fit(w,h,v.degrees)
  // Full field, native pixels and a cell-aligned view use different fits.
  const p:Pose=v.zoom===-1?{x,y,zoom:Math.max(.05,frontScale*Math.min(w,h)/r),degrees:v.degrees}:
    v.zoom===0?{...v,zoom:initial}:v.zoom===-2?{...v,zoom:Math.max(initial,Math.min(1.44*initial,Math.max(w/360,h/363)))}:v
  const latest=useRef({p,select,set})
  const src=imagePath(c),anchor=screen(p,180,181.5)
  const named=!blind&&c.i===0&&mark.on
  const name=blind?'중심 세포':label(c)
  useLayoutEffect(()=>{latest.current={p,select,set}})
  useLayoutEffect(()=>{
    const el=view.current!
    const update=()=>resize({w:el.clientWidth,h:el.clientHeight})
    const watcher=new ResizeObserver(update)
    watcher.observe(el);update()
    return ()=>watcher.disconnect()
  },[])
  function relative(e:{clientX:number;clientY:number}){
    const rect=view.current!.getBoundingClientRect()
    return {x:e.clientX-rect.left-rect.width/2,y:e.clientY-rect.top-rect.height/2}
  }
  useEffect(()=>{
    const el=view.current!
    function wheel(e:WheelEvent){
      e.preventDefault()
      const {p,select,set}=latest.current
      select()
      const pt=relative(e),dy=clamp(e.deltaY*(e.deltaMode?24:1),-260,260)
      const next=move(p,pt,pt,e.shiftKey?p.zoom:p.zoom*Math.exp(-dy*.0019),p.degrees+(e.shiftKey?dy*.18:0))
      latest.current.p=next
      set(next)
    }
    el.addEventListener('wheel',wheel,{passive:false})
    return ()=>el.removeEventListener('wheel',wheel)
  },[])
  function start(e:PointerEvent<HTMLDivElement>){
    if(e.button||fingers.current.size>=2||(e.target as HTMLElement).closest('button'))return
    e.currentTarget.setPointerCapture(e.pointerId)
    fingers.current.set(e.pointerId,relative(e))
  }
  function slide(e:PointerEvent<HTMLDivElement>){
    const points=fingers.current,before=points.get(e.pointerId)
    if(!before)return
    const p=latest.current.p
    const after=relative(e),other=[...points].find(([i])=>i!==e.pointerId)?.[1]
    points.set(e.pointerId,after)
    const next=other?move(p,middle(before,other),middle(after,other),p.zoom*distance(after,other)/distance(before,other)):move(p,before,after)
    latest.current.p=next
    set(next)
  }
  function zoom(f:number){set(move(p,zero,zero,p.zoom*f))}
  function turn(d:number){set(move(p,zero,zero,p.zoom,p.degrees+d))}
  function reset(){set({...home,zoom:model?-1:0})}
  const style=useMemo(()=>({transform:'translate('+anchor.x+'px,'+anchor.y+'px) rotate('+p.degrees+'deg) scale('+p.zoom+')'}),
    [anchor.x,anchor.y,p.degrees,p.zoom])
  return <section className={'bf-pane bf-photo'+(active?' active':'')} onFocus={select} onPointerDown={select}
    data-sample={blind?'blind':c.kind+'-'+(c.i+1)}>
    <div className="bf-caption">
      <b>{title}</b>
      {locked?<strong>{name}</strong>:<>
        <select value={c.kind} aria-label={title+' 세포 분류'} onChange={e=>choose(cell(e.target.value as Cell['kind']))}>
          {families.map(k=><option key={k} value={k}>{directory[k].ko}</option>)}
        </select>
        <button aria-label={title+' 이전 사진'} onClick={()=>choose(step(c,-1))}><ChevronLeft/></button>
        <output>{number(c)} / 40</output>
        <button aria-label={title+' 다음 사진'} onClick={()=>choose(step(c,1))}><ChevronRight/></button>
      </>}
      {!blind&&<button aria-label={title+' 별표'} title="다시 볼 사진" className="bf-star" aria-pressed={starred} onClick={toggle}>
        <Star fill={starred?'currentColor':'none'}/></button>}
    </div>
    <div ref={view} tabIndex={0} aria-label={name+' 도말 사진'} className="bf-window"
      onPointerDown={start} onPointerMove={slide} onLostPointerCapture={e=>fingers.current.delete(e.pointerId)}
      onDoubleClick={e=>{if(!(e.target as HTMLElement).closest('button'))set(move(p,relative(e),zero,p.zoom*1.5))}}
      onKeyDown={e=>{
        if(e.target!==e.currentTarget)return
        const dx=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0,dy=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0
        if(dx||dy)set(move(p,{x:dx*41,y:dy*41},zero))
        else if(e.key==='+'||e.key==='=')zoom(1.25)
        else if(e.key==='-')zoom(.8)
        else if(e.key==='Home')reset()
        else return
        e.preventDefault();e.stopPropagation()
      }}>
      <Source source={src} key={src} style={style} alt={name+' · May–Grünwald–Giemsa'}>
        {named&&<Contour c={c}/>}
      </Source>
      {named&&<Pins p={p} c={c} width={w} height={h} active={mark.index} pick={tag}/>}
    </div>
    <div className="bf-local">
      <button title="전체 사진 맞춤" aria-label={title+' 사진 맞춤'} onClick={()=>set(home)}><Maximize/></button>
      <button title="원본 픽셀 비율" aria-label={title+' 원본 크기'} onClick={()=>set({...home,zoom:1})}>1:1</button>
      <button title="중심 확대" aria-label={title+' 중심 확대'} onClick={()=>set({...home,zoom:model?-1:-2})}><Focus/></button>
      <i/>
      <button aria-label={title+' 사진 축소'} onClick={()=>zoom(.8)}><Minus/></button>
      <output title="원본 대비 화면 확대율">{Math.round(p.zoom*100)}%</output>
      <button aria-label={title+' 사진 확대'} onClick={()=>zoom(1.25)}><Plus/></button>
      <i/>
      <button title="왼쪽으로 90°" aria-label={title+' 왼쪽 회전'} onClick={()=>turn(-90)}><RotateCcw/></button>
      <button title="회전 초기화" className="bf-angle" onClick={()=>set({...p,degrees:0})}>{Math.round(p.degrees)}°</button>
      <button title="오른쪽으로 90°" aria-label={title+' 오른쪽 회전'} onClick={()=>turn(90)}><RotateCw/></button>
    </div>
  </section>
}
