import { glandAt, type Specimen } from './anatomy'
import { createFallback } from './fallback'
import { loadFaces } from './faces'
import type { ModelRequest, ModelReply } from './modelWorker'
import type { ModelState } from './model'

// Keep GPU setup and rendering off the input thread. Only one frame can be
// outstanding. During a drag the following frame uses the most recent pose.
export function modelEngine(canvas:HTMLCanvasElement, specimen:Specimen, ready:()=>void) {
  const ctx = canvas.getContext('2d')!
  const worker = typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap !== 'undefined'
    ? new Worker(new URL('./modelWorker.ts',import.meta.url),{type:'module'}) : null
  let disposed = false, busy = true, dirty = false
  let last:ModelState | undefined
  let projection:ReturnType<typeof createFallback> | undefined
  let select:((id:number|null)=>void) | undefined
  const faces = loadFaces(specimen)
  const post = (msg:ModelRequest,transfer:Transferable[]=[])=>worker!.postMessage(msg,transfer)

  function render(state:ModelState) {
    last = state
    if (busy) { dirty=true; return }
    if (projection) { projection.render(state); return }
    const width=canvas.clientWidth,height=canvas.clientHeight
    if (!width || !height) return
    busy = true
    dirty = false
    post({state,width,height})
  }
  async function fallback() {
    worker?.terminate()
    const textures = await faces
    if (disposed || projection) return
    projection = createFallback(canvas,textures)
    busy = false
    if (last) render(last)
    ready()
  }
  if (worker) {
    worker.onerror = fallback
    worker.onmessage = ({data}:MessageEvent<ModelReply>) => {
      if ('fallback' in data) { void fallback(); return }
      if ('hit' in data) {
        select?.(data.hit ? glandAt(data.hit.x,data.hit.z) : null)
        select = undefined
        return
      }
      const {bitmap} = data
      if (canvas.width!==bitmap.width) canvas.width=bitmap.width
      if (canvas.height!==bitmap.height) canvas.height=bitmap.height
      ctx.clearRect(0,0,canvas.width,canvas.height)
      ctx.drawImage(bitmap,0,0)
      bitmap.close()
      busy = false
      ready()
      if (dirty && last) render(last)
    }
    faces.then(async textures=>{
      if (disposed || projection) return
      const images = await Promise.all(textures.map(t=>createImageBitmap(t,{imageOrientation:'flipY'})))
      if (disposed || projection) { images.forEach(i=>i.close()); return }
      post({faces:images,specimen,ratio:devicePixelRatio},images)
      busy = false
      if (last) render(last)
    }).catch(fallback)
  } else void fallback()
  return {
    render,
    pick(x:number,y:number,callback:(id:number|null)=>void) {
      if (projection) {
        const point = projection.pick(x,y)
        callback(point ? glandAt(point.x,point.z) : null)
      } else {
        select = callback
        post({x,y})
      }
    },
    dispose() {
      disposed = true
      worker?.terminate()
      projection?.dispose()
    }
  }
}
