import { glandAt, type Specimen } from './anatomy'
import { createFallback } from './fallback'
import { loadFaces } from './faces'
import type { ModelRequest, ModelReply } from './modelWorker'
import type { ModelState } from './model'

// Keep GPU setup and rendering off the input thread. Only one frame can be
// outstanding. During a drag the following frame uses the most recent pose.
export function modelEngine(canvas:HTMLCanvasElement, specimen:Specimen, ready:()=>void) {
  const ctx = canvas.getContext('2d')!
  let worker:Worker|null=null
  if(typeof OffscreenCanvas !== 'undefined' && typeof createImageBitmap !== 'undefined'){
    try{worker=new Worker(new URL('./modelWorker.ts',import.meta.url),{type:'module'})}
    catch{ /* Some embedded browsers block module workers. Use the local projection. */ }
  }
  let disposed = false, busy = true, dirty = false
  let last:ModelState | undefined
  let preview:ReturnType<typeof createFallback>|undefined
  let timer:number|undefined
  let projection:ReturnType<typeof createFallback> | undefined
  let select:((id:number|null)=>void) | undefined
  const faces = loadFaces(specimen)
  const post = (msg:ModelRequest,transfer:Transferable[]=[])=>worker!.postMessage(msg,transfer)

  // Reuse a few small views at a fixed pose. Invalidate on any camera or
  // geometry change so the worker's raycaster always matches the screen.
  const cuts = new Map<string,ImageBitmap>()
  let pose='', requestedCut=''
  function clearCuts() {
    for (const image of cuts.values()) image.close()
    cuts.clear()
  }
  function paint(bitmap:ImageBitmap) {
    if (canvas.width!==bitmap.width) canvas.width=bitmap.width
    if (canvas.height!==bitmap.height) canvas.height=bitmap.height
    ctx.clearRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(bitmap,0,0)
    canvas.dataset.pose=requestedCut
    canvas.dataset.quality="fine"
  }
  function project(state:ModelState) {
    if(!preview || !canvas.clientWidth || !canvas.clientHeight)return
    preview.render(state)
    canvas.dataset.quality='preview'
    ready()
  }
  function render(state:ModelState) {
    last = state
    if (busy) {
      dirty=true
      if(state.layers && preview) project(state)
      return
    }
    const width=canvas.clientWidth,height=canvas.clientHeight
    if (!width || !height) return
    dirty = false
    requestedCut=[state.angle,state.azimuth??0,state.position,state.selected].join(',')
    if(projection){
      projection.render(state)
      canvas.dataset.pose=requestedCut
      canvas.dataset.quality='fine'
      return
    }
    const camera = JSON.stringify([state.yaw,state.pitch,state.zoom,state.motion,width,height,state.layers,state.layers?state.stain:null,state.layers?.opened?[state.azimuth,state.angle,state.position]:null])
    if (camera!==pose) { clearCuts(); pose=camera }
    const cached=cuts.get(requestedCut)
    if (cached) { clearTimeout(timer);timer=undefined;paint(cached);return }
    // Show a new layer arrangement before starting the expensive GL pass.
    // Unchanged small poses above go straight to the bitmap cache.
    if (state.layers) project(state)
    else timer=window.setTimeout(()=>{
      timer=undefined
      if(last&&busy&&!disposed)project(last)
    },45)
    busy = true
    post({state,width,height})
  }
  async function fallback() {
    worker?.terminate()
    const textures = await faces
    if (disposed || projection) return
    canvas.dataset.backend="fallback"
    projection = createFallback(canvas,textures,specimen)
    busy = false
    if (last) render(last)
    ready()
  }
  if (worker) {
    worker.onerror = event=>{event.preventDefault();void fallback()}
    worker.onmessage = ({data}:MessageEvent<ModelReply>) => {
      if ('fallback' in data) { void fallback(); return }
      if ('hit' in data) {
        select?.(data.hit ? glandAt(data.hit.x,data.hit.z,data.hit.y,specimen) : null)
        select = undefined
        return
      }
      const {bitmap} = data
      canvas.dataset.backend="webgl"
      clearTimeout(timer)
      timer=undefined
      if (!dirty || last?.motion) paint(bitmap)
      if (!last?.motion && bitmap.width*bitmap.height<=450000) {
        if (cuts.size>=4) {
          const [key,old]=cuts.entries().next().value!
          old.close()
          cuts.delete(key)
        }
        cuts.set(requestedCut,bitmap)
      } else bitmap.close()
      busy = false
      ready()
      if (dirty && last) render(last)
    }
    faces.then(async textures=>{
      if (disposed || projection) return
      preview=createFallback(canvas,textures,specimen)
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
      const displayed=projection??(canvas.dataset.quality==='preview'?preview:undefined)
      if (displayed) {
        const point = displayed.pick(x,y)
        callback(point ? glandAt(point.x,point.z,point.y,specimen) : null)
      } else {
        select = callback
        post({x,y})
      }
    },
    dispose() {
      disposed = true
      clearTimeout(timer)
      clearCuts()
      worker?.terminate()
      projection?.dispose()
    }
  }
}
