import {scans,type ScanKey} from '../wsi.ts'
import {observations,type FieldId} from './observations.ts'
import type {Point} from '../clinical/photoView.ts'

// Transfer one unrotated, normalized point to the coordinate system of
// the WSI. All other photographs intentionally have no physical scale.
export function slidePoint(key:FieldId,p:Point){
  const a=observations[key].wsi
  if(!a)return
  const [scan,point,width]=a,info=scans[scan],[x,y]=info.points[point]
  return {scan,x:x*info.mpp+(p.x-.5)*width,y:y*info.mpp+(p.y-.5)*width*.6}
}
export function slidePath(scan:ScanKey,p:Point,um:number,cssWidth:number){
  return 'slide/'+[scan,p.x.toFixed(2),p.y.toFixed(2),(um/Math.max(1,cssWidth)).toFixed(5),0].join('/')
}
export const aim=(key:FieldId)=>{
  const [x,y,r]=observations[key].spot
  return {x:x/100,y:y/100,r:r/100}
}
