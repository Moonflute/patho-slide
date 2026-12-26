import {prepare,type Surface} from './sculptSoftware'
import type {Frame} from './sculptGL'

let renderer:ReturnType<typeof prepare>
self.onmessage=(e:MessageEvent<Surface|{frame:Frame;storage?:ArrayBuffer}>)=>{
  if('mesh' in e.data){renderer=prepare(e.data);return}
  const picture=renderer(e.data.frame,e.data.storage)
  self.postMessage(picture,{transfer:[picture.pixels.buffer,picture.ids.buffer]})
}
