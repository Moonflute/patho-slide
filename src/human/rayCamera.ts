import type {Grid,Study,Vec} from './grid.ts'
import type {RenderRequest} from './tomogram.ts'

// Downsampling is limited to the 0.4 mm template's ray image. Locate each
// 2×2×2 average at its physical centre, not the first contributing voxel.
export function rayGrid(grid:Grid,study:Study){
  const delta=study==='detail'?2:1
  const dims=grid.dims.map(x=>Math.floor(x/delta)) as Vec
  const step=grid.step.map(x=>x*delta) as Vec
  const lo=grid.origin.map((x,i)=>x+(delta-1)*grid.step[i]/2) as Vec
  const hi=lo.map((x,i)=>x+(dims[i]-1)*step[i]) as Vec
  return {dims,step,lo,hi,delta}
}
export type Projection=ReturnType<typeof rayGrid>
export function rayCamera({lo,hi}:Projection,{yaw,pitch,w,h,zoom}:RenderRequest){
  const s=Math.sin(yaw),c=Math.cos(yaw),m=Math.sin(pitch),n=Math.cos(pitch)
  const right=[c,s,0],down=[s*m,-c*m,-n],eye=[s*n,-c*n,m]
  const size=hi.map((x,i)=>x-lo[i]),center=size.map(x=>x/2)
  const range=Math.max(...size)
  const pitchMM=1.045*range/(zoom*Math.min(w,h))
  const origin=center.map((x,i)=>x-pitchMM*(right[i]*(w-1)+down[i]*(h-1))/2)
  return {right,down,eye,size,range,pitchMM,origin}
}
export function projectPoint(field:Projection,req:RenderRequest,site:Vec){
  const {right,down,pitchMM,origin}=rayCamera(field,req)
  const d=site.map((x,i)=>x-field.lo[i]-origin[i])
  const dot=(a:number[])=>d[0]*a[0]+d[1]*a[1]+d[2]*a[2]
  return [(dot(right)/pitchMM+.5)/req.w,(dot(down)/pitchMM+.5)/req.h]
}
export function hitPoint({dims:[w,h],lo,step}:Projection,index:number):Vec{
  const x=index%w,y=Math.floor(index/w)%h,z=Math.floor(index/(w*h))
  return [lo[0]+x*step[0],lo[1]+y*step[1],lo[2]+z*step[2]]
}
