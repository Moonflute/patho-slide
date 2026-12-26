import {useEffect,useLayoutEffect,useMemo,useRef,useState,type PointerEvent} from 'react'
import type {Outline} from '../meshSlice'
import {camera,type MeshData,type Pose} from '../sculptGL'
import {clamp} from '../anatomy'
import {pigments,planeVector,type Flags,type Plane} from './AnatomyView'
import type {Anatomy} from './atlas'
import {basis,registered,windowAt,type Data} from './tomogram'

type Section={paths:Outline[];axis:number;cut:number;angle:number;serial:number}
export function useSection(mesh:MeshData|undefined,{axis,angle,depth}:Plane){
  const [slice,set]=useState<Section>()
  const worker=useRef<Worker>(null),id=useRef(0)
  useEffect(()=>{
    if(!mesh)return
    const task=new Worker(new URL('../meshSliceWorker.ts',import.meta.url),{type:'module'})
    worker.current=task
    task.onmessage=({data}:MessageEvent<Section>)=>{if(data.serial===id.current)set(data)}
    task.postMessage(mesh)
    return ()=>{task.terminate();worker.current=null}
  },[mesh])
  useEffect(()=>{
    const serial=++id.current
    const t=setTimeout(()=>worker.current?.postMessage({axis,angle,cut:depth,serial}),35)
    return ()=>clearTimeout(t)
  },[mesh,depth,axis,angle])
  return slice&&slice.axis===axis&&slice.cut===depth&&slice.angle===angle?slice:undefined
}

type Registered={el:HTMLCanvasElement;span:number}
export function useRegistered(data:Data|undefined,slice:Section|undefined,mm:number,preset:number){
  return useMemo(()=>{
    if(!data||!slice||preset<0)return
    const {size,span,rgba}=registered(data,slice.axis,slice.angle,slice.cut,mm,windowAt('chest',preset))
    const el=document.createElement('canvas')
    el.width=size;el.height=size
    el.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(rgba.buffer),size,size),0,0)
    return {el,span}
  },[data,slice,mm,preset])
}
type Props={model:Anatomy;slice?:Section;flags:Flags;image?:Registered;exam?:boolean}
type Shape={path:Path2D;id:number;closed:boolean;area:number}

// Open intersections stay as strokes. Nested loops of the same structure
// share an even-odd fill, so a lumen is not painted over by its own wall.
function geometry({slice,flags}:Props):Shape[]{
  const shapes:Shape[]=[]
  if(!slice)return shapes
  const closed=new Map<number,Shape>()
  for(const outline of slice.paths){
    const id=outline.material+1
    if(flags.hidden.includes(id)||(flags.focus&&flags.choice&&id!==flags.choice))continue
    const existing=outline.closed?closed.get(id):undefined
    const shape=existing??{id,path:new Path2D(),closed:outline.closed,area:0}
    const a=outline.path
    shape.path.moveTo(a[0],a[1])
    let area=0
    for(let j=2;j<a.length;j+=2){
      shape.path.lineTo(a[j],a[j+1])
      area+=a[j-2]*a[j+1]-a[j]*a[j-1]
    }
    if(outline.closed){
      shape.path.closePath()
      shape.area+=Math.abs(area+a[a.length-2]*a[1]-a[a.length-1]*a[0])
      closed.set(id,shape)
    }
    if(!existing)shapes.push(shape)
  }
  return shapes.sort((a,b)=>b.area-a.area)
}

function ink(ctx:CanvasRenderingContext2D,{model,flags,image}:Props,items:Shape[],scale:number,cap:boolean){
  const colors=pigments(model,flags)
  for(const {id,path,closed} of items){
    const color='#'+colors[id-1],hot=flags.choice===id
    if(closed){
      if(image){
        ctx.save()
        ctx.clip(path,'evenodd')
        const {el,span}=image
        ctx.drawImage(el,-span/2,-span/2,span,span)
        ctx.restore()
      }else{
        ctx.fillStyle=color+(cap?'fe':'ed')
        ctx.fill(path,'evenodd')
      }
      if(cap&&!image){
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
    const items=geometry(props)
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
      if(item.closed&&ctx.isPointInPath(item.path,x,y,'evenodd')||ctx.isPointInStroke(item.path,x,y))return item.id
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
        if(d&&Math.hypot(e.clientX-d[0],e.clientY-d[1])<4)onPick(pick(e))
        drag.current=null
      }}/>
    {slice&&empty&&<span>현재 면을 지나는 구조가 없습니다.</span>}
    {!slice&&<span>단면 계산 중…</span>}
    <output><i style={{width:mm*k/(model.mm*r)}}/>{mm} mm</output>
    <button title="단면도 맞춤" onClick={()=>{set(1);pan([0,0])}}>{Math.round(zoom*100)}%</button>
    {!exam&&!!over&&<strong>{model.parts[over-1]?.ko}</strong>}
  </div>
}

// All vertices surviving the clip test lie behind the cutting plane when
// viewed from its positive side. Project the cross section into that plane.
export function CutFace(props:Props&{pose?:Pose}){
  const {ref,box:{w,h,r}}=useBox()
  const {model,slice,flags,pose,image}=props
  useLayoutEffect(()=>{
    if(!w||!h)return
    const el=ref.current!,ctx=el.getContext('2d')!
    ctx.resetTransform();ctx.clearRect(0,0,w,h)
    if(!pose||!flags.clip||!slice)return
    const mat=camera(pose)
    const n=planeVector(flags.plane)
    if(n[0]*mat[2]+n[1]*mat[5]+n[2]*mat[8]<=.003)return
    const {u,v}=basis(slice.axis,slice.angle)
    const b=n.map(x=>x*slice.cut*(flags.plane.reverse?-1:1))
    const scale=Math.min(w*.91,h*.926)*pose.zoom*model.spec.view[2]/2
    const X=(q:number[])=>(q[0]*mat[0]+q[1]*mat[3]+q[2]*mat[6])*scale
    const Y=(q:number[])=>-(q[0]*mat[1]+q[1]*mat[4]+q[2]*mat[7])*scale
    ctx.setTransform(X(u),Y(u),X(v),Y(v),X(b)+w*(1+pose.x)*.5,Y(b)+h*(1-pose.y)*.5)
    ink(ctx,props,geometry(props),scale/r,true)
  },[model,slice,flags,pose,w,h,r,image])
  return <canvas ref={ref} className="ha-cap" aria-hidden/>
}
