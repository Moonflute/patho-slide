import {assemble,grow,radius,type Builder} from './geometry.ts'
import type {Family} from './samples.ts'

type Kernel=Builder&{
  start:()=>number
  paint:(w:number,h:number,model:number,tmp:number,fine:number,mode:number,mask:number,opaque:number)=>number
}
export type Request={
  w:number;h:number;cx:number;cy:number;scale:number;matrix:number[]
  cut:number|null;normal?:number[];planeOnly:boolean;opacity:number;mask:number;fine:boolean;buffer?:ArrayBuffer
}
export function renderer(instance:WebAssembly.Instance,k:Family,seeds?:Float32Array){
  const lib=instance.exports as unknown as Kernel,{memory,paint,start}=lib
  const base=start()
  let end=base+80
  let mini:ReturnType<typeof assemble>|undefined,full:typeof mini,particles=seeds
  function get(fine:boolean){
    if(fine?full:mini)return (fine?full:mini)!
    if(!fine&&!particles)get(true)
    const m=assemble(lib,k,fine?193:65,end,particles)
    end=m.end
    const count=new Uint32Array(memory.buffer,m.ptr,10)[5]
    if(!particles)particles=new Float32Array(memory.buffer,m.particles,6*count).slice()
    return fine?(full=m):(mini=m)
  }
  function render(frame:Request){
    const {w,h,cx,cy,scale,matrix,cut,planeOnly,opacity,mask,fine,buffer}=frame
    if(w<1||h<1||!Number.isInteger(w)||!Number.isInteger(h)||w*h>1700000||
      matrix.length!==9||!Number.isFinite(scale)||scale<=0)throw new Error('Invalid viewport')
    const {ptr,bytes}=get(fine)
    const count=w*h
    grow(memory,end+bytes+35*count)
    new Float32Array(memory.buffer,base,18).set([...matrix,cx,cy,scale,cut??2,opacity,radius,...(frame.normal??matrix.slice(6))])
    const offset=paint(w,h,ptr,end,+fine,cut===null?0:planeOnly?2:1,mask,+(k==='basophil'))
    const output=buffer?.byteLength===5*count?buffer:new ArrayBuffer(5*count)
    new Uint8Array(output).set(new Uint8Array(memory.buffer,offset,5*count))
    return output
  }
  return Object.assign(render,{prepare:(fine=true)=>{get(fine);return particles!}})
}
