import {section} from './anatomy'
import {prepareLayer,finishLayer,type Drawing} from './slide'
import {prepareOrgan} from './microanatomy'

self.onmessage=({data}:{data:{view:Drawing;positions:number[]}})=>{
  const {view,positions}=data
  for(const position of positions){
    const {halfWidth,min,max}=section({...view,position})
    const w=160,h=Math.max(1,Math.min(224,Math.round(w*(max-min)/(2*halfWidth))))
    const frame={...view,w,h,position,u:0,v:(min+max)*.5,zoom:820/(2*halfWidth),wide:false,focus:0}
    const job=(view.topic?prepareOrgan:prepareLayer)(frame)
    job.rows(0,h)
    const {image}=finishLayer(job.layer,0)
    self.postMessage({position,image},{transfer:[image.data.buffer]})
  }
}
