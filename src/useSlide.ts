import { useImperativeHandle, useLayoutEffect, useRef, useState, type Ref, type RefObject } from 'react'
import { defaultAngle,isOrgan,primary } from './atlasCatalog'
import {hasSection} from './firstSection'
import { W } from './anatomy'
import { fieldWidth, sameSection, type Drawing } from './slide'
import type { Frame, Overview, Request } from './worker'

type Parameters = Omit<Drawing, 'w'|'h'>
export type FirstView=(job:Parameters)=>void
type Raster = { view: Drawing; source: HTMLCanvasElement | HTMLImageElement | ImageBitmap }

// Keep decoded first views separate from the per-canvas frame cache.
// The six small default sections ship with the application. Decoding these
// does not request any additional network resources, even on a cold switch.
const miniatures=new Map<string,HTMLImageElement>()
const previews=import.meta.glob<string>('./previews/*.webp',{eager:true,query:'?inline',import:'default'})
for(const [topic] of primary){
  const url=previews['./previews/'+topic+'.webp']
  if(!url)continue
  const image=new Image()
  image.src=url
  miniatures.set(topic,image)
}
export const hasPreview=(topic:string)=>!!miniatures.get(topic)?.naturalWidth
const decoded=new WeakMap<HTMLImageElement,ImageBitmap>()
const warmed=new Map<string,HTMLImageElement>()
export function warmOrgan(topic:string,altered=false) {
  if(!isOrgan(topic))return
  const name=topic+(altered?'-alt':'')
  const cached=warmed.get(name)
  if(cached)return cached
  const img=new Image()
  img.src='./specimens/'+name+'.webp'
  warmed.set(name,img)
  if(warmed.size>8){
    const first=warmed.keys().next().value!
    decoded.get(warmed.get(first)!)?.close()
    warmed.delete(first)
  }
  img.decode().then(async()=>{
    if(!window.createImageBitmap||warmed.get(name)!==img||innerWidth<800)return
    try {
      const bitmap=await createImageBitmap(img)
      if(warmed.get(name)===img)decoded.set(img,bitmap)
      else bitmap.close()
    }catch{ /* draw the HTML image directly */ }
  },()=>{if(warmed.get(name)===img)warmed.delete(name)})
  return img
}

// Decode the six first views after the initial frame. On constrained
// devices keep hover/touch prefetch only. No slide tiles or photos here.
let scheduled=false
function warmTabs(){
  const network=(navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string}}).connection
  if(scheduled||network?.saveData||/2g|3g/.test(network?.effectiveType??'')||innerWidth<800)return
  scheduled=true
  const warm=()=>{for(const [topic] of primary)warmOrgan(topic)}
  if(window.requestIdleCallback)window.requestIdleCallback(warm,{timeout:1200})
  else setTimeout(warm,320)
}

function raster(view: Drawing, image: ImageData): Raster {
  const source = document.createElement('canvas')
  source.width = image.width
  source.height = image.height
  source.getContext('2d',{willReadFrequently:true})!.putImageData(image,0,0)
  return {view, source}
}

function renderer(el: HTMLCanvasElement, update: (frame: Frame | null) => void,
  map: (image: Overview) => void, compact: boolean, paired:boolean) {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), {type:'module'})
  const ctx = el.getContext('2d',{willReadFrequently:true})!
  let id = 0
  let timer: number
  let firstFrame=0
  let requestKey=''
  let lastInput = 0
  let view: Drawing
  let last: Frame | undefined
  let projection: Raster | undefined
  let overview: Raster | undefined
  let shownPlane = false
  // Bound the working set even on high-DPI screens and four-up comparisons.
  // A full frame includes the cell ID buffer, at six bytes per pixel.
  const small=matchMedia('(max-width: 800px), (pointer: coarse)').matches
  const limit = compact ? (small?390_000:710_000) : small?1_050_000:3_200_000
  const frames = new Map<string,Frame>()
  const maps: Overview[] = []
  const planes = new Map<number,HTMLImageElement>()
  let planeSpecimen: string|undefined
  let pixels = 0
  let key = ''

  function display(frame: Frame) {
    const {w,h} = frame.view
    if (el.width !== w) el.width = w
    if (el.height !== h) el.height = h
    ctx.putImageData(frame.image,0,0)
    // Multiple rapid drags can return to the very same cached frame.
    // Keep its source alive until another frame actually replaces it.
    if(last!==frame)projection=undefined
    last = frame
    el.dataset.quality = frame.fine ? 'fine' : 'preview'
    update(frame)
  }
  function showMap(data:Overview) {
    if (overview && sameSection(overview.view,data.view) && overview.view.w>=data.view.w) return
    overview = raster(data.view,data.overview)
    map(data)
  }
  function rememberMap(data:Overview) {
    const index=maps.findIndex(m=>sameSection(m.view,data.view))
    if(index>=0){
      if(maps[index].view.w>=data.view.w)return
      maps.splice(index,1)
    }
    maps.unshift(data)
    if(maps.length>(small?3:8))maps.pop()
    if(sameSection(data.view,view))showMap(data)
  }
  function remember(frame: Frame) {
    pixels -= frames.get(key)?.cells.length ?? 0
    frames.set(key,frame)
    pixels += frame.cells.length
    while (pixels>limit || frames.size>6) {
      const first = frames.entries().next().value!
      frames.delete(first[0])
      pixels -= first[1].cells.length
    }
  }

  // Reproject from the original frame, not a previously scaled copy. The
  // overview fills any exposed strips until new detail arrives.
  function paint(layer: Raster) {
    const {view:old,source} = layer
    const scale = el.width / fieldWidth(view.zoom)
    const w = fieldWidth(old.zoom)*scale, h = w*old.h/old.w
    const x=(el.width-w)/2+(old.u-view.u)*scale,y=(el.height-h)/2+(old.v-view.v)*scale
    ctx.drawImage(source,x,y,w,h)
  }
  function loadPlane(angle:number) {
    if(view.topic)return warmOrgan(view.topic,view.altered)!
    const name=view.specimen
    if (planeSpecimen!==name) {
      planes.clear()
      planeSpecimen=name
    }
    const existing=planes.get(angle)
    if (existing) return existing
    const source=new Image()
    source.fetchPriority='low'
    source.src='./specimens/'+name+'-cut'+angle+'.webp'
    planes.set(angle,source)
    return source
  }
  function previewPlane(current:number) {
    if(view.disease||import.meta.env.DEV)return
    if (view.topic&&(view.mask||view.angle!==defaultAngle(view.topic)))return
    if (view.azimuth || view.zoom>400 || view.position!==50 || ![0,45,90].includes(view.angle) || view.stain!=='H&E' || view.focus!==0) return
    const source = loadPlane(view.angle)
    const show = (image:HTMLImageElement) => {
      if (current!==id || el.dataset.quality==='fine'||view.wide&&last?.view.wide) return
      const w=image.naturalWidth,h=image.naturalHeight
      // The same decoded 640 px colon preview covers the whole cut face.
      // Reuse it once without a second network request or render pass.
      if(paired&&!view.topic&&w>=440&&!maps.some(m=>sameSection(view,m.view)&&m.view.w>=440)){
        const surface=document.createElement('canvas')
        surface.width=w;surface.height=h
        const c=surface.getContext('2d')!
        c.drawImage(image,0,0)
        rememberMap({overview:c.getImageData(0,0,w,h),view:{...view,u:0,v:0,w,h,zoom:820/(2*W)}})
      }
      const scale=Math.min(1,640/view.w,640/view.h)
      el.width=Math.round(view.w*scale)
      el.height=Math.round(view.h*scale)
      paint({source:decoded.get(image)??image,view:{...view,wide:false,zoom:820/(2*W),u:0,v:0,w,h}})
      last=projection=undefined
      el.dataset.quality='preview'
      shownPlane=true
    }
    if(source.complete&&source.naturalWidth)show(source)
    else{
      // Never substitute a default field for an altered or noncentral cut.
      const quick=view.topic&&!view.altered&&!view.wide&&view.disease===undefined&&view.zoom===200&&!view.u&&!view.v
        ?miniatures.get(view.topic):undefined
      if(quick?.naturalWidth)show(quick)
      source.addEventListener('load',()=>show(source),{once:true})
    }
  }
  worker.onmessage = ({data}:MessageEvent<Frame | Overview>) => {
    if ('overview' in data) {
      rememberMap(data)
      return
    }
    if (data.id !== id) {
      // A continuous slider drag can outpace preview generation. Show the
      // intermediate section while scrubbing, without enabling stale hit tests.
      const old = data.view
      const sameView = old.wide===view.wide && old.disease===view.disease && old.topic===view.topic && old.altered===view.altered && old.mask===view.mask && old.specimen===view.specimen && old.stain===view.stain && old.zoom===view.zoom &&
        Math.abs(old.u-view.u)<.01 && Math.abs(old.v-view.v)<.01
      if (!data.fine && sameView && performance.now()-lastInput<55 && el.dataset.quality==='pending') {
        last=projection=undefined
        el.width = old.w
        el.height = old.h
        ctx.putImageData(data.image,0,0)
      }
      return
    }
    if (data.fine) {
      remember(data)
      if(!compact&&!paired)warmTabs()
      // Fetch only the other two standard cuts of the active specimen, once
      // its detailed section is on screen. Skip small screens and data saver.
      const connection=(navigator as Navigator & {connection?:{saveData:boolean}}).connection
      if (!view.topic && !compact && !paired && el.clientWidth>=800 && !connection?.saveData &&
          view.position===50 && view.stain==='H&E') {
        for (const angle of [0,45,90]) loadPlane(angle)
      }
    }
    if (data.fine || !shownPlane || view.wide) display(data)
    // A baked preview has no region IDs. Use the matching worker result
    // for hit-testing while the high-resolution layer is still in progress.
    else if (view.topic) update(data)
  }
  return {
    request(job: Parameters,width: number,height: number) {
      // A tab may have already started this exact job before React commits
      // the rest of the workspace. Keep that worker and its pending result.
      const identity=JSON.stringify([width,height,job.topic,job.altered,job.mask,job.disease,job.angle,job.position,
        job.azimuth,job.zoom,job.u,job.v,job.specimen,job.stain,job.focus,!!job.wide])
      if(identity===requestKey)return
      requestKey=identity
      const changed=view&&(view.topic!==job.topic||view.disease!==job.disease)
      if(changed) {
        last=projection=undefined
      }
      if(job.topic)el.dataset.topic=job.topic
      const ratio = Math.min(Math.min(small?1.32:1.8, Math.max(1.16,devicePixelRatio)), (compact?830:1770)/width,
        (compact?620:1320)/height, Math.sqrt((compact?(small?185000:350000):small?560000:job.wide?940000:job.topic?1080000:1450000)/(width*height)))
      view = {...job, w: Math.round(width*ratio), h: Math.round(height*ratio)}
      const busy=performance.now()-lastInput<70
      lastInput = performance.now()
      const current = ++id
      clearTimeout(timer)
      cancelAnimationFrame(firstFrame)
      shownPlane=false
      const step = fieldWidth(view.zoom)/view.w
      // Match the worker's snap grid, including after fractional zoom and pan.
      key = JSON.stringify({...view,u:Math.round(view.u/step),v:Math.round(view.v/step)})
      const cached = frames.get(key)
      const known = maps.find(m=>sameSection(m.view,view))
      if (known) showMap(known)
      if (cached && known && !(busy&&last&&sameSection(last.view,view))) {
        frames.delete(key)
        frames.set(key,cached)
        worker.postMessage(null)
        display(cached)
        return
      }
      el.dataset.quality = 'pending'
      const reuse = last && last.view.wide===view.wide && sameSection(last.view,view) && last.view.focus === job.focus
      if (last && reuse) {
        projection ??= raster(last.view,last.image)
        // Project directly from the last full frame, at a bounded sampling
        // rate during a drag. Keep its native buffer and identity map intact.
        const ratio=Math.min(1,(small?390:740)/view.w,(small?460:650)/view.h)
        const pw=Math.round(view.w*ratio),ph=Math.round(view.h*ratio)
        if(el.width!==pw)el.width=pw
        if(el.height!==ph)el.height=ph
        ctx.clearRect(0,0,el.width,el.height)
        const bound=fieldWidth(last.view.zoom)
        const visible=fieldWidth(view.zoom)
        if (overview && sameSection(overview.view,view) &&
            (Math.abs(last.view.u-view.u)>(bound-visible)/2||Math.abs(last.view.v-view.v)>(bound*last.view.h/last.view.w-visible*view.h/view.w)/2))paint(overview)
        paint(projection)
      } else {
        previewPlane(current)
        if(changed&&!shownPlane)ctx.clearRect(0,0,el.width,el.height)
      }
      update(null)
      const submit = (view:Drawing,fine:boolean) => {
        const haveMap=paired&&maps.some(m=>sameSection(view,m.view)&&m.view.w>=(fine?440:160))
        worker.postMessage({view,fine,id:current,paired,haveMap} satisfies Request)
      }
      // An exact first view already on screen needs no second procedural
      // thumbnail. The worker returns the full image and its region map.
      const standard=hasSection(view,paired)
      if(standard&&shownPlane){
        firstFrame=requestAnimationFrame(()=>submit(view,true))
        return
      }
      if (!(busy&&reuse&&known)&&(!shownPlane || view.topic || view.wide) && (!reuse || last?.view.zoom !== view.zoom || !known || compact)) {
        const scale = Math.min(1,(compact?220:job.topic?236:306)/width,(job.topic?230:300)/height)
        const low={...job,w: Math.round(width*scale),h: Math.round(height*scale)}
        if(shownPlane&&!view.wide)firstFrame=requestAnimationFrame(()=>submit(low,false))
        else submit(low,false)
      } else {
        worker.postMessage(null)
      }
      timer = window.setTimeout(()=>{
        cancelAnimationFrame(firstFrame)
        if(cached&&known)display(cached)
        else submit(view,true)
      },reuse&&busy?(paired?68:124):standard?32:small?110:56)
    },
    dispose() {
      id++
      clearTimeout(timer)
      cancelAnimationFrame(firstFrame)
      worker.terminate()
    },
  }
}

export function useSlide(canvas: RefObject<HTMLCanvasElement | null>, job: Parameters, compact=false,firstView?:Ref<FirstView>,paired=false) {
  const instance = useRef<ReturnType<typeof renderer> | null>(null)
  const [frame,setFrame] = useState<Frame | null>(null)
  const [overview,setOverview] = useState<Overview | null>(null)
  const [size,resize] = useState({w:0,h:0})
  useLayoutEffect(() => {
    const el = canvas.current!
    const measure = () => resize(old => old.w === el.clientWidth && old.h === el.clientHeight ? old : {w: el.clientWidth,h: el.clientHeight})
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    measure()
    instance.current = renderer(el,setFrame,setOverview,compact,paired)
    return () => { observer.disconnect(); instance.current?.dispose() }
  },[compact,paired])
  useImperativeHandle(firstView,()=>next=>{
    if(size.w&&size.h)instance.current?.request(next,size.w,size.h)
  },[size])
  const { angle,position,azimuth,u,v,zoom,stain,focus,specimen,topic,altered,mask,disease,wide } = job
  useLayoutEffect(() => {
    if (size.w && size.h) instance.current?.request({ angle,position,azimuth,u,v,zoom,stain,focus,specimen,topic,altered,mask,disease,wide },size.w,size.h)
  },[size,angle,position,azimuth,u,v,zoom,stain,focus,specimen,topic,altered,mask,disease,wide,compact])
  return { tags:frame?.labels ?? [], size, frame, overview }
}
