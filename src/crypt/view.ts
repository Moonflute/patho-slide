import {lessons,type Field} from './observations.ts'
import type {CryptId} from './directory.ts'

export const turn=96
export const group=8
export const count=turn/group
export type Box=[x:number,y:number,width:number,height:number]
export const wrap=(n:number,steps=turn)=>(Math.round(n)%steps+steps)%steps

export const hasPair=(id:CryptId)=>id==='cryptitis'||id==='abscess'
export const pairMode=(id:CryptId,slug?:string)=>hasPair(id)&&slug?.split('-')[0]==='stains'

export function parse(id:CryptId,slug=''){
  const [key,at,point]=slug.split('-')
  const name=pairMode(id,slug)?'he':key
  const fields=lessons[id].fields
  const field=fields.find(f=>f.key===name)??fields[0]
  const view=/^\d+$/.test(at)&&+at>0&&+at<=turn?+at-1:0
  const site=field.key===name&&/^\d+$/.test(point)&&+point<=(field.inspect?.length??0)?+point:0
  return {field,view,site}
}
export const viewPath=(id:CryptId,f:Field,n:number,site=0,both=false)=>
  'crypt/'+id+'/'+(both&&hasPair(id)?'stains':f.key)+'-'+(wrap(n)+1)+(site?'-'+site:'')
export function crop(width:number,height:number,view:number,preview=false):Box{
  const cols=preview?8:4,rows=preview?6:2
  const w=width/cols,h=height/rows
  const index=preview?Math.floor(wrap(view)/2):wrap(view)%group
  return [index%cols*w,Math.floor(index/cols)*h,w,h]
}

// The crops are subpanels of the published figure. They are not locations
// estimated from a view angle. Keep the original labels and arrows visible.
export function subfield(id:CryptId,key:string,site:number,w:number,h:number):Box{
  const panel=site-1
  if(panel>=0){
    if(key==='plane'){
      if(id==='straight')return panel?[438,0,w-438,h]:[0,0,430,h]
      const cut=id==='cryptitis'?150:157
      return panel?[292,cut,w-292,h-cut]:[292,0,w-292,cut]
    }
    if(key==='he'||key==='pas')return panel?[398,0,w-398,h]:[0,0,392,h]
    if(key==='examples')return panel?[649,0,w-649,h]:[0,0,600,h]
    if(key==='crypt')return panel?[348,0,w-348,h]:[0,0,331,h]
    if(key==='separate')return [panel*285,0,Math.min(w-panel*285,286),h]
    if(key==='compare')return [panel*328,0,Math.min(w-panel*328,322),h]
  }
  return [0,0,w,h]
}
export function placement(box:Box,w:number,h:number,scale:number,x:number,y:number):Box{
  const fit=Math.min(w/box[2],h/box[3])*.94*scale
  const width=box[2]*fit,height=box[3]*fit
  return [(w-width)/2+Math.max(-1,Math.min(1,x))*Math.max(0,(width-w)/2),
    (h-height)/2+Math.max(-1,Math.min(1,y))*Math.max(0,(height-h)/2),width,height]
}
