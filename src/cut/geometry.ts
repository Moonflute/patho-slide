import {W,H,D,clamp,section,worldPoint,type Camera,type Cut,type View} from '../anatomy.ts'

export type UV={u:number;v:number}
export type Point={x:number;y:number}
export type Size={w:number;h:number}
type Axis='x'|'y'|'z'
const sides=[['x',W],['y',H],['z',D]] as const
export const span=(zoom:number)=>820/zoom

// Intersect a plane in slide coordinates with all six block faces. Do not
// infer the section outline from stain intensity (lumina can be white).
export function outline(cut:Cut){
  const plane=section(cut)
  const distance=({u,v}:UV,key:Axis,bound:number)=>
    Math.sign(bound)*(worldPoint(plane,u,v)[key]-bound)
  let points=[{u:-5,v:-5},{u:5,v:-5},{u:5,v:5},{u:-5,v:5}]
  for(const [axis,max] of sides)for(const limit of [-max,max]){
    const output:UV[]=[]
    for(let i=0;i<points.length;i++){
      const a=points[i],b=points[(i+1)%points.length]
      const d=distance(a,axis,limit),e=distance(b,axis,limit)
      if(d<=0)output.push(a)
      if((d<0&&e>0)||(d>0&&e<0)){
        const t=d/(d-e)
        output.push({u:a.u+(b.u-a.u)*t,v:a.v+(b.v-a.v)*t})
      }
    }
    points=output
  }
  return points
}

export function inside(poly:UV[],p:UV){
  return poly.every((a,i)=>{
    const b=poly[(i+1)%poly.length]
    return (b.u-a.u)*(p.v-a.v)-(b.v-a.v)*(p.u-a.u)>=-1e-8
  })
}

// Keep the central reticle in tissue even at a triangular corner. Clamping
// U and V separately would let the whole microscope field slip off the block.
export function bounded(poly:UV[],p:View):View{
  if(inside(poly,p))return p
  let best=Infinity,nearest=p
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length]
    const x=b.u-a.u,y=b.v-a.v
    const t=clamp(((p.u-a.u)*x+(p.v-a.v)*y)/(x*x+y*y||1))
    const u=a.u+t*x,v=a.v+t*y,d=(p.u-u)**2+(p.v-v)**2
    if(d<best){nearest={u,v,zoom:p.zoom};best=d}
  }
  return nearest
}
export function fit(poly:UV[],{w,h}:Size):View{
  const x=poly.map(p=>p.u),y=poly.map(p=>p.v)
  const l=Math.min(...x),r=Math.max(...x),t=Math.min(...y),b=Math.max(...y)
  const width=Math.max(r-l,(b-t)*w/Math.max(1,h))
  return {u:(l+r)/2,v:(t+b)/2,zoom:clamp(Math.floor(820*.93/width),18,800)}
}
export function onSlide({w,h}:Size,view:View,{x,y}:Point):UV{
  const d=span(view.zoom)/Math.max(1,w)
  return {u:view.u+(x-w/2)*d,v:view.v+(y-h/2)*d}
}
export function place({w,h}:Size,view:View,{u,v}:UV):Point{
  const s=w/span(view.zoom)
  return {x:w/2+(u-view.u)*s,y:h/2+(v-view.v)*s}
}
export function navigation(size:Size,view:View,target:Point,ratio:number,dx=0,dy=0):View{
  const zoom=clamp(view.zoom*ratio,18,1200)
  const old=onSlide(size,view,{x:target.x-dx,y:target.y-dy})
  const next=onSlide(size,{u:0,v:0,zoom},target)
  return {zoom,u:old.u-next.u,v:old.v-next.v}
}

const rad=Math.PI/180
export function cameraFor(cut:Cut,straight=false):Camera{
  const heading=(cut.azimuth??0)*rad
  const pitch=Math.PI/2-cut.angle*rad
  return straight?{yaw:heading,pitch,zoom:1.03}:
    {yaw:heading+.36,pitch:.29+pitch*.385,zoom:.99}
}
export function fromCamera(camera:Camera,cut:Cut):Cut{
  // The public angle range covers a hemisphere. Reverse both normal and
  // signed distance if looking at the other side of the section.
  const reverse=camera.pitch<0
  const angle=clamp(Math.round(90-Math.abs(camera.pitch)/rad),0,90)
  const azimuth=((Math.round(camera.yaw/rad)+(reverse?180:0))%360+360)%360
  const same=angle===cut.angle&&azimuth===(cut.azimuth??0)
  return {angle,azimuth,position:reverse&&!same?100-cut.position:cut.position}
}
export type Displayed=Cut&Camera&Size&{scale:number}
// Use the actual dimensions and scale of the displayed worker frame. A
// low-resolution preview can be a pixel off the aspect ratio of the CSS box.
export function project(frame:Displayed,size:Size){
  const {yaw,pitch,scale,w,h}=frame
  const plane=section(frame)
  const a=Math.sin(yaw),b=Math.cos(yaw),p=Math.sin(pitch),q=Math.cos(pitch)
  function at(u:number,v:number){
    const o=worldPoint(plane,u,v)
    return {x:size.w*(.5+scale*(b*o.x-a*o.z)/w),
      y:size.h*(.5+scale*(a*p*o.x-q*o.y+b*p*o.z)/h)}
  }
  const o=at(0,0),i=at(1,0),j=at(0,1)
  const xx=i.x-o.x,yx=i.y-o.y,xy=j.x-o.x,yy=j.y-o.y
  const det=xx*yy-xy*yx
  const facing=p*plane.cos+q*plane.sin*(a*plane.sa+b*plane.ca)
  return {
    matrix:[xx,yx,xy,yy,o.x,o.y] as const,facing,
    screen:({u,v}:UV)=>({x:o.x+xx*u+xy*v,y:o.y+yx*u+yy*v}),
    hit:({x,y}:Point)=>{
      if(Math.abs(facing)<.045||!det)return null
      const u=((x-o.x)*yy-(y-o.y)*xy)/det
      const v=((y-o.y)*xx-(x-o.x)*yx)/det
      const s=worldPoint(plane,u,v)
      return sides.every(([axis,max])=>Math.abs(s[axis])<=max+1e-7)?{u,v}:null
    }
  }
}
