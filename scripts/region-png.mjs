// Encode the hit-testing plane, NOT the image layer. Store two region IDs
// per byte and keep the exact red values expected by the viewer.
import {crc32,deflateSync} from 'node:zlib'

function uint32(value){
  const b=Buffer.allocUnsafe(4)
  b.writeUInt32BE(value)
  return b
}
function chunk(tag,bytes=Buffer.alloc(0)){
  const body=Buffer.concat([Buffer.from(tag),bytes])
  return Buffer.concat([uint32(bytes.length),body,uint32(crc32(body))])
}
export function regionMap(w,h,cells){
  if(cells.length!==w*h||w<1||h<1)throw Error('Bad region dimensions')
  const stride=1+Math.ceil(w/2)
  const rows=Buffer.alloc(stride*h)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const id=cells[y*w+x]
    if(id>5)throw Error('Region outside palette')
    rows[y*stride+1+(x>>1)]|=id<<(x&1?0:4)
  }
  const palette=Buffer.from([0,1,2,3,4,5].flatMap(id=>Array(3).fill(id*48)))
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([uint32(w),uint32(h),Buffer.from([4,3,0,0,0])])),
    chunk('PLTE',palette),
    chunk('IDAT',deflateSync(rows,{level:9})),
    chunk('IEND')
  ])
}
