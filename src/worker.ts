import {firstSection,projectFirst} from './firstSection'
import { prepareOrgan } from './microanatomy'
import { section } from './anatomy'
import { fieldWidth, finishLayer, fullColonPlane, prepareLayer, type renderSlide, sameSection, type Drawing, type Layer } from './slide'

export type Request = { id: number; view: Drawing; fine: boolean; paired?:boolean; haveMap?:boolean }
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
  const previous=fine?detail:preview
  const job=view.topic?prepareOrgan(view,previous):prepareLayer(view,previous,request.paired&&fine)
  if (fine) {
    for (let row=0; row<view.h; row+=12) {
      job.rows(row,Math.min(row+12,view.h))
      yield
    }
    detail = 'backing' in job?job.backing:job.layer
  } else {
    job.rows(0,view.h)
    preview = job.layer
  }
  const result = finishLayer(job.layer,view.focus)
  if(request.fine&&latest===request)latest=null
  self.postMessage({ ...result, ...request }, { transfer: [result.image.data.buffer, result.cells.buffer] })
  if(!request.haveMap)yield* overview(view,request.paired?(fine?440:160):220)
  // Complete the periphery off the interactive path. A new input replaces
  // this generator, and only a fully populated layer may become the cache.
  if(fine&&request.paired&&detail===job.layer&&navigator.hardwareConcurrency>=4){
    const plane=fullColonPlane(view)
    if(plane){
      yield
      const full=prepareLayer(plane,detail,true)
      for(let j=0;j<plane.h;j+=8){
        full.rows(j,Math.min(plane.h,j+8))
        yield
      }
      detail=full.layer
    }
  }
}
function* overview(view:Drawing,w:number) {
  if (!lastMap || lastMap.view.w<w || !sameSection(view,lastMap.view)) {
    const prepare=view.topic ? prepareOrgan : prepareLayer
    yield
    const {min,max,halfWidth:W} = section(view)
    const h = Math.max(1,Math.round(w*(max-min)/(2*W)))
    const map = {...view, wide:false, u:0,v:(min+max)/2,zoom:820/(2*W),focus:0,w,h}
    const miniature = prepare(map,lastMap)
    // An oblique, custom section can be interrupted by the very next drag.
    // Never hold up a new preview to finish the surface texture.
    for(let j=0;j<h;j+=24){
      miniature.rows(j,Math.min(j+24,h))
      if(w>220)yield
    }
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
function enqueue(request:Request){
  pending=request
  if(!running){running=true;channel.port2.postMessage(null)}
}
self.onmessage = async ({data}: MessageEvent<Request | null>) => {
  latest=data
  if (!data) { pending = undefined; task = undefined; return }
  // On a cold load the worker may start after both messages were sent.
  // Always deliver the initial low-resolution view before the refinement.
  if (pending && !pending.fine && pending.id === data.id && data.fine) draw(pending).next()
  const ready=firstSection(data.view,data.paired)
  if(ready&&data.fine){
    // Race local sampling with a slow download. Only the current view can
    // finish. A late HTTP response must not start another full render.
    let started=false
    const fallback=setTimeout(()=>{
      if(latest===data){started=true;enqueue(data)}
    },520)
    try{
      const pair=await ready
      if(latest!==data)return
      if(pair){
        const result=projectFirst(pair,data.view)
        pending=task=undefined
        latest=null
        self.postMessage({...data,...result},{transfer:[result.image.data.buffer,result.cells.buffer]})
        if(data.haveMap)return
        const w=data.paired?480:220,h=Math.round(pair.image.height*w/pair.image.width)
        const ctx=new OffscreenCanvas(w,h).getContext('2d')!
        ctx.drawImage(pair.image,0,0,w,h)
        const miniature=ctx.getImageData(0,0,w,h)
        const map={...data.view,u:0,v:0,zoom:820/(2*section(data.view).halfWidth),w,h}
        self.postMessage({view:map,overview:miniature},{transfer:[miniature.data.buffer]})
        return
      }
    }catch{ /* Local sampling also works without OffscreenCanvas. */ }
    finally{clearTimeout(fallback)}
    if(started||latest!==data)return
  }
  enqueue(data)
}
