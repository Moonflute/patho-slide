import type {Request} from './atlasWorker'
import type {tissueRenderer,ViewFrame} from './tissueVolume'

// One task per band lets new input preempt a still without the minimum
// timeout browsers impose on a chain of nested timers.
export function bandRenderer(render:ReturnType<typeof tissueRenderer>){
  const ticks=new MessageChannel()
  let job:(()=>void)|undefined
  ticks.port1.onmessage=()=>job?.()
  function draw(request:Request,start:number,stop:number,done:(frame:ViewFrame)=>void){
    const {w}=request
    const step=Math.max(12,Math.ceil(24576/w))
    const pixels=new Uint8ClampedArray(w*(stop-start)*4)
    const ids=new Uint8Array(w*(stop-start))
    let row=start
    job=()=>{
      const end=Math.min(row+step,stop)
      const frame=render(request,row,end)
      pixels.set(frame.pixels,(row-start)*w*4)
      ids.set(frame.ids,(row-start)*w)
      row=end
      if(row<stop)ticks.port2.postMessage(null)
      else{
        job=undefined
        done({pixels,ids,scale:frame.scale})
      }
    }
    job()
  }
  return {draw,cancel(){job=undefined}}
}
