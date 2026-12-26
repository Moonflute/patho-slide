import {deflateSync} from 'node:zlib'
import {dimensions} from '../src/volumeData.ts'
import {volumeOrders} from '../src/tissueVolume.ts'

// Merge the visibility bit and structural index in a palette. A smooth
// lamella compresses best when its long axis is the innermost stride.
// Try the six lossless permutations only when baking, never in the client.
export function packVolume(rate,grid,visible){
  if(rate<1||rate>127||grid.length!==visible.length)throw Error('Invalid tissue grid')
  const counts=new Uint32Array(512)
  for(let i=0;i<grid.length;i++)counts[grid[i]+(visible[i]?256:0)]++
  const codes=Array.from(counts.keys()).filter(x=>counts[x]).sort((a,b)=>counts[b]-counts[a])
  if(codes.length>256)throw Error('Palette overflow')
  const table=new Uint8Array(512)
  const body=new Uint8Array(grid.length+513)
  codes.forEach((code,i)=>{
    table[code]=i
    body[i]=code&255
    body[i+256]=code>>8
  })
  const values=new Uint8Array(grid.length)
  for(let i=0;i<grid.length;i++)values[i]=table[grid[i]+(visible[i]?256:0)]
  const n=dimensions(rate)
  const stride=[1,n[0],n[0]*n[1]]
  function arrange(index){
    const [x,y,z]=volumeOrders[index]
    const dx=stride[x],dy=stride[y],dz=stride[z]
    body[512]=index
    let offset=513
    for(let k=0;k<n[z];k++)for(let j=0;j<n[y];j++){
      let p=k*dz+j*dy
      for(let i=0;i<n[x];i++,p+=dx)body[offset++]=values[p]
    }
  }
  let best=Infinity,winner=0
  for(let i=0;i<volumeOrders.length;i++){
    arrange(i)
    const size=deflateSync(body,{level:2}).length
    if(size<best){best=size;winner=i}
  }
  arrange(winner)
  return Buffer.concat([Buffer.from([rate|128]),deflateSync(body,{level:8})])
}
