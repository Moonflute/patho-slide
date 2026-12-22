import { contextOptions,createModel, type ModelState } from './model'
import type { Specimen } from './anatomy'

export type ModelRequest =
  | {faces:ImageBitmap[]; specimen:Specimen; ratio:number}
  | {state:ModelState; width:number; height:number}
  | {x:number; y:number}

export type ModelReply = {bitmap:ImageBitmap} | {hit:{x:number;y:number;z:number} | null} | {fallback:true}

const canvas = new OffscreenCanvas(1,1)
let model:ReturnType<typeof createModel>
self.onmessage = ({data}: MessageEvent<ModelRequest>) => {
  if ('faces' in data) {
    if (!canvas.getContext('webgl2',contextOptions(data.ratio))) {
      self.postMessage({fallback:true})
      return
    }
    model = createModel(canvas,data.specimen,data.faces,data.ratio)
  } else if ('state' in data) {
    if (!model) return
    model.render(data.state,data.width,data.height)
    const bitmap = canvas.transferToImageBitmap()
    self.postMessage({bitmap},{transfer:[bitmap]})
  } else if (model) {
    const hit = model.pick(data.x,data.y)
    self.postMessage({hit:hit ? {x:hit.x,y:hit.y,z:hit.z} : null})
  }
}
