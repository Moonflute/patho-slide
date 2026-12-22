import {firstSection,projectFirst} from './firstSection'
import { prepareOrgan } from './microanatomy'
import { section } from './anatomy'
import { fieldWidth, finishLayer, prepareLayer, type renderSlide, sameSection, type Drawing, type Layer } from './slide'

export type Request = { id: number; view: Drawing; fine: boolean }
export type Frame = Request & ReturnType<typeof renderSlide>
export type Overview = { view: Drawing; overview: ImageData }

// A single pending view replaces all intermediate pointer events. The full
// resolution pass yields between strips so it cannot block a new preview.
const channel = new MessageChannel()
let pending: Request | undefined
let running = false
let lastMap: Layer | undefined
let preview: Layer | undefined
let detail: Layer | undefined
let task: Generator | undefined

function* draw(request: Request) {
  const { view, fine } = request
  const step = fieldWidth(view.zoom)/view.w
  // Snap to a common pixel grid, even after many subpixel drags.
  view.u = Math.round(view.u/step)*step
  view.v = Math.round(view.v/step)*step
  const prepare=view.topic ? prepareOrgan : prepareLayer
  const job = prepare(view, fine ? detail : preview)
  if (fine) {
    for (let row=0; row<view.h; row+=12) {
      job.rows(row,Math.min(row+12,view.h))
      yield
    }
    detail = job.layer
  } else {
    job.rows(0,view.h)
    preview = job.layer
  }
  const result = finishLayer(job.layer,view.focus)
  self.postMessage({ ...result, ...request }, { transfer: [result.image.data.buffer, result.cells.buffer] })
  yield* overview(view)
}
function* overview(view:Drawing) {
  if (!lastMap || !sameSection(view,lastMap.view)) {
    const prepare=view.topic ? prepareOrgan : prepareLayer
    yield
    const {min,max,halfWidth:W} = section(view)
    const w = 220, h = Math.max(1,Math.round(w*(max-min)/(2*W)))
    const map = {...view, wide:false, u:0,v:(min+max)/2,zoom:820/(2*W),focus:0,w,h}
    const miniature = prepare(map,lastMap)
    miniature.rows(0,h)
    lastMap = miniature.layer
    const {image} = finishLayer(lastMap,0)
    self.postMessage({ view:map, overview:image }, { transfer:[image.data.buffer] })
  }
}
channel.port1.onmessage = () => {
  if (pending) {
    task = draw(pending)
    pending = undefined
  }
  const until = performance.now()+9
  do {
    if (!task || task.next().done) { running=false; return }
  } while (performance.now()<until)
  channel.port2.postMessage(null)
}
let latest:Request|null=null
self.onmessage = async ({data}: MessageEvent<Request | null>) => {
  latest=data
  if (!data) { pending = undefined; task = undefined; return }
  // On a cold load the worker may start after both messages were sent.
  // Always deliver the initial low-resolution view before the refinement.
  if (pending && !pending.fine && pending.id === data.id && data.fine) draw(pending).next()
  const ready=firstSection(data.view)
  if(ready&&data.fine){
    try{
      const pair=await ready
      if(latest!==data)return
      if(pair){
        pending=undefined
        task=undefined
        const result=projectFirst(pair,data.view)
        const w=220,h=Math.round(pair.image.height*w/pair.image.width)
        const ctx=new OffscreenCanvas(w,h).getContext('2d')!
        ctx.drawImage(pair.image,0,0,w,h)
        const miniature=ctx.getImageData(0,0,w,h)
        const map={...data.view,zoom:820/(2*section(data.view).halfWidth),w,h}
        self.postMessage({...data,...result},{transfer:[result.image.data.buffer,result.cells.buffer]})
        self.postMessage({view:map,overview:miniature},{transfer:[miniature.data.buffer]})
        return
      }
    }catch{ /* Offline, unavailable canvas, or a missing asset: sample the volume. */ }
  }
  pending = data
  if (!running) { running=true; channel.port2.postMessage(null) }
}
