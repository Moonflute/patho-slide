import type {MeshData} from './sculptGL'
type Point={x:number;y:number;edges:number[];material:number}
export type Outline={material:number;closed:boolean;path:number[]}

// Index intersections by mesh edge, not rounded coordinates. Adjacent
// triangles then share exactly one vertex. Do not cap an open tube or shell.
export function contours(mesh:MeshData,axis:number,cut:number,angle=0):Outline[]{
  const {vertices,indices}=mesh
  const shorts=new Int16Array(vertices.buffer,vertices.byteOffset,vertices.length/2)
  const pitch=1.6/32767, n=vertices.length/12
  const depth=cut/pitch
  const [u,v]=[[2,1],[0,2],[0,1]][axis]
  // The third coordinate is the signed projection onto the same oblique
  // plane used for GPU clipping and software depth testing.
  const rad=angle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad)
  const plane=new Float64Array(3*n)
  for(let i=0;i<n;i++){
    const k=i*6,p=i*3
    const a=shorts[k+u],b=shorts[k+v],d=shorts[k+axis]
    plane[p]=axis===1?a:a*c-d*s
    plane[p+1]=axis===1?b*c-d*s:b
    plane[p+2]=d*c+(axis===1?b:a)*s
  }
  const nodes=new Map<number,Point>()
  function hit(a:number,b:number){
    if(a>b){const tmp=b;b=a;a=tmp}
    const key=a*n+b
    if(!nodes.has(key)){
      const i=a*3,j=b*3
      const t=(depth-plane[i+2])/(plane[j+2]-plane[i+2])
      nodes.set(key,{material:vertices[a*12+9],edges:[],
        x:(plane[i]*(1-t)+plane[j]*t)*pitch,
        y:-(plane[i+1]*(1-t)+plane[j+1]*t)*pitch})
    }
    return key
  }
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    const A=plane[a*3+2]<=depth,B=plane[b*3+2]<=depth,C=plane[c*3+2]<=depth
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
