import {aspect,bright,grids,human,type Field as Level,type Vector} from './fields.ts'
import {packed,member} from '../sections/aids.ts'
import {identity,rotate} from '../molecular/camera.ts'

type Kernel={
  memory:WebAssembly.Memory
  start:()=>number
  prepare:(w:number,h:number,d:number,passes:number,material:number)=>number
  paint:(dest:number,w:number,h:number,axis:number,section:number,reverse:number,block:number,fine:number,from:number,to:number)=>void
}
export type Axis=0|1|2
export type Model={
  matrix:number[];zoom:number;pan:[number,number]
  level:Level;axis:Axis;slice:number;cut:boolean;reverse:boolean;block:boolean;projected?:boolean;trace?:boolean
  threshold:number;black:number;white:number
}
export type Request=Model&{w:number;h:number;fine:boolean;buffer?:ArrayBuffer}
export const initialPose=(level:Level)=>{
  const matrix=human(level)?
    rotate(identity(),level==='lobule'?-.48:level==='tubule'?.58:-.46,level==='lobule'?.36:-.57,.035):
    rotate(identity(),level==='slit'?.32:-.43,level==='loop'?.4:level==='wall'?.81:-.97,-.1)
  return {level,matrix,zoom:1,pan:[0,0] as [number,number]}
}
export function orientation(axis:Axis,reverse:boolean){
  const m=axis===2?identity():axis===0?[0,1,0,0,0,1,1,0,0]:[1,0,0,0,0,1,0,-1,0]
  if((m[6+axis]<0)!==reverse)return rotate(m,Math.PI,0)
  return m
}
export const bounds=(k:Level)=>grids[k].dims.map(n=>n-1) as Vector
function centerOffset(level:Level,trace?:boolean):Vector{
  if(!trace||!human(level))return [0,0,0]
  const {dims,box:[lo,size]}=grids[level]
  return lo.map((v,i)=>(v+.5*(size[i]-dims[i]))*(i===2?aspect(level):1)) as Vector
}
export function scaleFor({level,zoom,w,h,matrix:m,trace}:Model&{w:number;h:number}){
  const [x,y,z]=trace&&human(level)?grids[level].box[1]:bounds(level)
  // Project the full cuboid so the fit never crops a corner on rotation.
  const extent=(i:number)=>x*Math.abs(m[i])+y*Math.abs(m[i+1])+z*aspect(level)*Math.abs(m[i+2])
  return .948*zoom*Math.min(w/Math.max(extent(0),x*.92),h/Math.max(extent(3),y*.92))
}
export const position=(level:Level,i:number):Vector=>{
  const [w,h]=grids[level].dims
  return [i%w,Math.floor(i/w)%h,Math.floor(i/(w*h))]
}
export function project(req:Model&{w:number;h:number},p:Vector){
  const [a,b,c]=bounds(req.level)
  const {matrix:m,pan,w,h}=req
  const [dx,dy,dz]=centerOffset(req.level,req.trace)
  const x=p[0]-.5*a-dx,y=p[1]-.5*b-dy,z=(p[2]-.5*c)*aspect(req.level)-dz
  const s=scaleFor(req)
  const f=(j:number)=>(m[j]*x+m[j+1]*y+m[j+2]*z)*s
  return [(.5+pan[0])*w+f(0),(.5+pan[1])*h+f(3),f(6)] as Vector
}
function allocate(memory:WebAssembly.Memory,count:number){
  const extra=count-memory.buffer.byteLength
  if(extra>0)memory.grow(Math.ceil(extra/65536))
}
export function renderer(instance:WebAssembly.Instance,level:Level,data:Uint8Array){
  const api=instance.exports as unknown as Kernel
  const {memory}=api
  const start=api.start()
  const [w,h,d]=grids[level].dims
  if(data.byteLength!==w*h*d)throw Error('Invalid grid size')
  allocate(memory,start+64+w*h*d*3)
  const material=level==='lobule'?1:level==='tubule'?2:level==='acinus'?3:0
  const passes=material?(level==='lobule'?1:2):level==='loop'?1:level==='wall'?2:4
  let dest=0,prepared:boolean|undefined
  function prepare(trace:boolean){
    if(trace===prepared)return
    const input=new Uint8Array(memory.buffer,start+64,data.byteLength)
    if(trace){
      const mask=packed(data)
      if(!mask||!human(level))throw Error('Missing signal example')
      const on=bright(level)?255:0
      for(let i=0;i<input.length;i++)input[i]=member(mask,i)?on:255-on
    }else input.set(data)
    dest=api.prepare(w,h,d,trace?2:passes,material)
    // The scalar field used to shade a surface may change, but all exposed
    // sections, block faces and projection rays still sample the original.
    if(trace)input.set(data)
    prepared=trace
  }
  // A preview can interrupt a large still frame between bands. Only one
  // render owns the instance at a time. Each invocation starts a new frame.
  function begin(frame:Request){
    const {matrix:m,axis,slice,cut,reverse,block,threshold,black,white,zoom,pan,buffer,fine}=frame
    const {w,h}=frame
    const count=w*h
    if(frame.level!==level||![w,h,axis,slice].every(Number.isSafeInteger)||count>1600000||w<1||h<1||
      axis<0||axis>2||slice<0||slice>=grids[level].dims[axis]||m.length!==9||pan.length!==2||
      ![...m,...pan,zoom,threshold,black,white].every(Number.isFinite)||!(white>black)||zoom<=0)throw Error('Invalid camera')
    prepare(!!frame.trace)
    allocate(memory,dest+count*16)
    const cutoff=frame.trace?127.5:bright(level)?255-threshold:threshold
    const scale=scaleFor(frame),[dx,dy,dz]=centerOffset(level,frame.trace)
    const offset=(i:number)=>(dx*m[i]+dy*m[i+1]+dz*m[i+2])*scale
    new Float32Array(memory.buffer,start,16).set([...m,scale,cutoff,black,255/(white-black),
      pan[0]*w-offset(0),pan[1]*h-offset(3),aspect(level)])
    let from=0
    return function band(rows=h){
      const to=Math.min(h,from+rows)
      api.paint(dest,w,h,cut?axis:-1,slice,+reverse,frame.projected?2:+block,+fine,from,to)
      from=to
      if(from<h)return
      const out=buffer?.byteLength===8*count?buffer:new ArrayBuffer(8*count)
      new Uint8Array(out).set(new Uint8Array(memory.buffer,dest,8*count))
      return out
    }
  }
  return Object.assign((frame:Request)=>begin(frame)()!,{begin})
}
