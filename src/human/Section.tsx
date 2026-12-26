import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type PointerEvent} from 'react'
import {regions} from './loops'
import type {Outline} from '../meshSlice'
import {project,useProjection} from './projection'
import type {Frame,MeshData} from '../sculptGL'
import {clamp} from '../anatomy'
import {pigments,type Flags,type Plane} from './AnatomyView'
import type {Anatomy} from './atlas'
import type {Data} from './tomogram'

type Section={paths:Outline[];axis:number;cut:number;angle:number;serial:number;preset:number;ct?:{size:number;span:number;rgba:Uint32Array<ArrayBuffer>}}
export function useSection(mesh:MeshData|undefined,{axis,angle,depth}:Plane,registration:Data|undefined,mm:number,preset:number){
  const [slice,set]=useState<Section>()
  // One computation and one pending position. Keep displaying the last
  // complete cut while a newer request is being processed.
  const worker=useRef<Worker|null>(null)
  const request=useRef<((p:PlaneRequest)=>void)|null>(null)
  useEffect(()=>{
    if(!mesh)return
    const task=new Worker(new URL('../meshSliceWorker.ts',import.meta.url),{type:'module'})
    let busy=false,next:PlaneRequest|undefined,serial=0
    function draw(plane:PlaneRequest){
      if(busy){next=plane;return}
      busy=true
      task.postMessage({...plane,serial:++serial})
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
  return slice
}

type PlaneRequest=Pick<Section,'axis'|'angle'|'cut'|'preset'>&{mm:number}
type Registered={el:HTMLCanvasElement;span:number}
export function useRegistered(slice:Section|undefined,preset:number){
  return useMemo(()=>{
    if(!slice?.ct||slice.preset!==preset)return
    const {size,span,rgba}=slice.ct
    const el=document.createElement('canvas')
    el.width=size;el.height=size
    el.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer),size,size),0,0)
    return {el,span}
  },[slice,preset])
}
type Props={model:Anatomy;slice?:Section;flags:Flags;image?:Registered;exam?:boolean;items:Shape[]}
type Shape={path:Path2D;id:number;closed:boolean;area:number;shared?:boolean}

export function useShapes(slice:Section|undefined,flags:Flags){
  return useMemo(()=>geometry(slice,flags),[slice,flags.focus,flags.hidden,flags.choice])
}
function geometry(slice:Section|undefined,flags:Flags):Shape[]{
  if(!slice)return []
  const visible=(id:number)=>!flags.hidden.includes(id)&&(!flags.focus||!flags.choice||id===flags.choice)
  return regions(slice.paths,visible).map(({arcs,...item})=>{
    const path=new Path2D()
    for(const outline of arcs){
      const a=outline.path
      path.moveTo(a[0],a[1])
      for(let j=2;j<a.length;j+=2)path.lineTo(a[j],a[j+1])
      if(outline.closed)path.closePath()
    }
    return {...item,path}
  })
}

function ink(ctx:CanvasRenderingContext2D,{model,flags,image}:Props,items:Shape[],scale:number,cap:boolean,fast=false){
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
  for(const {id,path,closed,shared} of items){
    const color='#'+(shared?model.parts[id-1].color:colors[id-1]),hot=!shared&&flags.choice===id
    if(closed&&!image){
      ctx.fillStyle=color+(cap?'fe':'ed')
      ctx.fill(path,'evenodd')
      if(cap&&!fast){
        ctx.save();ctx.clip(path,'evenodd')
        const light=ctx.createLinearGradient(-.75,-.7,.6,.8)
        light.addColorStop(0,'#fff3c756');light.addColorStop(.43,'#fbb18828');light.addColorStop(1,'#64202275')
        ctx.fillStyle=light;ctx.fillRect(-1.8,-1.8,3.6,3.6)
        ctx.restore()
      }
    }
    ctx.strokeStyle=hot?'#ffdb76':image?color+'ad':closed?cap?'#552621d0':'#221e29c0':color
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
      if(!el.clientWidth||!el.clientHeight)return
      el.width=Math.round(el.clientWidth*r);el.height=Math.round(el.clientHeight*r)
      set({w:el.width,h:el.height,r})
    }
    const observer=new ResizeObserver(resize)
    observer.observe(el);resize()
    return ()=>observer.disconnect()
  },[])
  return {ref,box}
}
export function SectionMap(props:Props&{onPick:(id:number)=>void}){
  const {ref,box:{w,h,r}}=useBox()
  const [zoom,set]=useState(1)
  const [offset,pan]=useState([0,0])
  const [over,hover]=useState(0)
  const drag=useRef<[number,number,number,number]>(null)
  const shapes=useRef<Shape[]>([])
  const {model,flags,slice,onPick,image,exam}=props
  const [empty,clear]=useState(false)
  const k=Math.min(w,h)*.43*zoom
  useLayoutEffect(()=>{
    if(!w||!h)return
    const el=ref.current!,ctx=el.getContext('2d')!
    ctx.resetTransform();ctx.clearRect(0,0,w,h)
    ctx.setTransform(k,0,0,k,w/2+offset[0]*r,h/2+offset[1]*r)
    const {items}=props
    shapes.current=items
    clear(!items.length)
    ink(ctx,props,items,k/r,false)
    el.dataset.paths=String(items.length)
    el.dataset.plane=slice?[slice.axis,slice.cut,slice.angle].join('/'):''
  },[model,slice,flags,w,h,r,zoom,offset,image])
  useEffect(()=>{
    const el=ref.current!
    const wheel=(e:WheelEvent)=>{
      e.preventDefault();set(z=>clamp(z*Math.exp(-e.deltaY*.002),.5,12))
    }
    el.addEventListener('wheel',wheel,{passive:false})
    return ()=>el.removeEventListener('wheel',wheel)
  },[])
  function pick(e:PointerEvent<HTMLCanvasElement>){
    const el=e.currentTarget,b=el.getBoundingClientRect(),ctx=el.getContext('2d')!
    const x=(e.clientX-b.left)*r,y=(e.clientY-b.top)*r
    for(let i=shapes.current.length-1;i>=0;i--){
      const item=shapes.current[i]
      if(item.closed&&ctx.isPointInPath(item.path,x,y,'evenodd')||ctx.isPointInStroke(item.path,x,y))return item.shared?-1:item.id
    }
    return 0
  }
  const mm=[100,50,20,10,5,2,1,.5,.2,.1].find(u=>u*k/(model.mm*r)<67)??.1
  return <div className="ha-map" data-ct={!!image}>
    <canvas ref={ref} aria-label="모델 절단선과 같은 위치의 단면도"
      onPointerDown={e=>{drag.current=[e.clientX,e.clientY,...offset] as [number,number,number,number];e.currentTarget.setPointerCapture(e.pointerId)}}
      onPointerMove={e=>{
        const d=drag.current
        if(d)pan([d[2]+e.clientX-d[0],d[3]+e.clientY-d[1]])
        else hover(pick(e))
      }}
      onPointerCancel={()=>{drag.current=null}}
      onPointerLeave={()=>hover(0)}
      onPointerUp={e=>{
        const d=drag.current
        if(d&&Math.hypot(e.clientX-d[0],e.clientY-d[1])<4){
          const id=pick(e)
          if(id>=0)onPick(id)
        }
        drag.current=null
      }}/>
    {slice&&empty&&<span>현재 면을 지나는 구조가 없습니다.</span>}
    {!slice&&<span>단면 계산 중…</span>}
    <output><i style={{width:mm*k/(model.mm*r)}}/>{mm} mm</output>
    <button title="단면도 맞춤" onClick={()=>{set(1);pan([0,0])}}>{Math.round(zoom*100)}%</button>
    {!exam&&!!over&&<strong>{over<0?'여러 부위의 외곽을 이은 면':model.parts[over-1]?.ko}</strong>}
  </div>
}

// Cache the face separately from the 3D camera. Reproject the bitmap on each
// moving frame and redraw the vector paths at exact scale once motion stops.
export function CutFace(props:Props){
  const {slice,flags,model,image}=props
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
        ink(ctx,props,items,size/span,true)
      }
      c.drawImage(el,-span/2,-span/2,span,span)
    }
    return {items,preview}
  },[slice,model,flags,image])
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
    else ink(c,props,layers.items,k,true)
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
