import {contours} from './meshSlice'
import {registered,windowAt,type Data} from './human/tomogram'
import type {MeshData} from './sculptGL'

type Frame={axis:number;cut:number;angle?:number;serial:number;mm?:number;preset?:number}
let data:MeshData
let acquisition:Data|undefined
self.onmessage=({data:msg}:MessageEvent<MeshData|Frame|{registration?:Data}>)=>{
  if('vertices' in msg){data=msg;return}
  if(!('serial' in msg)){acquisition=msg.registration;return}
  const paths=contours(data,msg.axis,msg.cut,msg.angle)
  if(acquisition&&msg.mm&&msg.preset!==undefined&&msg.preset>=0){
    // Compute the CT on the same plane as its contour. Never request a
    // second, independent bitmap that could settle at a different depth.
    const ct=registered(acquisition,msg.axis,msg.angle??0,msg.cut,msg.mm,windowAt('chest',msg.preset))
    self.postMessage({...msg,paths,ct},{transfer:[ct.rgba.buffer]})
  }else self.postMessage({...msg,paths})
}
