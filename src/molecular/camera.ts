import {diff,mid,sceneTargets,times,transform,type SiteScene,type Vec} from './model.ts'

export type Lens={matrix:number[];zoom:number;x:number;y:number}
export type Pose={view:Lens;center:Vec;span:number}
export type Window3D={origin:Vec;x:number;y:number;matrix:number[];scale:number;w:number;h:number}
export function window3D(p:Pose,w:number,h:number):Window3D{
  const {view,center,span}=p
  const scale=Math.min(w,h)*view.zoom/span
  return {origin:center,x:(.5+view.x)*w,y:(.5+view.y)*h,matrix:view.matrix,scale,w,h}
}
export function project(cam:Window3D,xyz:Vec):Vec{
  const t=transform(cam.matrix,diff(xyz,cam.origin))
  return [cam.x+t[0]*cam.scale,cam.y-t[1]*cam.scale,t[2]*cam.scale]
}
export const unit=(v:Vec)=>times(v,1/(Math.hypot(...v)||1))
export const cross=([x,y,z]:Vec,b:Vec):Vec=>[y*b[2]-z*b[1],z*b[0]-x*b[2],x*b[1]-y*b[0]]
export const dot=(v:Vec,w:Vec)=>v[0]*w[0]+v[1]*w[1]+v[2]*w[2]
export const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(v,max))
export const identity=()=>[1,0,0,0,1,0,0,0,1]
export function rotate(m:number[],horizontal:number,vertical:number,roll=0){
  const c=Math.cos(horizontal),s=Math.sin(horizontal),a=Math.cos(vertical),b=Math.sin(vertical)
  const t=Math.cos(roll),u=Math.sin(roll)
  const r=Array<number>(9)
  for(let i=0;i<3;i++){
    const x=c*m[i]+s*m[i+6],z=c*m[i+6]-s*m[i]
    const y=a*m[i+3]-b*z
    r[i]=t*x-u*y
    r[i+3]=u*x+t*y
    r[i+6]=a*z+b*m[i+3]
  }
  return r
}
export function lens(matrix=identity()):Lens{return {matrix,zoom:1,x:0,y:0}}
export function zoomTo(v:Lens,factor:number,x=0,y=0){
  const zoom=clamp(v.zoom*factor,.37,6)
  return {...v,zoom,x:clamp(x+(v.x-x)*zoom/v.zoom,-zoom,zoom),y:clamp(y+(v.y-y)*zoom/v.zoom,-zoom,zoom)}
}
const phi=Math.PI*(3-Math.sqrt(5))
// Try near-orthogonal views, favour projections that expose both atoms and
// their intervening gap. In linked mode evaluate the SAME basis for both sites.
export function framing(scenes:SiteScene[],aspect=1):Pose{
  const [left,right]=sceneTargets(scenes[0])
  let best=-Infinity,m=identity()
  const span=Math.max(...scenes.map(s=>s.span))
  const center=scenes.length>1?mid(scenes[0].center,scenes[1].center):scenes[0].center
  const samples=scenes.map(scene=>{
    const [a,b]=sceneTargets(scene)
    const xyz=[a,b,mid(a,b)]
    const rel=scene.balls.filter(p=>!scene.pair.includes(p.id))
      .map(p=>({r:p.r,delta:xyz.map(pt=>diff(p.xyz,pt))}))
    return {unit:unit(diff(b,a)),rel}
  })
  for(let i=0;i<130;i++){
    const z=1-(i+.5)/65,r=Math.sqrt(1-z*z)
    const depth:Vec=[r*Math.cos(i*phi),r*Math.sin(i*phi),z]
    const up=unit(cross(depth,diff(right,left))),side=cross(up,depth)
    let score=0
    for(const {unit,rel} of samples){
      score-=24*dot(unit,depth)**2
      for(const {r,delta} of rel){
        for(let j=0;j<3;j++){
          const pt=delta[j],d=dot(pt,depth)
          if(d<-.25)continue
          const projected=dot(pt,pt)-d*d
          const limit=(r+(j===2?.38:.78))**2
          if(projected<limit)score-=(1-projected/limit)*(j===2?2:4)
        }
      }
    }
    if(score>best){best=score;m=[...side,...up,...depth]}
  }
  // Keep the complete primary residues in the initial frame, including
  // elongated small molecules. The pivot remains the measured site.
  const core=scenes.flatMap(s=>s.balls.filter(p=>s.pair.some(i=>s.model.atoms[i][1]===s.model.atoms[p.id][1])))
  const w=Math.max(1,aspect),h=Math.max(1,1/aspect)
  let fit=Infinity,result:Pose={view:lens(m),center,span}
  for(const angle of [.18,-.18,.40,-.40,.7,-.7,1,-1,1.37,-1.37]){
    const matrix=rotate(m,0,0,angle)
    let l=0,r=0,t=0,b=0
    for(const ball of core){
      const [x,y]=transform(matrix,diff(ball.xyz,center))
      const rad=Math.max(.5,ball.r)
      l=Math.min(l,x-rad);r=Math.max(r,x+rad)
      b=Math.min(b,y-rad);t=Math.max(t,y+rad)
    }
    const dx=clamp((l+r)/2,-.19*span*w,.19*span*w)
    const dy=clamp((t+b)/2,-.17*span*h,.17*span*h)
    const size=Math.max(span,2*Math.max(r-dx,dx-l)/(.88*w),2*Math.max(t-dy,dy-b)/(.82*h))
    const cost=size*(1+.075*Math.abs(angle))+.25*Math.abs(dy)
    if(cost<fit){
      fit=cost
      result={view:{matrix,x:-dx/(size*w),y:dy/(size*h),zoom:1},center,span:size}
    }
  }
  return result
}
