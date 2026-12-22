import { D,H,W,section } from './anatomy'
import {wallSize} from './wallSize'
import { counts,walls } from './atlasGeometry'
import { field,prepareOrgan } from './microanatomy'
import type { OrganView } from './slide'

export type Surface={index:number;he:ImageData;pas:ImageData}
self.onmessage=({data:{topic,altered,mask}}:MessageEvent<OrganView>)=>{
  // Prepare near-side textures first and reuse both stains on rotation.
  if(!mask)for(const index of [5,3,1,4,2,0]){
    const cut=walls[index]
    const {min,max,halfWidth}=section(cut)
    const {w,h}=wallSize(cut)
    const {layer,rows}=prepareOrgan({...cut,w,h,topic,altered,mask:0,stain:'H&E',focus:0,u:0,v:(min+max)/2,zoom:820/(halfWidth*2)})
    rows(0,h)
    const he=new ImageData(layer.data as Uint8ClampedArray<ArrayBuffer>,w,h)
    const pas=new ImageData(layer.pas as Uint8ClampedArray<ArrayBuffer>,w,h)
    self.postMessage({index,he,pas},{transfer:[he.data.buffer,pas.data.buffer]})
  }
  if(!mask)return
  // One compact structure index per voxel, reused across all user selections.
  const sample=field(topic,altered)
  const [nx,ny,nz]=counts
  const grid=new Uint8Array(nx*ny*nz)
  let at=0
  for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    grid[at++]=sample((i+.5)/20-W,(j+.5)/20-H,(k+.5)/20-D)>>8
  }
  self.postMessage(grid,{transfer:[grid.buffer]})
}
