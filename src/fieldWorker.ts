import {drawField} from './teachingField'

self.onmessage=({data:{url,id,index}}:MessageEvent<{url:string;id:string;index:number}>)=>{
  const canvas=new OffscreenCanvas(1320,990)
  drawField(canvas.getContext('2d',{willReadFrequently:true})!,id,index)
  const bitmap=canvas.transferToImageBitmap()
  self.postMessage({url,bitmap},{transfer:[bitmap]})
}
