import { useEffect, useRef, useState, type RefObject } from 'react'
import type { Drawing, renderSlide } from './slide'

type Frame = ReturnType<typeof renderSlide>
type Parameters = Omit<Drawing, 'w' | 'h'>

// Keep at most one render in the worker and one pending frame. While scrubbing,
// show intermediate results, then refine the final view at higher resolution.
function renderer(el: HTMLCanvasElement, update: (frame: Frame) => void, compact: boolean) {
  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  let pending: Drawing | null = null
  let busy = false
  let timer: number
  function submit(frame: Drawing) {
    if (busy) {
      pending = frame
    } else {
      busy = true
      worker.postMessage(frame)
    }
  }
  worker.onmessage = ({ data }: MessageEvent<Frame>) => {
    el.width = data.image.width
    el.height = data.image.height
    el.getContext('2d')!.putImageData(data.image, 0, 0)
    update(data)
    busy = false
    if (pending) {
      submit(pending)
      pending = null
    }
  }
  return {
    request(job: Parameters, width: number, height: number) {
      const frame = (ratio: number) => submit({ ...job, w: Math.round(width*ratio), h: Math.round(height*ratio) })
      frame(Math.min(1, 400/width, 420/height))
      clearTimeout(timer)
      timer = window.setTimeout(() => frame(Math.min(compact ? 1.5 : 2, (compact ? 800 : 1450)/width, 1100/height)), 135)
    },
    dispose() {
      clearTimeout(timer)
      worker.terminate()
    },
  }
}

export function useSlide(canvas: RefObject<HTMLCanvasElement | null>, job: Parameters, compact=false) {
  const instance = useRef<ReturnType<typeof renderer> | null>(null)
  const [frame, setFrame] = useState<Frame | null>(null)
  const [size, resize] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const el = canvas.current!
    const observer = new ResizeObserver(() => resize({ w: el.clientWidth, h: el.clientHeight }))
    observer.observe(el)
    instance.current = renderer(el, setFrame, compact)
    return () => { observer.disconnect(); instance.current?.dispose() }
  }, [compact])
  const { angle, position, u, v, zoom, stain, focus, specimen } = job
  useEffect(() => {
    if (size.w && size.h) instance.current?.request({ angle, position, u, v, zoom, stain, focus, specimen }, size.w, size.h)
  }, [size, angle, position, u, v, zoom, stain, focus, specimen])
  return { tags: frame?.labels ?? [], size, frame }
}
