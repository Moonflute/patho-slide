import {rasterizer,type RenderRequest} from './cellRaster'

const draw=rasterizer()
self.onmessage=({data}:MessageEvent<RenderRequest>)=>{
  const pixels=draw(data)
  self.postMessage(pixels,{transfer:[pixels.buffer]})
}
