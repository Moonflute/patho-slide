import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type PointerEvent} from 'react'
import {finish,useFinish} from './cutSurface'
import {mapAxes} from './framing'
import {ruler} from './ruler'
import {regions} from './loops'
import type {SurfacePreview,CutStyle} from './cutPreview'
import type {Outline} from '../meshSlice'
import {project,useProjection} from './projection'
import type {Frame,MeshData} from '../sculptGL'
import {clamp} from '../anatomy'
import {pigments,type Flags,type Plane} from './AnatomyView'
import type {Anatomy} from './atlas'
import {basis,type Data} from './tomogram'
import {Minus,Plus} from 'lucide-react'

type Section={preview?:SurfacePreview;paths:Outline[];axis:number;cut:number;angle:number;serial:number;preset:number;ct?:{size:number;span:number;rgba:Uint32Array<ArrayBuffer>}}
export function useSection(mesh:MeshData|undefined,{axis,angle,depth}:Plane,registration:Data|undefined,model:Anatomy,flags:Flags,preset:number){
  const mm=model.mm
  const style=useMemo<CutStyle>(()=>{
    const {hidden,choice,focus,atlas}=flags
    return {revision:JSON.stringify([model.id,hidden,choice,focus,atlas]),original:model.parts.map(p=>p.color),
      hidden,choice,focus,colors:pigments(model,flags)}
  },[model,flags.hidden,flags.choice,flags.focus,flags.atlas])
  const current=useRef(style)
  useLayoutEffect(()=>{current.current=style},[style])
  const [slice,set]=useState<Section>()
  // One computation and one pending position. Keep displaying the last
  // complete cut while a newer request is being processed.
  const worker=useRef<Worker|null>(null)
  const request=useRef<((p:PlaneRequest)=>void)|null>(null)
  useEffect(()=>{
    if(!mesh)return
    const task=new Worker(new URL('../meshSliceWorker.ts',import.meta.url),{type:'module'})
    let busy=false,next:PlaneRequest|undefined,serial=0,last=-Infinity
    function draw(plane:PlaneRequest){
      if(busy){next=plane;return}
      busy=true
      const now=performance.now()
      task.postMessage({...plane,style:now-last<185?current.current:undefined,serial:++serial})
      last=now
    }
    task.onmessage=({data}:MessageEvent<Section>)=>{
      busy=false
      set(data)
      if(next){draw(next);next=undefined}
    }
    task.postMessage(mesh)
    worker.current=task
    request.current=draw
    return ()=>{task.terminate();request.current=null;worker.current=null}
  },[mesh])
  useEffect(()=>{worker.current?.postMessage({registration})},[mesh,registration])
  const setting=registration?preset:-1
  useEffect(()=>{request.current?.({axis,angle,cut:depth,mm,preset:setting})},[mesh,depth,axis,angle,mm,setting])
  return useMemo(()=>slice?.preview&&(slice.preview.revision!==style.revision||slice.preset!==setting)?
    {...slice,preview:undefined}:slice,[slice,style,setting])
}

type PlaneRequest=Pick<Section,'axis'|'angle'|'cut'|'preset'>&{mm:number}
type Registered={el:HTMLCanvasElement;span:number}
export function useRegistered(slice:Section|undefined,preset:number){
  return useMemo(()=>{
    if(!slice?.ct||slice.preset!==preset)return
    // During scrubbing both displays normally use the pre-masked bitmap.
    // Upload the independent CT plane only if an exact pass requests it.
    const ct=slice.ct
    return {span:ct.span,get el(){return imageFor(ct)}}
  },[slice,preset])
}
type Props={model:Anatomy;slice?:Section;flags:Flags;image?:Registered;exam?:boolean;items:Shape[]}
type Shape={path:Path2D;id:number;closed:boolean;area:number;angle:number;shared?:boolean}

export function useShapes(slice:Section|undefined,flags:Flags){
  return useMemo(()=>geometry(slice,flags),[slice,flags.focus,flags.hidden,flags.choice])
}
function geometry(slice:Section|undefined,flags:Flags):Shape[]{
  if(!slice)return []
  const visible=(id:number)=>!flags.hidden.includes(id)&&(!flags.focus||!flags.choice||id===flags.choice)
  return regions(slice.paths,visible).map(({arcs,...item})=>{
    const path=new Path2D()
    let x=0,y=0
    for(const outline of arcs){
      const a=outline.path
      for(let j=0;j<a.length;j+=2){x+=a[j];y+=a[j+1]}
      path.moveTo(a[0],a[1])
      for(let j=2;j<a.length;j+=2)path.lineTo(a[j],a[j+1])
      if(outline.closed)path.closePath()
    }
    return {...item,path,angle:Math.atan2(y,x)}
  })
}

type Bitmap=Pick<SurfacePreview,'size'|'rgba'>
const images=new WeakMap<Bitmap,HTMLCanvasElement>()
function imageFor(preview:Bitmap){
  let el=images.get(preview)
  if(!el){
    el=document.createElement('canvas')
    el.width=el.height=preview.size
    el.getContext('2d',{willReadFrequently:true})!.putImageData(new ImageData(new Uint8ClampedArray(preview.rgba.buffer),el.width,el.height),0,0)
    images.set(preview,el)
  }
  return el
}
function ink(ctx:CanvasRenderingContext2D,{model,flags,image,slice}:Props,items:Shape[],scale:number,cap:boolean,fast=false,material?:ReturnType<typeof useFinish>){
  if(fast&&scale<260&&slice?.preview){
    const {span}=slice.preview
    ctx.drawImage(imageFor(slice.preview),-span/2,-span/2,span,span)
    return
  }
  const colors=pigments(model,flags)
  if(image){
    // Build one union of the closed, visible regions. The original CT
    // intensity plane is composited exactly once, even with many labels.
    ctx.save()
    ctx.fillStyle='#000'
    for(const item of items)if(item.closed)ctx.fill(item.path,'evenodd')
    ctx.globalCompositeOperation='source-in'
    const {el,span}=image
    ctx.drawImage(el,-span/2,-span/2,span,span)
    ctx.restore()
  }
  const shade=cap&&!image&&!fast?finish(ctx,model,material,scale):undefined
  ctx.lineJoin='round'
  for(const item of items){
    const {id,closed,shared}=item
    const path=item.path
    const color='#'+(shared?model.parts[id-1].color:colors[id-1]),hot=!shared&&flags.choice===id
    if(closed&&!image){
      ctx.fillStyle=color+(cap?'fe':'ed')
      ctx.fill(path,'evenodd')
      shade?.(item,hot)
    }
    ctx.strokeStyle=hot?(cap||image?'#ffdb76':'#9a4c08'):image?color+'ad':closed?cap?'#55262190':'#221e29c0':color
    ctx.lineWidth=(hot?2.2:closed?.95:1.55)/scale
    ctx.stroke(path)
  }
}
function useBox(){
  const ref=useRef<HTMLCanvasElement>(null)
  const [box,set]=useState({w:0,h:0,r:1})
  useLayoutEffect(()=>{
    const el=ref.current!
    const resize=()=>{
      const r=Math.min(2,devicePixelRatio*1.15)
      if(!el.clientWidth||!el.clientHeight){set({w:0,h:0,r});return}
      el.width=Math.round(el.clientWidth*r);el.height=Math.round(el.clientHeight*r)
      set({w:el.width,h:el.height,r})
    }
    const observer=new ResizeObserver(resize)
    observer.observe(el);resize()
    return ()=>observer.disconnect()
  },[])
  return {ref,box}
}
type Pin={zoom:number;pivot:[number,number,number]}
const home={zoom:1,x:0,y:0}
export function SectionMap(props:Props&{pin?:Pin;onPick:(id:number)=>void}){
  const {pin}=props
  const {ref,box:{w,h,r}}=useBox()
  const [{zoom,x,y,anchor},move]=useState<typeof home&{anchor?:Pin}>(home)
  useLayoutEffect(()=>{move({...home,zoom:pin?.zoom??1,anchor:pin})},[pin])
  const [over,hover]=useState(0)
  const points=useRef(new Map<number,[number,number]>())
  const tap=useRef<[number,number]>(null)
  function magnify(factor:number,x=0,y=0,dx=0,dy=0){
    move(p=>{
      const zoom=clamp(p.zoom*factor,.5,64),k=zoom/p.zoom
      return {...p,zoom,x:x+(p.x-x)*k+dx,y:y+(p.y-y)*k+dy}
    })
  }
  const shapes=useRef<Shape[]>([])
  const {model,flags,slice,onPick,image,exam}=props
  const [empty,clear]=useState(false)
  const last=useRef(-Infinity)
  const k=Math.min(w,h)*.43*zoom
  useLayoutEffect(()=>{
    if(!w||!h)return
    const el=ref.current!,ctx=el.getContext('2d')!
    ctx.resetTransform();ctx.clearRect(0,0,w,h)
    const [u,v]=mapAxes(flags.plane)
    let left=w/2+x*r,top=h/2+y*r
    if(anchor){
      const ax=basis(flags.plane.axis,flags.plane.angle)
      const dot=(vec:number[])=>anchor.pivot.reduce((sum,n,i)=>sum+n*vec[i],0)
      left-=k*u*dot(ax.u);top-=k*v*dot(ax.v)
    }
    ctx.setTransform(k*u,0,0,k*v,left,top)
    el.dataset.orientation=[u,v].join('/')
    const {items}=props
    shapes.current=items
    clear(!items.length)
    const now=performance.now(),quick=!!slice?.preview&&now-last.current<150&&k<260
    last.current=now
    ink(ctx,props,items,k/r,false,quick)
    el.dataset.paths=String(items.length)
    el.dataset.plane=slice?[slice.axis,slice.cut,slice.angle].join('/'):''
    if(quick){
      el.dataset.quality='motion'
      const refine=window.setTimeout(()=>{
        ctx.save();ctx.resetTransform();ctx.clearRect(0,0,w,h);ctx.restore()
        ink(ctx,props,items,k/r,false)
        el.dataset.quality='fine'
      },85)
      return ()=>clearTimeout(refine)
    }
    el.dataset.quality='fine'
  },[model,slice,flags,w,h,r,zoom,x,y,anchor,image])
  useLayoutEffect(()=>hover(0),[slice,flags.focus,flags.hidden,zoom])
  useEffect(()=>{
    const el=ref.current!
    const wheel=(e:WheelEvent)=>{
      e.preventDefault()
      const b=el.getBoundingClientRect()
      magnify(Math.exp(-clamp(e.deltaY,-260,260)*.002),e.clientX-b.left-b.width/2,e.clientY-b.top-b.height/2)
    }
    el.addEventListener('wheel',wheel,{passive:false})
    return ()=>el.removeEventListener('wheel',wheel)
  },[])
  function pick(e:PointerEvent<HTMLCanvasElement>){
    const el=e.currentTarget,b=el.getBoundingClientRect(),ctx=el.getContext('2d')!
    const x=(e.clientX-b.left)*el.width/b.width,y=(e.clientY-b.top)*el.height/b.height
    for(let i=shapes.current.length-1;i>=0;i--){
      const item=shapes.current[i]
      if(item.closed&&ctx.isPointInPath(item.path,x,y,'evenodd')||ctx.isPointInStroke(item.path,x,y))return item.shared?-1:item.id
    }
    return 0
  }
  const scale=ruler(k/(model.mm*r))
  return <div className="ha-map" data-ct={!!image}>
    <canvas ref={ref} aria-label="모델 절단선과 같은 위치의 단면도"
      onPointerDown={e=>{
        points.current.set(e.pointerId,[e.clientX,e.clientY])
        tap.current=points.current.size===1?[e.clientX,e.clientY]:null
        e.currentTarget.setPointerCapture(e.pointerId);hover(0)
      }}
      onPointerMove={e=>{
        const d=points.current.get(e.pointerId)
        if(!d){if(!exam)hover(pick(e));return}
        const dx=e.clientX-d[0],dy=e.clientY-d[1]
        if(tap.current&&Math.hypot(dx,dy)<4)return
        tap.current=null
        if(points.current.size===1)move(p=>({...p,x:p.x+dx,y:p.y+dy}))
        else if(points.current.size===2){
          const b=e.currentTarget.getBoundingClientRect()
          const [a,z]=Array.from(points.current.values()).find(p=>p!==d)!
          const factor=Math.hypot(e.clientX-a,e.clientY-z)/Math.max(1,Math.hypot(d[0]-a,d[1]-z))
          magnify(factor,(a+d[0]-b.width)/2-b.left,(z+d[1]-b.height)/2-b.top,dx/2,dy/2)
        }
        points.current.set(e.pointerId,[e.clientX,e.clientY])
      }}
      onLostPointerCapture={e=>{points.current.delete(e.pointerId);tap.current=null}}
      onPointerLeave={()=>hover(0)}
      onPointerUp={e=>{
        const d=tap.current
        if(!exam&&d&&Math.hypot(e.clientX-d[0],e.clientY-d[1])<4){
          const id=pick(e)
          if(id>=0)onPick(id)
        }
        points.current.delete(e.pointerId);tap.current=null
      }}/>
    {slice&&empty&&<span>현재 면을 지나는 구조가 없습니다.</span>}
    {!slice&&<span>단면 계산 중…</span>}
    <output><i style={{width:scale.width}}/>{scale.label}</output>
    <div className="ha-map-zoom">
      <button title="단면도 축소" onClick={()=>magnify(.75)}><Minus/></button>
      <button title="단면도 맞춤" onClick={()=>move(home)}>{Math.round(zoom*100)}%</button>
      <button title="단면도 확대" onClick={()=>magnify(4/3)}><Plus/></button>
    </div>
    {!exam&&!!over&&<strong>{over<0?'여러 부위의 외곽을 이은 면':model.parts[over-1]?.ko}</strong>}
  </div>
}

// Cache the face separately from the 3D camera. Reproject the bitmap on each
// moving frame and redraw the vector paths at exact scale once motion stops.
export function CutFace(props:Props){
  const {slice,flags,model,image}=props
  const material=useFinish(!image&&!flags.atlas)
  const reverse=flags.plane.reverse
  const layers=useMemo(()=>{
    if(!slice)return
    const {items}=props
    // While dragging a plane, draw each unique section directly. Cache a
    // bitmap only if we orbit a fixed cut for multiple consecutive frames.
    let drawn=false,el:HTMLCanvasElement|undefined
    function preview(c:CanvasRenderingContext2D,scale:number){
      if(!drawn){drawn=true;ink(c,props,items,scale,true,true);return}
      const span=3.5,size=704
      if(!el){
        el=document.createElement('canvas')
        el.width=el.height=size
        const ctx=el.getContext('2d')!
        ctx.setTransform(size/span,0,0,size/span,size/2,size/2)
        ink(ctx,props,items,size/span,true,false,material)
      }
      c.drawImage(el,-span/2,-span/2,span,span)
    }
    return {items,preview}
  },[slice,model,flags,image,material])
  const mask=useCallback((c:CanvasRenderingContext2D,f:Frame)=>{
    if(!slice||!layers||!project(c,f,slice.axis,slice.angle,slice.cut,reverse))return false
    for(const item of layers.items){
      if(!item.closed)continue
      const code=item.shared?0:item.id
      c.fillStyle='rgb('+code+','+(code*67&255)+',0)'
      c.fill(item.path,'evenodd')
    }
    return true
  },[slice,layers,reverse])
  const ref=useProjection((c,frame,k)=>{
    if(!slice||!layers||!project(c,frame,slice.axis,slice.angle,slice.cut,reverse))return false
    if(frame.motion)layers.preview(c,k)
    else ink(c,props,layers.items,k,true,false,material)
    return true
  },(c,x,y)=>{
    if(!layers)return
    const items=layers.items
    for(let i=items.length-1;i>=0;i--){
      const {path,closed,id,shared}=items[i]
      if(closed&&c.isPointInPath(path,x,y,'evenodd')||c.isPointInStroke(path,x,y))return shared?-1:id
    }
  },mask,{axis:flags.plane.axis,reverse,angle:flags.plane.angle,cut:flags.plane.depth})
  return <canvas ref={ref} className="ha-cap" aria-hidden/>
}
