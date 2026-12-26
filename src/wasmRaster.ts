import type {Frame,Picture} from './sculptGL'
import type {Surface} from './sculptSoftware'
import {coefficients} from './materials.ts'

type Kernel={
  memory:WebAssembly.Memory
  addr:(slot:number)=>number
  reserve:(count:number,indices:number,types:number,table:number,colors:number,texture:number,fine:number)=>number
  unpack:()=>number
  target:(count:number,motion:number)=>number
  render:(w:number,h:number,group:number,axis:number,cut:number,angled:number,motion:number,first:number,last:number)=>void
}

export function wasmRaster(module:WebAssembly.Module,{mesh,finishes,fine,pattern,palette}:Surface){
  const {vertices,indices}=mesh
  const core=new WebAssembly.Instance(module,{env:{atan2:Math.atan2}}).exports as unknown as Kernel
  const {memory,addr}=core
  function grow(bytes:number){
    if(bytes>memory.buffer.byteLength)memory.grow(Math.ceil((bytes-memory.buffer.byteLength)/65536))
  }
  if(vertices.length%12||indices.length%3||finishes.some(k=>k*8>=coefficients.length)||
    pattern&&pattern.length!==64**3)throw new Error('Unsupported surface data')
  grow(core.reserve(vertices.length/12,indices.length,finishes.length,coefficients.length,palette.length,+!!pattern,+fine))
  new Uint8Array(memory.buffer,addr(0),vertices.length).set(vertices)
  new Uint32Array(memory.buffer,addr(1),indices.length).set(indices)
  new Uint8Array(memory.buffer,addr(2),finishes.length).set(finishes)
  new Float32Array(memory.buffer,addr(3),coefficients.length).set(coefficients)
  if(pattern)new Uint8Array(memory.buffer,addr(6),pattern.length).set(pattern)
  if(!core.unpack())throw new Error('Invalid surface index')
  return function draw(frame:Frame,storage?:ArrayBuffer,first=0,last=frame.height):Picture{
    const {width,height,group,axis,cut,direction,motion}=frame
    const n=width*(last-first)
    grow(core.target(n,+motion))
    // Memory growth invalidates old views. Only offsets are kept across frames.
    const buffer=memory.buffer
    new Float32Array(buffer,addr(4),palette.length).set(frame.palette??palette)
    const view=new Float64Array(buffer,addr(5),18)
    view.set(frame.matrix)
    view.set(frame.transform,9)
    view[13]=cut??0
    view[14]=frame.separation??0
    if(direction)view.set(direction,15)
    core.render(width,height,group,axis,+(cut!==null),+!!direction,+motion,first,last)
    const rgba=new Uint8ClampedArray(buffer,addr(7),4*n)
    const pixels=storage&&storage.byteLength>=4*n?new Uint8ClampedArray(storage,0,4*n):new Uint8ClampedArray(4*n)
    pixels.set(rgba)
    const ids=motion?new Uint8Array(0):new Uint8Array(buffer,addr(8),n).slice()
    return {pixels,ids}
  }
}
