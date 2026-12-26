import type {MeshData} from './sculptGL'
type Point={x:number;y:number;edges:number[];material:number}
export type Outline={material:number;closed:boolean;path:number[]}

// Index intersections by mesh edge, not rounded coordinates. Adjacent
// triangles then share exactly one vertex. Do not cap an open tube or shell.
export function contours(mesh:MeshData,axis:number,cut:number):Outline[]{
  const {vertices,indices}=mesh
  const shorts=new Int16Array(vertices.buffer,vertices.byteOffset,vertices.length/2)
  const pitch=1.6/32767, n=vertices.length/12
  const depth=cut/pitch
  const [u,v]=[[2,1],[0,2],[0,1]][axis]
  const nodes=new Map<number,Point>()
  function hit(a:number,b:number){
    if(a>b){const tmp=b;b=a;a=tmp}
    const key=a*n+b
    if(!nodes.has(key)){
      const i=a*6,j=b*6
      const t=(depth-shorts[i+axis])/(shorts[j+axis]-shorts[i+axis])
      nodes.set(key,{material:vertices[a*12+9],edges:[],
        x:(shorts[i+u]*(1-t)+shorts[j+u]*t)*pitch,
        y:-(shorts[i+v]*(1-t)+shorts[j+v]*t)*pitch})
    }
    return key
  }
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    const A=shorts[a*6+axis]<=depth,B=shorts[b*6+axis]<=depth,C=shorts[c*6+axis]<=depth
    if(A===B&&A===C)continue
    const l=A!==B?hit(a,b):hit(a,c)
    const r=B!==C?hit(b,c):hit(c,a)
    nodes.get(l)!.edges.push(r)
    nodes.get(r)!.edges.push(l)
  }
  const result:Outline[]=[]
  function trace(first:number){
    const point=nodes.get(first)
    if(!point)return
    const path:number[]=[]
    let key=first,closed=false
    while(nodes.has(key)){
      const p=nodes.get(key)!
      nodes.delete(key)
      path.push(p.x,p.y)
      if(p.edges.includes(first)&&path.length>4){closed=true;break}
      const next=p.edges.find(edge=>nodes.has(edge))
      if(next===undefined)break
      key=next
    }
    if(path.length>=4)result.push({path,material:point.material,closed})
  }
  for(const [key,p] of nodes)if(p.edges.length===1)trace(key)
  for(const key of nodes.keys())trace(key)
  return result.sort((a,b)=>a.material-b.material)
}
