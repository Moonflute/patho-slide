import {D,W} from './anatomy.ts'

type Direction={x:number;y:number;z:number}
type Clip={normal:Direction;constant:number}

// The GPU still clips fragments at the exact tissue boundary. Skip only
// triangles wholly outside the same plane. Keep the full mesh for normals,
// and preserve draw order for translucent layers and picking.
export function interiorIndex(positions:Float32Array,source:Uint16Array) {
  const outside=new Uint8Array(positions.length/3)
  const indices=new Uint16Array(source.length)
  let previous=''

  // Orthographic projection. At grazing angles the pixel centre used for
  // clipping can lie outside an MSAA-covered triangle. Keep those faces and
  // leave four pixels of margin for the others (foreshortening up to 4x).
  function edgeOn(a:number,b:number,c:number,eye:Direction) {
    const p=positions
    const x=p[b]-p[a], y=p[b+1]-p[a+1], z=p[b+2]-p[a+2]
    const u=p[c]-p[a], v=p[c+1]-p[a+1], w=p[c+2]-p[a+2]
    const nx=y*w-z*v, ny=z*u-x*w, nz=x*v-y*u
    const dot=nx*eye.x+ny*eye.y+nz*eye.z
    return 16*dot*dot<=nx*nx+ny*ny+nz*nz
  }

  function update(eye:Direction,pixelSize:number,clip?:Clip,shiftY=0) {
    const n=clip?.normal
    const offset=clip?clip.constant+clip.normal.y*shiftY:0
    const key=[eye.x,eye.y,eye.z,pixelSize,n?.x,n?.y,n?.z,offset].join('/')
    if(previous===key)return
    previous=key
    const margin=4*pixelSize+.0001
    const xEdge=W+margin,zEdge=D+margin
    for(let i=0,k=0;i<outside.length;i++,k+=3){
      const x=positions[k],z=positions[k+2]
      outside[i]=(x>xEdge?1:x<-xEdge?2:0)|(z>zEdge?4:z<-zEdge?8:0)
      if(n&&n.x*x+n.y*positions[k+1]+n.z*z+offset < -margin)outside[i]|=16
    }
    let count=0
    for(let i=0;i<source.length;i+=3){
      const a=source[i],b=source[i+1],c=source[i+2]
      if((outside[a]&outside[b]&outside[c])&&!edgeOn(a*3,b*3,c*3,eye))continue
      indices[count++]=a
      indices[count++]=b
      indices[count++]=c
    }
    return count
  }
  return {indices,update}
}
