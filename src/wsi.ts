import { clamp, section, type Cut, type View } from './anatomy.ts'
import { fieldWidth } from './slide.ts'

// Native matrix and DICOM PixelSpacing of the tissue volume (no label image).
export const scan={width:24960,height:27886,mpp:.2501,side:512,maxLevel:6}
export type Reference = { x:number; y:number; zoom:number; linked:boolean }
export const landmark = (long:boolean,zoom=200):Reference => ({
  x:long?15820:11850, y:long?20480:11300, zoom, linked:true,
})
const pxPerUnit=100/scan.mpp
export const nativeWidth=(zoom:number)=>fieldWidth(zoom)*pxPerUnit
export const bounded=(a:Reference):Reference=>({...a,x:clamp(a.x,0,scan.width),y:clamp(a.y,0,scan.height)})

// Match physical displacement and field width. The centres are independent
// landmarks: no anatomical registration is implied between two specimens.
export function followModel(r:Reference, before:View, after:View) {
  return bounded({...r,x:r.x+(after.u-before.u)*pxPerUnit,y:r.y+(after.v-before.v)*pxPerUnit,zoom:after.zoom})
}
export function followScan(v:View, before:Reference, after:Reference, cut:Cut) {
  const {min,max,halfWidth}=section(cut)
  return {u:clamp(v.u+(after.x-before.x)/pxPerUnit,-halfWidth,halfWidth),
    v:clamp(v.v+(after.y-before.y)/pxPerUnit,min,max),zoom:after.zoom}
}

export function tilePlan(r:Reference,w:number,h:number) {
  const span=r.zoom ? nativeWidth(r.zoom) : Math.max(scan.width,scan.height*w/h)
  const scale=w/span, left=r.x-span/2, top=r.y-h/(2*scale)
  const z=clamp(Math.ceil(Math.log2(scale))+scan.maxLevel,0,scan.maxLevel)
  const stride=scan.side*2**(scan.maxLevel-z)
  const tiles=[]
  for(let y=Math.max(0,Math.floor(top/stride));y*stride<Math.min(scan.height,top+h/scale);y++) {
    for(let x=Math.max(0,Math.floor(left/stride));x*stride<Math.min(scan.width,left+span);x++) {
      const d=(x+.5-r.x/stride)**2+(y+.5-r.y/stride)**2
      tiles.push({x:x*stride,y:y*stride,key:z+'/'+y+'/'+x,d})
    }
  }
  return {scale,left,top,stride,tiles:tiles.sort((a,b)=>a.d-b.d)}
}
