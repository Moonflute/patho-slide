import type {MeshData,Pose} from '../sculptGL'
import type {Plane} from './AnatomyView'

type Vec=[number,number,number]
type Box={lo:Vec;hi:Vec}
function empty():Box{return {lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity]}}
export function scope(mesh:MeshData){
  const boxes:Box[]=[]
  const {vertices}=mesh
  const v=new Int16Array(vertices.buffer,vertices.byteOffset,vertices.length/2)
  for(let i=0;i<v.length;i+=6){
    const j=vertices[2*i+9]+1
    const box=boxes[j]??=empty()
    for(let k=0;k<3;k++){
      if(v[i+k]<box.lo[k])box.lo[k]=v[i+k]
      if(v[i+k]>box.hi[k])box.hi[k]=v[i+k]
    }
  }
  return (parts:number[],detail=false)=>{
    const {lo,hi}=empty()
    for(const j of parts){
      const b=boxes[j]
      if(!b)continue
      for(let k=0;k<3;k++){
        lo[k]=Math.min(lo[k],b.lo[k])
        hi[k]=Math.max(hi[k],b.hi[k])
      }
    }
    if(hi[0]<lo[0])return {pivot:[0,0,0] as Vec,zoom:1}
    const pivot=lo.map((v,i)=>(hi[i]+v)*.8/32767) as Vec
    const extent=hi.map((v,i)=>(v-lo[i])*1.6/32767)
    return {pivot,zoom:Math.min(detail?64:6,Math.max(1,(detail?1.53:1.68)/Math.max(...extent)))}
  }
}
export type Scope=ReturnType<typeof scope>
export function planeVector({axis,angle,reverse}:Plane){
  const r=angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r)
  return [[c,0,s],[0,c,s],[s,0,c]][axis].map(n=>reverse?-n:n)
}
export function facing(plane:Plane,exact=false):Pick<Pose,'yaw'|'pitch'>{
  const [x,y,z]=planeVector(plane)
  const yaw=x||z?Math.atan2(x,z):0
  const pitch=Math.asin(y)
  if(exact)return {yaw,pitch}
  return {yaw:yaw-.27,pitch:pitch*.79+.12}
}
export function seesCut(p:Pose,plane:Plane){
  const [x,y,z]=planeVector(plane)
  return Math.cos(p.pitch)*(Math.sin(p.yaw)*x+Math.cos(p.yaw)*z)+Math.sin(p.pitch)*y>.27
}

// The 2D vector path is stored in section coordinates. Sign its two axes
// so that the map matches an orthogonal camera on the retained cut face.
// This also covers negative obliquity and either side of a horizontal cut.
export function mapAxes(plane:Plane){
  const {axis,reverse}=plane
  const right=reverse?-1:1
  if(axis===0)return [-right,1]
  if(axis===2)return [right,1]
  if(!plane.angle)return [1,-right]
  const sign=plane.angle<0?-1:1
  return [sign*right,-sign]
}

// A branched organ or disconnected annotation can have no tissue at the
// midpoint of its bounding box. Choose the closest plane strictly inside
// a triangle interval of the requested label, excluding coplanar triangles.
export function through(mesh:MeshData,id:number,plane:Plane,pivot:Vec){
  const n=planeVector({...plane,reverse:false})
  const mid=pivot.reduce((sum,v,i)=>sum+v*n[i],0)
  const v=new Int16Array(mesh.vertices.buffer,mesh.vertices.byteOffset,mesh.vertices.length/2)
  const project=(i:number)=>1.6/32767*(v[6*i]*n[0]+v[6*i+1]*n[1]+v[6*i+2]*n[2])
  let nearest=mid,best=Infinity
  const {indices}=mesh
  for(let t=0;t<indices.length;t+=3){
    if(mesh.vertices[indices[t]*12+9]+1!==id)continue
    const a=project(indices[t]),b=project(indices[t+1]),c=project(indices[t+2])
    const lo=Math.min(a,b,c),hi=Math.max(a,b,c)
    if(hi-lo<1e-7)continue
    const margin=.15*(hi-lo)
    if(mid>lo+margin&&mid<hi-margin)return mid
    const depth=(lo+hi)/2,delta=Math.abs(depth-mid)
    if(delta<best){nearest=depth;best=delta}
  }
  return nearest
}
