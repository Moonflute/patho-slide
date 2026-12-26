import {contours} from './meshSlice'
import type {MeshData} from './sculptGL'
let data:MeshData
self.onmessage=({data:msg}:MessageEvent<MeshData|{axis:number;cut:number;angle?:number;serial:number}>)=>{
  if('vertices' in msg){data=msg;return}
  self.postMessage({...msg,paths:contours(data,msg.axis,msg.cut,msg.angle)})
}
