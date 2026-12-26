import {raster,type CutStyle} from './human/cutPreview'
import {contours} from './meshSlice'
import {registered,windowAt,type Data} from './human/tomogram'
import type {MeshData} from './sculptGL'

type Frame={style?:CutStyle;axis:number;cut:number;angle?:number;serial:number;mm?:number;preset?:number}
let data:MeshData
let acquisition:Data|undefined
self.onmessage=({data:msg}:MessageEvent<MeshData|Frame|{registration?:Data}>)=>{
  if('vertices' in msg){data=msg;return}
  if(!('serial' in msg)){acquisition=msg.registration;return}
  const paths=contours(data,msg.axis,msg.cut,msg.angle)
  // Reslice and mask against the same contour. A newer cut must never be
  // filled by the previous image, including while a preset is changing.
  const ct=acquisition&&msg.mm&&msg.preset!==undefined&&msg.preset>=0?
    registered(acquisition,msg.axis,msg.angle??0,msg.cut,msg.mm,windowAt('chest',msg.preset)):undefined
  const {style,...plane}=msg
  const preview=style?raster(paths,style,ct):undefined
  const transfer:Transferable[]=[]
  if(ct)transfer.push(ct.rgba.buffer)
  if(preview)transfer.push(preview.rgba.buffer)
  self.postMessage({...plane,paths,ct,preview},{transfer})
}
