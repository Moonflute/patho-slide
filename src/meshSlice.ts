import type {MeshData} from './sculptGL'
type Point={key:number;x:number;y:number;edges:Point[];material:number;seen:boolean;out?:Point}
export type Outline={material:number;closed:boolean;path:number[];patches?:number[];shell?:number;inward?:boolean}
type Segment={first:number;last:number;piece:Outline}

// Follow only the 3D edge pairs recorded in the source mesh. A partly open
// chain does not produce a fill. Individual arcs remain available as strokes
// and carry their own selection IDs even where the merged face has no ID.
function complete(segments:Segment[],mesh:MeshData,result:Outline[]){
  const {vertices,seams}=mesh
  if(!seams||!segments.length)return
  const n=vertices.length/12
  const byEnd=new Map<number,Segment>()
  const mate=new Map<number,number>()
  const index=(a:number,b:number)=>a<b?a*n+b:b*n+a
  const parent=Uint8Array.from({length:256},(_,i)=>i)
  function root(id:number){
    while(parent[id]!==id)id=parent[id]=parent[parent[id]]
    return id
  }
  for(const s of segments){byEnd.set(s.first,s);byEnd.set(s.last,s)}
  for(let i=0;i<seams.length;i+=4){
    const a=seams[i],b=seams[i+1],c=seams[i+2],d=seams[i+3]
    const x=root(vertices[a*12+9]),y=root(vertices[c*12+9])
    parent[Math.max(x,y)]=Math.min(x,y)
    const l=index(a,b),r=index(c,d)
    if(!byEnd.has(l)||!byEnd.has(r))continue
    mate.set(l,r);mate.set(r,l)
  }
  const seen=new Set<Segment>()
  const connected=new Set<number>()
  for(const start of segments){
    if(seen.has(start))continue
    const end=start.first
    let key=end
    const path:number[]=[],materials=new Map<number,number>()
    while(true){
      const segment=byEnd.get(key)
      if(!segment||seen.has(segment))break
      seen.add(segment)
      const forward=key===segment.first
      const {path:p,material}=segment.piece
      materials.set(material,(materials.get(material)??0)+p.length)
      const last=forward?segment.last:segment.first
      for(let j=0;j<p.length-2;j+=2){
        const i=forward?j:p.length-2-j
        path.push(p[i],p[i+1])
      }
      key=mate.get(last)??-1
      if(key!==end)continue
      if(path.length<6)break
      const patches=[...materials.keys()].sort((a,b)=>materials.get(b)!-materials.get(a)!)
      const primary=patches[0],shell=root(primary)
      connected.add(shell)
      result.push({path,material:primary,shell,closed:true,patches})
      break
    }
  }
  // A lumen can be bounded by one patch on the inside and a joined contour
  // on the outside. Put both into the same even-odd fill when applicable.
  for(const line of result){
    const shell=root(line.material)
    if(line.closed&&connected.has(shell))line.shell=shell
  }
}

type Projection={
  axis:number;angle:number;vertices:Float64Array;planes:number;pool:Point[]
  table?:{ranges:Uint32Array;items:Uint32Array}
}
// Mesh buffers are immutable. Keep one oriented basis and one intersection
// pool per active mesh. Changing the angle invalidates the interval index.
// Returned paths contain copied numbers and cannot be changed by the pool.
const projections=new WeakMap<MeshData,Projection>()
const pitch=1.6/32767
function projection(mesh:MeshData,axis:number,angle:number){
  const old=projections.get(mesh)
  if(old&&old.axis===axis&&old.angle===angle)return old
  const {vertices}=mesh,n=vertices.length/12
  const shorts=new Int16Array(vertices.buffer,vertices.byteOffset,vertices.length/2)
  const [u,v]=[[2,1],[0,2],[0,1]][axis]
  // The third coordinate is the signed projection onto the same oblique
  // plane used for GPU clipping and software depth testing.
  const rad=angle*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad)
  const plane=old?.vertices??new Float64Array(3*n)
  for(let i=0;i<n;i++){
    const k=i*6,p=i*3
    const a=shorts[k+u],b=shorts[k+v],d=shorts[k+axis]
    plane[p]=axis===1?a:a*c-d*s
    plane[p+1]=axis===1?b*c-d*s:b
    plane[p+2]=d*c+(axis===1?b:a)*s
  }
  const data:Projection={axis,angle,vertices:plane,planes:0,pool:old?.pool??[]}
  projections.set(mesh,data)
  return data
}

// The same normal is shared by many consecutive depths during scrubbing.
// Preserve the original face order inside each interval. Candidate membership
// is conservative and all edge intersections use the original doubles.
const divisions=32
// Cover the central ±25,000 quantised units (±1.22 model units).
// Overflow falls into the outer intervals, including oblique cuts.
const bin=(z:number)=>Math.max(0,Math.min(divisions-1,Math.floor(z*(divisions/50000))+divisions/2))
function indexByDepth(indices:Uint32Array,plane:Float64Array){
  const ranges=new Uint32Array(divisions+1)
  const ends=new Uint8Array(indices.length/3*2)
  for(let i=0,p=0;i<indices.length;i+=3){
    const a=plane[indices[i]*3+2],b=plane[indices[i+1]*3+2],c=plane[indices[i+2]*3+2]
    const lo=ends[p++]=bin(Math.min(a,b,c)),hi=ends[p++]=bin(Math.max(a,b,c))
    for(let k=lo;k<=hi;k++)ranges[k+1]++
  }
  for(let i=1;i<=divisions;i++)ranges[i]+=ranges[i-1]
  // A pathological mesh with mostly spanning faces is cheaper to scan.
  if(ranges[divisions]>indices.length*1.25)return
  const items=new Uint32Array(ranges[divisions]),next=ranges.slice()
  for(let i=0,p=0;i<indices.length;i+=3,p+=2){
    for(let k=ends[p];k<=ends[p+1];k++)items[next[k]++]=i
  }
  return {ranges,items}
}

// Index intersections by mesh edge, not rounded coordinates. Adjacent
// triangles then share exactly one vertex. Do not cap an open tube or shell.
export function contours(mesh:MeshData,axis:number,cut:number,angle=0):Outline[]{
  const {vertices,indices}=mesh
  const n=vertices.length/12,depth=cut/pitch
  const projectionData=projection(mesh,axis,angle)
  const plane=projectionData.vertices
  // Avoid index setup on single cuts and when continuously changing the angle.
  if(++projectionData.planes===3&&indices.length>24000)projectionData.table=indexByDepth(indices,plane)
  const table=projectionData.table,bucket=bin(depth)
  const start=table?table.ranges[bucket]:0
  const stop=table?table.ranges[bucket+1]:indices.length/3
  const nodes=new Map<number,Point>()
  const {pool}=projectionData
  function hit(a:number,b:number){
    if(a>b){const tmp=b;b=a;a=tmp}
    const key=a*n+b
    const existing=nodes.get(key)
    if(existing)return existing
    const i=a*3,j=b*3
    const t=(depth-plane[i+2])/(plane[j+2]-plane[i+2])
    const p:Point=pool[nodes.size]??={key,x:0,y:0,material:0,edges:[],seen:false}
    p.key=key
    p.material=vertices[a*12+9]
    p.seen=false
    p.out=undefined
    p.edges.length=0
    p.x=(plane[i]*(1-t)+plane[j]*t)*pitch
    p.y=-(plane[i+1]*(1-t)+plane[j+1]*t)*pitch
    nodes.set(key,p)
    return p
  }
  for(let t=start;t<stop;t++){
    const i=table?table.items[t]:3*t
    const a=indices[i],b=indices[i+1],c=indices[i+2]
    const A=plane[a*3+2]<=depth,B=plane[b*3+2]<=depth,C=plane[c*3+2]<=depth
    if(A===B&&A===C)continue
    const l=A!==B?hit(a,b):hit(a,c)
    const r=B!==C?hit(b,c):hit(c,a)
    l.edges.push(r)
    r.edges.push(l)
    // Orient each segment from the descending edge of the wound triangle
    // to its ascending edge. A cut through a hollow shell has opposite
    // winding on the luminal and serosal boundaries.
    if(A!==B?!A:!C)l.out=r
    else r.out=l
  }
  const result:Outline[]=[],segments:Segment[]=[]
  function trace(first:Point){
    if(first.seen)return
    const path:number[]=[]
    let p=first,closed=false,reverse=false
    while(!p.seen){
      p.seen=true
      path.push(p.x,p.y)
      if(p.edges.includes(first)&&path.length>4){closed=true;break}
      let next:Point|undefined
      for(let i=0;i<p.edges.length;i++)if(!p.edges[i].seen){next=p.edges[i];break}
      if(!next)break
      if(path.length===2)reverse=p.out!==next
      p=next
    }
    if(path.length>=4){
      if(reverse)for(let i=0,j=path.length-2;i<j;i+=2,j-=2){
        const x=path[i],y=path[i+1]
        path[i]=path[j];path[i+1]=path[j+1]
        path[j]=x;path[j+1]=y
      }
      const piece={path,material:first.material,closed}
      result.push(piece)
      if(!closed&&mesh.seams)segments.push({first:reverse?p.key:first.key,last:reverse?first.key:p.key,piece})
    }
  }
  for(let i=0;i<nodes.size;i++)if(pool[i].edges.length===1)trace(pool[i])
  for(let i=0;i<nodes.size;i++)trace(pool[i])
  complete(segments,mesh,result)
  if(mesh.seams)for(const line of result){
    if(!line.closed)continue
    const a=line.path
    let area=0
    for(let i=0,j=a.length-2;i<a.length;j=i,i+=2)area+=a[j]*a[i+1]-a[i]*a[j+1]
    line.inward=(axis===2?-area:area)<0
  }
  return result.sort((a,b)=>a.material-b.material)
}
