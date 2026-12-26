import {traces} from './traces.ts'
import type {Affine,Frame,Point,Window} from './library.ts'
export * from './library.ts'

export const identify:Affine=[1,0,0,1,0,0]
export const apply=([a,b,c,d,e,f]:Affine,p:Point)=>({x:a*p.x+c*p.y+e,y:b*p.x+d*p.y+f})
export function inverse([a,b,c,d,e,f]:Affine):Affine{
  const k=1/(a*d-b*c)
  return [d*k,-b*k,-c*k,a*k,(c*f-d*e)*k,(b*e-a*f)*k]
}
export function product([a,b,c,d,e,f]:Affine,[g,h,i,j,k,l]:Affine):Affine{
  return [a*g+c*h,b*g+d*h,a*i+c*j,b*i+d*j,a*k+c*l+e,b*k+d*l+f]
}
export const center:Point={x:640,y:480}
export const rect=(b:Window):Point=>({x:b[0]+b[2]*.5,y:b[1]+b[3]*.5})
export const glandCenter=(frame:Frame,index:number)=>{
  const p=traces[frame.n][index]
  return p.reduce((sum,a)=>({x:sum.x+a.x/p.length,y:sum.y+a.y/p.length}),{x:0,y:0})
}
export function glandAt(frame:Frame,point:Point){
  return traces[frame.n].findIndex(poly=>{
    let inside=false
    for(let i=0;i<poly.length;i++){
      const a=poly[i],b=poly[(i+1)%poly.length]
      if((a.y>point.y)!==(b.y>point.y) && point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)inside=!inside
    }
    return inside
  })
}

export const stageCamera={yaw:-.43,tilt:.96,zoom:1}
export type Rotation=typeof stageCamera
// Rotate first within the image and then around the horizontal screen axis.
// dx and dy are in the registered image, z is only an ordinal display offset.
export function basis(rotation:Rotation){
  const a=Math.sin(rotation.yaw),b=Math.cos(rotation.yaw)
  const c=Math.sin(rotation.tilt),d=Math.cos(rotation.tilt)
  return [b,-a,0,a*d,b*d,-c,a*c,b*c,d] as const
}
const corners=[{x:0,y:0},{x:1280,y:0},{x:1280,y:960},{x:0,y:960}]
export function stackPlanes(camera:Rotation,list:readonly Frame[],gap:number,w:number,h:number){
  const [a,c,,b,d,z]=basis(camera)
  // The footprint includes each frame's own alignment, not just the
  // central rectangle. Keep the framing stable as sections are revealed.
  let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity
  const projected=list.map((f,i)=>{
    const view:Affine=[a,b,c,d,0,z*i*gap]
    const pose=product(view,f.m)
    for(const p of corners){
      const {x,y}=apply(pose,p)
      x0=Math.min(x0,x);x1=Math.max(x1,x)
      y0=Math.min(y0,y);y1=Math.max(y1,y)
    }
    return view
  })
  const scale=.83*Math.min(w/(x1-x0),h/(y1-y0))*camera.zoom
  const fit:Affine=[scale,0,0,scale,(w-(x0+x1)*scale)/2,(h-(y0+y1)*scale)/2]
  return projected.map(view=>product(fit,view))
}
export function surfaceScale(gap:number,w:number,h:number,zoom:number){
  return Math.min(w/352,h/Math.max(352,Math.hypot(gap*7,315)*.97))*zoom
}
