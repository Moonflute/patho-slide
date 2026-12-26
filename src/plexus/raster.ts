import type {Specimen} from './directory.ts'
import {dims,isMono,lut,scale,volume,type Axis,type Display,type Vec} from './grid.ts'
import {identity,rotate} from '../molecular/camera.ts'

export type View={matrix:number[];zoom:number;x:number;y:number}
export type Model=Display&View&{
  id:Specimen;axis:Axis;at:number;trim:0|1|-1;projection:boolean;surface:number
}
export type Frame=Model&{w:number;h:number;fine:boolean;seq:number}
export type Result=Frame&{buffer:ArrayBuffer;elapsed:number}
export const resetView=():View=>({matrix:rotate(identity(),-.28,.52,.028),zoom:1,x:0,y:0})
export function framing(o:Pick<Frame,'matrix'|'zoom'|'x'|'y'|'w'|'h'|'id'>){
  const {matrix:m,zoom,x,y,w,h,id}=o
  const [width,height,depth]=dims(id),[pitch,,step]=scale(id)
  const aspect=step/pitch
  const extent=(i:number)=>Math.abs(m[i])*width+Math.abs(m[i+1])*height+Math.abs(m[i+2])*aspect*depth
  const factor=.918*zoom*Math.min(w/Math.max(extent(0),width*.87),h/Math.max(extent(3),height*.87))
  return {factor,aspect,cx:(.5+x)*w,cy:(.5+y)*h}
}
export function project(frame:Pick<Frame,'matrix'|'zoom'|'x'|'y'|'w'|'h'|'id'>,p:Vec){
  const {factor,aspect,cx,cy}=framing(frame)
  const [x,y,z]=p.map((v,i)=>v-.5*(dims(frame.id)[i]-1))
  const m=frame.matrix
  const f=(k:number)=>factor*(x*m[k]+y*m[k+1]+z*m[k+2]*aspect)
  return [cx+f(0),cy+f(3),f(6)] as Vec
}
export function clip(o:Pick<Model,'trim'|'axis'|'at'|'id'>){
  const last=dims(o.id)[o.axis]-1
  return [o.trim===1?o.at:0,o.trim===-1?o.at:last] as const
}
export function footprint(id:Specimen,axis:Axis,at:number){
  const box=([a,b]:number[])=>dims(id).map((n,i)=>i===axis?at:(i===(axis===0?1:0)?a:b)*n-.5) as Vec
  return [[0,0],[1,0],[1,1],[0,1]].map(box)
}

type Kernel={
  memory:WebAssembly.Memory;start:()=>number
  init:(w:number,h:number,d:number,aspect:number)=>number
  prepare:(smooth:number,mono:number,projection:number)=>void
  draw:(dest:number,w:number,h:number,y:number,end:number,factor:number,cx:number,cy:number,
    axis:number,from:number,to:number,mono:number,fine:number,projection:number,threshold:number)=>void
}
export function engine(instance:WebAssembly.Instance,id:Specimen,data:Uint8Array){
  const api=instance.exports as unknown as Kernel
  const memory=api.memory,start=api.start()
  if(data.length!==3*volume(id))throw Error('Incomplete image')
  const [nx,ny,nz]=dims(id),pitch=scale(id)
  const out=api.init(nx,ny,nz,pitch[2]/pitch[0])
  function extend(end:number){
    const remaining=end-memory.buffer.byteLength
    if(remaining>0)memory.grow(Math.ceil(remaining/65536))
  }
  extend(out)
  new Uint8Array(memory.buffer,start+832,data.length).set(data)
  let last=''
  function begin(frame:Frame){
    const {w,h,matrix,projection,axis,at,trim,smooth,channels,gain,zoom,x,y}=frame
    if(frame.id!==id||w*h>640000||w<=0||h<=0||matrix.length!==9||
      ![w,h,axis,at,channels].every(Number.isSafeInteger)||axis<0||axis>2||at<0||at>=dims(id)[axis]||
      ![...matrix,gain,zoom,x,y].every(Number.isFinite)||zoom<=0||zoom>10||Math.abs(trim)>1)
      throw Error('Bad view')
    const surface=projection?0:frame.surface,style=surface?2:+projection
    const mono=+isMono(frame),key=[+smooth,channels,gain,mono,style].join('/')
    extend(out+w*h*8)
    if(last!==key){
      new Uint8Array(memory.buffer,start,768).set(lut(id,frame))
      api.prepare(+smooth,mono,style)
      last=key
    }
    const [from,to]=clip(frame)
    const {factor,cx,cy}=framing(frame)
    new Float32Array(memory.buffer,start+768,9).set(matrix)
    let row=0
    return function next(n:number){
      const end=Math.min(h,row+n)
      api.draw(out,w,h,row,end,factor,cx,cy,axis,from,to,mono,+frame.fine,+projection,surface)
      row=end
      if(row===h)return memory.buffer.slice(out,out+8*w*h)
    }
  }
  return {begin}
}
