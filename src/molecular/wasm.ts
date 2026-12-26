import {clamp,type Window3D} from './camera.ts'
import type {Shapes} from './model.ts'

type Kernel={
  start:()=>number
  paint:(width:number,height:number,balls:number,rods:number,radius:number)=>number
  memory:WebAssembly.Memory
}

export function accelerated(module:WebAssembly.Module){
  const kernel=new WebAssembly.Instance(module).exports as unknown as Kernel
  const base=kernel.start(),memory=kernel.memory
  const buckets=new Int32Array(256)
  return function draw({balls,rods}:Shapes,cam:Window3D,precise:boolean,reuse?:ArrayBuffer){
    const count=cam.w*cam.h,n=balls.length,m=rods.length
    const size=n*6+m*3,bytes=base+size*8+(n+14)*4+count*8
    if(bytes>memory.buffer.byteLength)memory.grow(Math.ceil((bytes-memory.buffer.byteLength)/65536))
    const data=new Float64Array(memory.buffer,base,size)
    const order=new Int32Array(memory.buffer,base+size*8,n)
    const p=cam.matrix,o=cam.origin
    let minZ=Infinity,maxZ=-Infinity
    for(let i=0;i<n;i++){
      const b=balls[i],offset=6*i
      const x=b.xyz[0]-o[0],y=b.xyz[1]-o[1],z=b.xyz[2]-o[2]
      data[offset]=cam.x+(p[0]*x+p[1]*y+p[2]*z)*cam.scale
      data[offset+1]=cam.y-(p[3]*x+p[4]*y+p[5]*z)*cam.scale
      data[offset+2]=(p[6]*x+p[7]*y+p[8]*z)*cam.scale
      minZ=Math.min(minZ,data[offset+2]);maxZ=Math.max(maxZ,data[offset+2])
      data[offset+3]=Math.max(.65,b.r*cam.scale)
      data[offset+4]=b.color
      data[offset+5]=b.shade
      order[i]=i
    }
    // A full JS comparator sort costs more than drawing several thousand
    // small residues. Bucket front-to-back for diagrams. The per-pixel depth
    // test in the kernel still uses the exact depth of each surface.
    if(n>1000){
      buckets.fill(0)
      const scale=255.99/(maxZ-minZ||1)
      for(let i=0;i<n;i++)buckets[(maxZ-data[i*6+2])*scale|0]++
      let sum=0
      for(let i=0;i<256;i++){const len=buckets[i];buckets[i]=sum;sum+=len}
      for(let i=0;i<n;i++)order[buckets[(maxZ-data[i*6+2])*scale|0]++]=i
    }else order.sort((i,j)=>data[j*6+2]-data[i*6+2])
    for(let i=0;i<m;i++){
      const rod=rods[i],offset=6*n+3*i
      data[offset]=rod.a
      data[offset+1]=rod.b
      data[offset+2]=Math.max(.6,rod.r*cam.scale)
    }
    const r=precise?clamp(Math.round(cam.scale*.59),4,34):0
    if(r){
      const offsets=new Int32Array(memory.buffer,order.byteOffset+order.byteLength,14)
      for(let k=0;k<14;k++){
        const a=r*(k<7?.43:1)
        offsets[k]=Math.round(a*Math.cos(2.4*k))+cam.w*Math.round(a*Math.sin(2.4*k))
      }
    }
    const start=kernel.paint(cam.w,cam.h,n,m,r)
    const pixels=new Uint8Array(memory.buffer,start,count*4)
    const target=reuse&&reuse.byteLength===pixels.length?reuse:new ArrayBuffer(pixels.length)
    new Uint8Array(target).set(pixels)
    return target
  }
}
