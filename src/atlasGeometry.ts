import {W,H,D,section,worldPoint,type Cut} from './anatomy.ts'

export type Point={x:number;y:number;z:number}
export const dimensions=[W,H,D]
export const counts=dimensions.map(d=>Math.round(d*40))
export const walls:Cut[]=[90,0,90].flatMap((angle,i)=>[0,100].map(position=>({
  angle,position,azimuth:i===0?90:0,
})))
export const dot=(a:Point,b:Point)=>a.x*b.x+a.y*b.y+a.z*b.z
export function rectangle(cut:Cut,outside=false){
  const plane=section(cut)
  const {min,max,halfWidth}=plane
  const normal={x:plane.sin*plane.sa,y:plane.cos,z:plane.sin*plane.ca}
  const points=[[-halfWidth,min],[halfWidth,min],[halfWidth,max],[-halfWidth,max]].map(([u,v])=>{
    const p=worldPoint(plane,u,v)
    if(!outside)return p
    return {x:Math.sign(p.x)*W,y:Math.sign(p.y)*H,z:Math.sign(p.z)*D}
  })
  return {points,normal,offset:plane.offset}
}

// Sutherland–Hodgman clipping in world space. The same plane drives the
// glass, the contour and each face kept on the far side of the cut.
export function clip(points:Point[],distance:(p:Point)=>number){
  const out:Point[]=[]
  for(let i=0;i<points.length;i++){
    const a=points[i],b=points[(i+1)%points.length]
    const da=distance(a),db=distance(b)
    if(da<=0)out.push(a)
    if((da<=0)!==(db<=0)){
      const t=da/(da-db)
      out.push({x:a.x+t*(b.x-a.x),y:a.y+t*(b.y-a.y),z:a.z+t*(b.z-a.z)})
    }
  }
  return out
}

export function contour(points:Point[]){
  for(const sign of [1,-1]){
    points=clip(points,p=>sign*p.x-W)
    points=clip(points,p=>sign*p.y-H)
    points=clip(points,p=>sign*p.z-D)
  }
  return points
}
