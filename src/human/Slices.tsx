import {memo,useEffect,useLayoutEffect,useRef,useState,type PointerEvent} from 'react'
import {Maximize2,Minimize2,RotateCcw} from 'lucide-react'
import {axes,limit,section,type Data,type Windowing} from './tomogram'
import type {Vec} from './grid'

export const planeNames=['시상','관상','가로']
const edges=[['A','P','S','I'],['R','L','S','I'],['R','L','A','P']]
const inks=['#dfb759','#69c29b','#73abf2']
type SliceProps={data:Data;axis:number;cursor:Vec;win:Windowing;colors?:number[];enabled?:number;cross:boolean;zoom:number;active:boolean;large:boolean
  onMove:(cursor:Vec)=>void;onSelect:()=>void;onExpand:()=>void;onZoom:(k:number)=>void;onWindow:(w:Windowing)=>void}
type Drag={mode:'pan'|'window'|'locate';x:number;y:number;ox:number;oy:number;w:Windowing}
const Layer=memo(function Layer({data,axis,at,win,colors,enabled}:{data:Data;axis:number;at:number;win:Windowing;colors?:number[];enabled?:number}){
  const canvas=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const el=canvas.current!
    const {w,h,rgba}=section(data,axis,at,win,colors,enabled)
    if(el.width!==w||el.height!==h){el.width=w;el.height=h}
    el.getContext('2d',{alpha:false})!.putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer),w,h),0,0)
    el.dataset.study=data.study
    el.dataset.index=String(at)
  },[data,axis,at,win,colors,enabled])
  return <canvas ref={canvas} aria-label={planeNames[axis]+'면 원자료'}/>
})

export function SlicePanel(props:SliceProps){
  const {axis,data,cursor,cross,win,zoom,colors,onZoom,onSelect,onExpand,large,active}=props
  const {dims,step}=data.grid
  const [u,v]=axes(axis),at=cursor[axis]
  const host=useRef<HTMLDivElement>(null)
  const [box,set]=useState([0,0]),[offset,pan]=useState([0,0])
  const drag=useRef<Drag>(null)
  const latest=useRef(props)
  useLayoutEffect(()=>{latest.current=props})
  useLayoutEffect(()=>{
    const el=host.current!
    const obs=new ResizeObserver(()=>set([el.clientWidth,el.clientHeight]))
    obs.observe(el)
    let carry=0
    function wheel(e:WheelEvent){
      e.preventDefault()
      const {zoom,cursor,data,onZoom,onSelect,onMove}=latest.current
      onSelect()
      if(e.ctrlKey||e.metaKey){onZoom(zoom*Math.exp(-e.deltaY*.002));return}
      const dy=e.deltaMode?e.deltaY*35:e.deltaY
      carry+=dy
      if(Math.abs(carry)<18)return
      const delta=Math.sign(carry)*(e.shiftKey?5:1)
      carry=0
      const p:Vec=[...cursor]
      p[axis]=limit(p[axis]+delta,data.grid.dims[axis])
      onMove(p)
    }
    el.addEventListener('wheel',wheel,{passive:false})
    return ()=>{el.removeEventListener('wheel',wheel);obs.disconnect()}
  },[axis])
  const W=dims[u]*step[u],H=dims[v]*step[v]
  const k=Math.max(.0001,Math.min((box[0]-27)/W,(box[1]-30)/H))*zoom
  const x=(box[0]-W*k)/2+offset[0],y=(box[1]-H*k)/2+offset[1]
  const px=x+(cursor[u]+.5)*step[u]*k,py=y+((axis===2?cursor[v]:dims[v]-1-cursor[v])+.5)*step[v]*k
  const [left,right,top,bottom]=edges[axis]
  const mm=[50,20,10,5,2,1].find(n=>n*k<Math.min(85,box[0]/4))??1
  function move(e:PointerEvent<HTMLDivElement>){
    const d=drag.current
    if(!d)return
    const dx=e.clientX-d.x,dy=e.clientY-d.y
    if(d.mode==='pan'){
      pan([d.ox+dx,d.oy+dy])
    }else if(d.mode==='window'){
      const s=data.study==='chest'?4:1
      props.onWindow({level:d.w.level-Math.round(dy*s),width:d.w.width+Math.round(dx*s)})
    }else{
      const b=host.current!.getBoundingClientRect()
      const p:Vec=[...cursor]
      p[u]=limit((e.clientX-b.left-x)/(k*step[u])-.5,dims[u])
      const row=limit((e.clientY-b.top-y)/(k*step[v])-.5,dims[v])
      p[v]=axis===2?row:dims[v]-1-row
      if(p[u]!==cursor[u]||p[v]!==cursor[v])props.onMove(p)
    }
  }
  return <div className={'mp-cell'+(active?' current':'')} data-plane={axis} onPointerDown={onSelect}>
    <div className="mp-view" tabIndex={0} aria-label={planeNames[axis]+'면 탐색'} ref={host}
      onContextMenu={e=>e.preventDefault()} onDoubleClick={onExpand}
      onPointerDown={e=>{
        if(!e.isPrimary)return
        e.currentTarget.focus({preventScroll:true})
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current={mode:e.button===2||e.altKey?'window':e.shiftKey||e.button===1?'pan':'locate',
          x:e.clientX,y:e.clientY,ox:offset[0],oy:offset[1],w:win}
        move(e)
      }} onPointerMove={move} onLostPointerCapture={()=>{drag.current=null}}
      onKeyDown={e=>{
        const code=e.key
        if(code==='Enter')onExpand()
        if(!/^Arrow|Page/.test(code))return
        e.preventDefault()
        const p:Vec=[...cursor]
        const a=code.startsWith('Page')?axis:['ArrowUp','ArrowDown'].includes(code)?v:u
        const sign=code.endsWith('Down')||code.endsWith('Right')?1:-1
        p[a]=limit(p[a]+sign*(a===v&&axis!==2?-1:1)*(e.shiftKey?5:1),dims[a])
        props.onMove(p)
      }} onFocus={onSelect}>
      <div className="mp-fov" style={{width:W*k,height:H*k,left:x,top:y}}>
        <Layer data={data} axis={axis} at={at} win={win} colors={colors} enabled={props.enabled}/>
      </div>
      {cross&&<div className="mp-cross" style={{left:px,top:py}} aria-hidden>
        <i style={{color:inks[u]}}/><i style={{color:inks[v]}}/></div>}
      <b style={{color:inks[axis]}}>{planeNames[axis]}면 <small>{at+1} / {dims[axis]}</small></b>
      <span className="mp-mark near">{left}</span><span className="mp-mark far">{right}</span>
      <span className="mp-mark top">{top}</span><span className="mp-mark bottom">{bottom}</span>
      <span className="mp-mm"><i style={{width:mm*k}}/>{mm} mm</span>
      <span className="mp-pitch">{Number(step[axis].toFixed(3))} mm</span>
    </div>
    <div className="mp-hud">
      {(offset[0]!==0||offset[1]!==0)&&<button title="이동 초기화" onClick={()=>pan([0,0])}><RotateCcw/></button>}
      <button title={large?'분할 보기':planeNames[axis]+'면 크게 보기'} onClick={onExpand}>{large?<Minimize2/>:<Maximize2/>}</button>
    </div>
  </div>
}
