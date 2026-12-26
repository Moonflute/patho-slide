import {createContext,useContext,useLayoutEffect,useRef} from 'react'
import {anchors,type Anchor} from '../atlasLabels'
import type {Frame} from '../sculptGL'
import {basis} from './tomogram'

type Mask=(c:CanvasRenderingContext2D,f:Frame)=>boolean
type Overlay={prepare:(frame:Frame)=>void;draw:(frame:Frame,changed?:boolean)=>void;pick:(x:number,y:number)=>number|undefined;mask:Mask}
type Bus={frame?:Frame;layer?:Overlay;refresh?:()=>void}
export const ProjectionContext=createContext<Bus>({})

// Match anchors to exposed material on the cap, never the occluded back
// wall. Sample a small ID plane only on settle, keeping the precise 3D hit
// buffer intact. Unassigned joined tissue removes any underlying labels.
export function labelAtlas(limit:number,show:(points:Anchor[])=>void){
  const bus:Bus={}
  let c:CanvasRenderingContext2D|undefined
  const s=288
  function settled(f:Frame,ids:Uint8Array,w:number,h:number){
    if(bus.frame!==f)return
    const render=()=>{
      if(bus.frame!==f)return
      if(!bus.layer||f.cut===null){show(anchors(ids,w,h,limit,f.focus));return}
      if(!c){
        const mask=document.createElement('canvas')
        mask.width=s;mask.height=s
        c=mask.getContext('2d',{willReadFrequently:true})!
      }
      c.resetTransform();c.clearRect(0,0,s,s)
      if(!bus.layer.mask(c,f)){show(anchors(ids,w,h,limit,f.focus));return}
      const pixels=c.getImageData(0,0,s,s).data
      const data=new Uint8Array(s*s)
      for(let j=0,i=0;j<s;j++)for(let k=0;k<s;k++,i++){
        const a=pixels[i*4+3],r=pixels[i*4],g=pixels[i*4+1]
        if(a===0)data[i]=ids[Math.floor((j+.5)*h/s)*w+Math.floor((k+.5)*w/s)]
        else if(a===255&&g===((r*67)&255))data[i]=r
      }
      show(anchors(data,s,s,limit,f.focus))
    }
    bus.refresh=f.cut===null?undefined:render
    render()
  }
  return {bus,settled}
}

// Exported view state is updated on settle. The cap needs the submitted
// camera on *every* draw, especially if a worker trails the gesture.
export function useProjection(paint:(c:CanvasRenderingContext2D,f:Frame,scale:number)=>boolean,
    hit:(c:CanvasRenderingContext2D,x:number,y:number)=>number|undefined,mask:Mask,
    plane:{cut:number;axis:number;angle:number;reverse:boolean},content?:unknown,mark?:boolean){
  const bus=useContext(ProjectionContext)
  const ref=useRef<HTMLCanvasElement>(null)
  type Layer={paint:typeof paint;hit:typeof hit;mask:Mask;plane:typeof plane}
  const latest=useRef<Layer>({paint,hit,mask,plane})
  useLayoutEffect(()=>{latest.current={paint,hit,mask,plane}})
  useLayoutEffect(()=>{
    const el=ref.current!,ctx=el.getContext('2d')!
    // Attach the exact overlay to its pending frame. As soon as a frame is
    // superseded the weak key and its bitmap can be collected.
    const pending=new WeakMap<Frame,Layer>()
    let shown:Layer|undefined
    let fullW=0,fullH=0,motionW=0,motionH=0
    function prepare(f:Frame){
      const next=latest.current
      if(fits(f,next.plane))pending.set(f,next)
    }
    function draw(f:Frame,changed=false){
      const current=latest.current
      const layer=fits(f,current.plane)?current:pending.get(f)
      if(changed&&layer!==current)return
      const w=f.motion?motionW:fullW,h=f.motion?motionH:fullH
      if(w!==el.width)el.width=w
      if(h!==el.height)el.height=h
      ctx.resetTransform()
      ctx.clearRect(0,0,w,h)
      shown=w&&h&&layer?.paint(ctx,f,w*f.transform[0]/2)?layer:undefined
      el.dataset.exposed=String(!!shown)
      if(shown){el.dataset.pose=f.pose;el.dataset.cut=String(f.cut)}
    }
    function resize(){
      const dpr=Math.min(devicePixelRatio,1.65,1700/Math.max(1,el.clientWidth),1440/Math.max(1,el.clientHeight))
      fullW=Math.round(el.clientWidth*dpr)
      fullH=Math.round(el.clientHeight*dpr)
      // The surface during a drag uses a smaller motion mesh. Limit the
      // matching cap to a similar footprint, then restore exact resolution
      // together. Picking and labels stay in the submitted camera space.
      const ratio=Math.min(1,Math.sqrt(190000/Math.max(1,fullW*fullH)))
      motionW=Math.round(fullW*ratio)
      motionH=Math.round(fullH*ratio)
      if(bus.frame)draw(bus.frame)
    }
    const layer:Overlay={prepare,draw,mask:(c,f)=>!!shown?.mask(c,f),pick:(x,y)=>shown?.hit(ctx,x*el.width,y*el.height)}
    bus.layer=layer
    const observer=new ResizeObserver(resize)
    observer.observe(el)
    return ()=>{
      observer.disconnect()
      if(bus.layer===layer){bus.layer=undefined;bus.refresh?.()}
    }
  },[bus])
  useLayoutEffect(()=>{
    // New brightness or annotation settings change the bitmap, not the
    // label map. Never recreate the observer while stepping through sections.
    if(bus.frame)bus.layer?.draw(bus.frame,true)
  },[bus,mask,content,mark])
  useLayoutEffect(()=>{
    if(bus.frame&&fits(bus.frame,plane))bus.refresh?.()
  },[bus,mask])
  return ref
}

function fits(f:Frame,{cut,axis,angle,reverse}:{cut:number;axis:number;angle:number;reverse:boolean}){
  const sign=reverse?-1:1
  if(f.axis!==axis||f.cut!==sign*cut)return false
  const {n}=basis(axis,angle)
  return !f.direction?.some((value,i)=>Math.abs(value-n[i]*sign)>.00001)
}

// Normalize the submitted matrix by the overlay dimensions (which may
// differ from the adaptive 3D motion buffer). Don't draw a newer plane on
// an older frame while clipping, changing orientation, or reversing sides.
export function project(ctx:CanvasRenderingContext2D,f:Frame,axis:number,angle:number,depth:number,reverse:boolean){
  const {matrix:m,transform:t}=f
  const {u,v,n}=basis(axis,angle)
  const sign=reverse?-1:1
  const dot=(q:number[],i:number)=>q[0]*m[i]+q[1]*m[i+3]+q[2]*m[i+6]
  if(f.axis!==axis||f.cut!==sign*depth||dot(n,2)*sign<.004||
    f.direction?.some((value,i)=>Math.abs(value-n[i]*sign)>.00001))return false
  const {width:w,height:h}=ctx.canvas
  const X=(q:number[])=>dot(q,0)*w*t[0]*.5,Y=(q:number[])=>-dot(q,1)*h*t[1]*.5
  ctx.setTransform(X(u),Y(u),X(v),Y(v),X(n)*depth+w*(1+t[2])*.5,Y(n)*depth+h*(1-t[3])*.5)
  return true
}
