import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent,type CSSProperties} from 'react'
import {Maximize2,Minimize2,RotateCcw} from 'lucide-react'
import {clamp} from '../anatomy'
import {markerImages,markerMpp,markerSize,type Marker} from './fields'
import {imageFile,label,markers,technique} from './notes'

import {initialView,type Lens} from './route'
type Point={x:number;y:number}
type Props={id:Marker;idx:number;active:boolean;field:number;aligned:boolean;large:boolean;lens:Lens
  onPick:()=>void;onChange:(v:Lens)=>Lens;onSelect:(id:Marker)=>void;onLarge:()=>void;onField:(i:number)=>void}

const rotate=(x:number,y:number,r:number)=>({x:x*Math.cos(r)-y*Math.sin(r),y:x*Math.sin(r)+y*Math.cos(r)})
const radians=Math.PI/180
const middle=(a:Point,b:Point)=>({x:(a.x+b.x)*.5,y:(a.y+b.y)*.5})
const dist=(a:Point,b:Point)=>Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
function transformed(v:Lens,k:number,a:number,before:Point,after:Point){
  k=clamp(k,.12,4)
  const b=rotate(before.x/v.scale,before.y/v.scale,-v.turn*radians)
  const t=rotate(after.x/k,after.y/k,-a*radians)
  return {x:v.x+b.x-t.x,y:v.y+b.y-t.y,scale:k,turn:a%360}
}
function Photo({source,preview,priority,style}:{source:string;preview?:string;priority:boolean;style:CSSProperties}){
  const [status,update]=useState<'fetch'|'ok'|'error'>('fetch')
  const [rev,retry]=useState(0)
  return <>
    <div className="lp-sheet" style={style}>
      {preview&&status==='fetch'&&<img src={preview} alt="" className="lp-loading" draggable={false}/>}
      <img key={rev} src={source} fetchPriority={priority?'high':'auto'} decoding="async" alt="" draggable={false}
        className="lp-image" data-state={status}
        onLoad={e=>{
          // onLoad can precede the first drawable frame by hundreds of ms.
          const el=e.currentTarget
          el.decode().then(()=>{if(el.isConnected)update('ok')},()=>{if(el.isConnected)update('error')})
        }} onError={()=>update('error')}/>
    </div>
    {status==='error'&&<button className="lp-bad" onClick={()=>{update('fetch');retry(v=>v+1)}}>다시 불러오기</button>}
  </>
}
export function FieldView(props:Props){
  const {id,idx,lens,active,field,aligned,large,onPick,onSelect,onLarge,onField}=props
  const {angle,size,centers}=markerImages[id]
  const view=useRef<HTMLDivElement>(null)
  const touch=useRef(new Map<number,Point>())
  const [box,resize]=useState({w:0,h:0})
  const latest=useRef(props)
  const map=field<0
  const source=imageFile(id,map?'map':field)
  useLayoutEffect(()=>{latest.current=props})
  useLayoutEffect(()=>{
    const el=view.current!
    const update=()=>{
      const w=el.clientWidth,h=el.clientHeight
      resize(b=>b.w===w&&b.h===h?b:{w,h})
    }
    const obs=new ResizeObserver(update)
    obs.observe(el);update()
    return ()=>obs.disconnect()
  },[])
  function relative(e:{clientX:number;clientY:number}){
    const b=view.current!.getBoundingClientRect()
    return {x:e.clientX-b.left-b.width/2,y:e.clientY-b.top-b.height/2}
  }
  function emit(v:Lens){
    // Accumulate events between React commits, including touch and trackpad bursts.
    const props=latest.current
    latest.current={...props,lens:props.onChange(v)}
  }
  useEffect(()=>{
    const el=view.current!
    function wheel(e:WheelEvent){
      if(latest.current.field<0)return
      e.preventDefault()
      if(!latest.current.active)latest.current.onPick()
      const p=relative(e),v=latest.current.lens
      const d=e.deltaY*(e.deltaMode?24:1)
      emit(transformed(v,e.shiftKey?v.scale:v.scale*Math.exp(-d*.0019),e.shiftKey?v.turn+d*.19:v.turn,p,p))
    }
    el.addEventListener('wheel',wheel,{passive:false})
    return ()=>el.removeEventListener('wheel',wheel)
  },[])
  function start(e:PointerEvent<HTMLDivElement>){
    if(map||e.button!==0||touch.current.size===2||e.target instanceof HTMLButtonElement)return
    e.currentTarget.setPointerCapture(e.pointerId)
    touch.current.set(e.pointerId,relative(e))
  }
  function move(e:PointerEvent<HTMLDivElement>){
    const points=touch.current,p=points.get(e.pointerId)
    if(!p||map)return
    const q=relative(e)
    const pair=[...points].find(([id])=>id!==e.pointerId)?.[1]
    const {lens}=latest.current
    points.set(e.pointerId,q)
    if(pair)emit(transformed(lens,lens.scale*dist(q,pair)/dist(p,pair),lens.turn,middle(p,pair),middle(q,pair)))
    else emit(transformed(lens,lens.scale,lens.turn,p,q))
  }
  const a=aligned?angle:0
  const sn=Math.abs(Math.sin(a*radians)),cs=Math.abs(Math.cos(a*radians))
  const [w,h]=map?size:[markerSize,markerSize]
  const f=Math.min((box.w-12)/(w*cs+h*sn),(box.h-22)/(w*sn+h*cs))
  const k=map?Math.max(.0001,f):lens.scale
  const c=map?{x:0,y:0}:rotate(-lens.x*k,-lens.y*k,lens.turn*radians)
  const scale=[2000,1000,500,200,100,50,20,10,5,2,1].find(n=>n*k/markerMpp<Math.min(120,box.w*.33))??1
  return <section className={'lp-field'+(active?' selected':'')} onPointerDown={onPick} onFocus={onPick} data-channel={id}>
    <div className="lp-tab">
      <b>{idx+1}</b>
      <select aria-label={(idx+1)+'번 표본'} value={id} onChange={e=>onSelect(e.target.value as Marker)}>
        {markers.map(key=><option key={key} value={key}>{label(key)}</option>)}
      </select>
      <span>{technique(id)}</span>
      <button title="시야 초기화" onClick={()=>{if(map)onField(0);emit(initialView)}}><RotateCcw/></button>
      <button title={large?'분할 보기':(idx+1)+'번 표본 크게 보기'} onClick={onLarge}>{large?<Minimize2/>:<Maximize2/>}</button>
    </div>
    <div className={'lp-view'+(map?' lp-whole':'')} tabIndex={0} ref={view} aria-label={label(id)+' 표본 영상'}
      onPointerDown={start} onPointerMove={move} onLostPointerCapture={e=>touch.current.delete(e.pointerId)}
      onDoubleClick={e=>{
        if(map||e.target instanceof HTMLButtonElement)return
        const p=relative(e),{lens}=latest.current
        emit(transformed(lens,lens.scale*1.6,lens.turn,p,{x:0,y:0}))
      }}
      onKeyDown={e=>{
        if(e.key==='Enter'&&e.target===e.currentTarget)onLarge()
        if(map||!e.key.startsWith('Arrow'))return
        e.preventDefault()
        const {lens}=latest.current
        const dx=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0,dy=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0
        emit(transformed(lens,lens.scale,lens.turn,{x:dx*43,y:dy*43},{x:0,y:0}))
      }}>
      <Photo key={source} source={source} priority={active}
        preview={map?undefined:imageFile(id,field===0?'thumb':'preview'+field as 'preview1'|'preview2')}
        style={{width:w,height:h,left:'50%',top:'50%',
        transform:'translate('+c.x+'px,'+c.y+'px) rotate('+(a+(map?0:lens.turn))+'deg) scale('+k+') translate(-50%,-50%)'}}/>
      {map&&centers.map(([x,y],i)=>{
        const p=rotate(x-w/2,y-h/2,a*radians)
        return <button className="lp-roi" key={i} title={label(id)+' 시야 '+(i+1)} onClick={()=>onField(i)}
          style={{left:box.w/2+p.x*k,top:box.h/2+p.y*k,width:Math.max(30,markerSize*k),height:Math.max(30,markerSize*k),transform:'translate(-50%,-50%) rotate('+a+'deg)'}}>
          <span style={{transform:'rotate('+(-a)+'deg)'}}>{i+1}</span></button>
      })}
      <span className="lp-caption">{map?'전체 위치도':'시야 '+(field+1)}</span>
      <div className="lp-scale"><i style={{width:scale*k/markerMpp}}/>{scale} µm</div>
      {!map&&<span className="lp-k">{(markerMpp/k).toFixed(3)} µm/px</span>}
    </div>
  </section>
}
