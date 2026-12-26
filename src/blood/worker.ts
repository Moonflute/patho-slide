import {renderer,type Request} from './raster'
import type {Family} from './samples'
import binary from './cell.wasm?url&inline'

let draw:ReturnType<typeof renderer>
type Init={kind:Family;particles?:Float32Array}
self.onmessage=({data}:MessageEvent<Init|Request[]>)=>{
  if(!Array.isArray(data)){
    const bytes=Uint8Array.from(atob(binary.split(',')[1]),c=>c.charCodeAt(0))
    draw=renderer(new WebAssembly.Instance(new WebAssembly.Module(bytes)),data.kind,data.particles)
    if(!data.particles)self.postMessage({particles:draw.prepare()})
    else draw.prepare(false)
    return
  }
  const pixels=data.map(draw)
  self.postMessage({pixels},{transfer:pixels})
}
