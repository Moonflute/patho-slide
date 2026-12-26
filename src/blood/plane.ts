import type {Plane} from './study.ts'

export const frontScale=.437
export type Vector=[number,number,number]
export const limit=(n:number,start:number,end:number)=>Math.max(start,Math.min(n,end))
export function turnMatrix(m:number[],x:number,y:number){
  const c=Math.cos(x),s=Math.sin(x),a=Math.cos(y),b=Math.sin(y)
  const out:number[]=[]
  for(let i=0;i<3;i++){
    out[i]=c*m[i]+s*m[i+6]
    const z=c*m[i+6]-s*m[i]
    out[i+3]=a*m[i+3]-b*z
    out[i+6]=a*z+b*m[i+3]
  }
  return out
}
export const front=()=>[1,0,0,0,1,0,0,0,1]
export function aligned({axis,tilt}:Plane){
  const base=axis==='Z'?front():axis==='X'?[0,0,-1,0,1,0,1,0,0]:[1,0,0,0,0,-1,0,1,0]
  return turnMatrix(base,-tilt*Math.PI/180,0)
}
export const facing=(plane:Plane|null)=>plane?turnMatrix(aligned(plane),.67,.31):front()
export const dot=(a:number[],b:number[],j=0)=>a[j]*b[0]+a[j+1]*b[1]+a[j+2]*b[2]
export const project=(m:number[],p:Vector):Vector=>[dot(m,p),dot(m,p,3),dot(m,p,6)]
export function world(m:number[],x:number,y:number,z:number):Vector{
  return [m[0]*x+m[3]*y+m[6]*z,m[1]*x+m[4]*y+m[7]*z,m[2]*x+m[5]*y+m[8]*z]
}
export function onPlane(matrix:number[],plane:Plane,x:number,y:number){
  const normal=aligned(plane).slice(6),t=dot(matrix,normal,6)
  if(t<.0001)return null
  const z=(plane.depth*.01-x*dot(matrix,normal)-y*dot(matrix,normal,3))/t
  return world(matrix,x,y,z)
}
export type Lens={matrix:number[];x:number;y:number;zoom:number}
export const initial=(matrix=front()):Lens=>({matrix,x:0,y:0,zoom:1})
export function magnify(v:Lens,amount:number,x=0,y=0){
  const zoom=limit(v.zoom*amount,.46,4.8),k=zoom/v.zoom
  return {...v,zoom,x:limit(x+(v.x-x)*k,-.73*zoom,.73*zoom),y:limit(y+(v.y-y)*k,-.73*zoom,.73*zoom)}
}
