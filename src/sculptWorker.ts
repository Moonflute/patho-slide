import {prepare,type Surface} from './sculptSoftware'
import {wasmRaster} from './wasmRaster'
import binary from './raster.wasm?url&inline'
import type {Frame} from './sculptGL'

let renderer:ReturnType<typeof prepare>
let backend:string|undefined
function init(data:Surface){
  // Runs inside a dedicated worker. The no-network inline module shares the
  // worker cache. A site policy may explicitly forbid compiling WebAssembly.
  try{
    const bytes=Uint8Array.from(atob(binary.split(',')[1]),c=>c.charCodeAt(0))
    const render=wasmRaster(new WebAssembly.Module(bytes),data)
    backend='wasm'
    return render
  }catch{
    backend='js'
    return prepare(data)
  }
}
self.onmessage=(e:MessageEvent<Surface|{frame:Frame;storage?:ArrayBuffer;first:number;last:number}>)=>{
  if('mesh' in e.data){renderer=init(e.data);return}
  const picture=renderer(e.data.frame,e.data.storage,e.data.first,e.data.last)
  self.postMessage({...picture,backend},{transfer:[picture.pixels.buffer,picture.ids.buffer]})
  backend=undefined
}
