import { useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { fieldWidth, sameSection, type Drawing } from './slide'
import type { Frame, Overview, Request } from './worker'

type Parameters = Omit<Drawing, 'w'|'h'>
type Raster = { view: Drawing; source: HTMLCanvasElement }

function raster(view: Drawing, image: ImageData): Raster {
  const source = document.createElement('canvas')
  source.width = image.width
  source.height = image.height
  source.getContext('2d')!.putImageData(image,0,0)
  return {view, source}
}

function renderer(el: HTMLCanvasElement, update: (frame: Frame | null) => void,
  map: (image: Overview) => void, compact: boolean) {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), {type:'module'})
  const ctx = el.getContext('2d')!
  let id = 0
  let timer: number
  let lastInput = 0
  let view: Drawing
  let last: Raster | undefined
  let overview: Raster | undefined

  // Reproject from the original frame, not a previously scaled copy. The
  // overview fills any exposed strips until new detail arrives.
  function paint(layer: Raster) {
    const {view:old,source} = layer
    const scale = el.width / fieldWidth(view.zoom)
    const w = fieldWidth(old.zoom)*scale, h = w*old.h/old.w
    ctx.drawImage(source, (el.width-w)/2 + (old.u-view.u)*scale, (el.height-h)/2 + (old.v-view.v)*scale,w,h)
  }
  worker.onmessage = ({data}:MessageEvent<Frame | Overview>) => {
    if ('overview' in data) {
      if (!sameSection(data.view,view)) return
      overview = raster(data.view,data.overview)
      map(data)
      return
    }
    if (data.id !== id) {
      // A continuous slider drag can outpace preview generation. Show the
      // intermediate section while scrubbing, without enabling stale hit tests.
      const old = data.view
      const sameView = old.specimen===view.specimen && old.stain===view.stain && old.zoom===view.zoom &&
        Math.abs(old.u-view.u)<.01 && Math.abs(old.v-view.v)<.01
      if (!data.fine && sameView && performance.now()-lastInput<55 && el.dataset.quality==='pending') {
        el.width = old.w
        el.height = old.h
        ctx.putImageData(data.image,0,0)
      }
      return
    }
    if (el.width !== data.view.w) el.width = data.view.w
    if (el.height !== data.view.h) el.height = data.view.h
    ctx.putImageData(data.image,0,0)
    last = raster(data.view,data.image)
    el.dataset.quality = data.fine ? 'fine' : 'preview'
    update(data)
  }
  return {
    request(job: Parameters,width: number,height: number) {
      const ratio = Math.min(Math.max(1.16, devicePixelRatio), (compact?830:1770)/width,
        (compact?620:1320)/height, Math.sqrt((compact?350000:1450000)/(width*height)))
      view = {...job, w: Math.round(width*ratio), h: Math.round(height*ratio)}
      lastInput = performance.now()
      const current = ++id
      el.dataset.quality = 'pending'
      const reuse = last && sameSection(last.view,view) && last.view.focus === job.focus
      if (last && reuse) {
        ctx.clearRect(0,0,el.width,el.height)
        if (overview && sameSection(overview.view,view)) paint(overview)
        paint(last)
      }
      update(null)
      const submit = (view:Drawing,fine:boolean) => worker.postMessage({view,fine,id:current} satisfies Request)
      if (!reuse || last?.view.zoom !== view.zoom || !overview || compact) {
        const scale = Math.min(1,(compact?220:306)/width,300/height)
        submit({...job,w: Math.round(width*scale),h: Math.round(height*scale)},false)
      } else {
        // Invalidate an in-flight refinement even when no preview is needed.
        worker.postMessage(null)
      }
      clearTimeout(timer)
      timer = window.setTimeout(()=>submit(view,true),85)
    },
    dispose() {
      clearTimeout(timer)
      worker.terminate()
    },
  }
}

export function useSlide(canvas: RefObject<HTMLCanvasElement | null>, job: Parameters, compact=false) {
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
    instance.current = renderer(el,setFrame,setOverview,compact)
    return () => { observer.disconnect(); instance.current?.dispose() }
  },[compact])
  const { angle,position,u,v,zoom,stain,focus,specimen } = job
  useLayoutEffect(() => {
    if (size.w && size.h) instance.current?.request({ angle,position,u,v,zoom,stain,focus,specimen },size.w,size.h)
  },[size,angle,position,u,v,zoom,stain,focus,specimen,compact])
  return { tags:frame?.labels ?? [], size, frame, overview }
}
