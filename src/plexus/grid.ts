import {fields} from './fields.ts'
import type {Specimen} from './directory.ts'
export type Vec=[number,number,number]
export type Axis=0|1|2
export const axes=[0,1,2] as const
export const depthAxis=['X','Y','Z'] as const
export const planeAxes=['YZ','XZ','XY'] as const
export const uv=[[1,2],[0,2],[0,1]] as const
export const markers=['HuC/D','nNOS','ChAT']
export const colors=[[255,85,54],[20,181,255],[183,229,41]] as const
export const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v))
export const dims=(id:Specimen)=>fields[id].dims
export function scale(id:Specimen):Vec{
  const [x,y,z]=fields[id].pitch
  return [x*2,y*2,z]
}
export const volume=(id:Specimen)=>dims(id).reduce<number>((n,m)=>n*m,1)
export const where=(id:Specimen,p:Vec)=>{
  const [w,h]=dims(id)
  return (p[2]*h+p[1])*w+p[0]
}
export function position(id:Specimen,i:number):Vec{
  const [w,h]=dims(id)
  return [i%w,Math.floor(i/w)%h,Math.floor(i/(w*h))]
}
export function rawPoint(id:Specimen,index:Vec):Vec{
  const offset=fields[id].origin
  return [index[0]*2+.5+offset[0],index[1]*2+.5+offset[1],index[2]+offset[2]]
}
export function distance(id:Specimen,a:Vec,b:Vec){
  const steps=scale(id)
  return Math.hypot(...axes.map(i=>(a[i]-b[i])*steps[i]))
}
export function bounded(id:Specimen,p:Vec){
  const size=dims(id)
  return p.map((v,i)=>clamp(Math.round(v),0,size[i]-1)) as Vec
}
export function restore(data:Uint8Array,id:Specimen){
  const n=volume(id),[w,h]=dims(id),wh=w*h
  if(data.length!==3*n)throw Error('Unexpected grid size')
  for(let k=0;k<3;k++){
    const end=n*(k+1)
    for(let i=k*n+wh;i<end;i++)data[i]+=(data[i-wh]+data[i-w]+2*data[i-1]+2)>>2
  }
  return data
}

// Optional lateral 1:4:1 filter. Never borrow a signal from a neighbouring
// optical plane. The value probe always samples the original XY area means.
export function smoothLayer(data:Uint8Array,id:Specimen,i:number){
  const [w,h]=dims(id),l=i%w?i-1:i,r=i%w===w-1?i:i+1
  const y=Math.floor(i/w)%h,up=y?-w:0,down=y===h-1?0:w
  const a=data[l]+4*data[i]+data[r]
  const b=data[l+up]+4*data[i+up]+data[r+up]
  const c=data[l+down]+4*data[i+down]+data[r+down]
  return Math.floor((b+4*a+c+18)/36)
}
export type Display={channels:number;gain:number;smooth:boolean;mono:boolean}
export const defaultDisplay:Display={channels:7,gain:1,smooth:true,mono:false}
export const isMono=(s:Display)=>s.mono&&[1,2,4].includes(s.channels)
export function lut(id:Specimen,d:Display){
  const data=new Uint8Array(768)
  fields[id].windows.forEach(([lo,hi],index)=>{
    if(d.channels&(1<<index))for(let i=0;i<256;i++)
      data[256*index+i]=clamp(Math.round(255*d.gain*(i-lo)/(hi-lo)),0,255)
  })
  return data
}
export function color(r:number,g:number,b:number,mono:boolean){
  const channel=(k:Axis)=>mono?Math.max(r,g,b):Math.min(255,Math.round((r*colors[0][k]+g*colors[1][k]+b*colors[2][k])/255))
  return (255<<24|channel(2)<<16|channel(1)<<8|channel(0))>>>0
}
export function values(id:Specimen,data:Uint8Array,p:Vec):Vec{
  const i=where(id,p),n=volume(id)
  return [data[i],data[n+i],data[2*n+i]]
}
export type Cut={id:Specimen;axis:Axis;at:number;radius:number}
export function sectionRange({id,axis,at,radius}:Cut):[number,number]{
  return [Math.max(0,at-radius),Math.min(dims(id)[axis]-1,at+radius)]
}
export function section(data:Uint8Array,cut:Cut,d:Display){
  const {id,axis}=cut,[u,v]=uv[axis],n=volume(id)
  const size=dims(id),w=size[u],h=size[v],stride=[1,size[0],size[0]*size[1]]
  const [first,last]=sectionRange(cut),image=new Uint32Array(w*h)
  const convert=lut(id,d),mono=isMono(d)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const base=x*stride[u]+y*stride[v]
    let r=0,g=0,b=0
    for(let k=first;k<=last;k++){
      const i=base+k*stride[axis]
      r=Math.max(r,convert[d.smooth?smoothLayer(data,id,i):data[i]])
      g=Math.max(g,convert[256+(d.smooth?smoothLayer(data,id,n+i):data[n+i])])
      b=Math.max(b,convert[512+(d.smooth?smoothLayer(data,id,2*n+i):data[2*n+i])])
    }
    image[y*w+x]=color(r,g,b,mono)
  }
  return {w,h,image}
}
