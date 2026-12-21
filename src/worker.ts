import { renderSlide } from './slide'
self.onmessage = event => {
  const result = renderSlide(event.data)
  self.postMessage(result, { transfer: [result.image.data.buffer, result.cells.buffer] })
}
