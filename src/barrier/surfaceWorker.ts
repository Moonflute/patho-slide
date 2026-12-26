import {grids,human,type Field as Level} from './fields'
import {renderer,type Request} from './raster'
import {restoreGrid} from '../human/predict'

type Open={level:Level;url:string}
type Init={level:Level;source:Uint8Array}
type Job=Request&{serial:number}
type Paint=ReturnType<typeof renderer>
let paint:Paint|undefined
let frame:Job|undefined,band:ReturnType<Paint['begin']>|undefined
let preview=245*245
let start=0
const port=new MessageChannel()
async function volume({level,url}:Open){
  const [w,h,d]=grids[level].dims
  const response=await fetch(url)
  if(!response.ok||!response.body)throw Error('Missing volume')
  const reader=response.body.pipeThrough(new DecompressionStream('deflate')).getReader()
  const size=w*h*d
  const samples=new Uint8Array(size+(human(level)?Math.ceil(size/8):0))
  let n=0,last=0
  for(;;){
    const block=await reader.read()
    if(block.done)break
    samples.set(block.value,n)
    if(n<size)restoreGrid(samples,w,h,n,Math.min(size,n+block.value.length))
    n+=block.value.length
    if(n-last>samples.length*.065){self.postMessage({progress:n/samples.length});last=n}
  }
  if(n!==samples.length)throw Error('Incomplete volume')
  self.postMessage({raw:samples.subarray(0,size)},{transfer:[samples.buffer]})
}
async function kernel(){
  const file=await fetch(new URL('./surface.wasm',import.meta.url))
  if(!file.ok)throw Error('Missing renderer')
  return (await WebAssembly.instantiate(await file.arrayBuffer())).instance
}
async function open({level,source}:Init){
  // Do not compile WebAssembly or allocate surface buffers on the mobile
  // sections tab. The 2D view also works if the kernel cannot be loaded.
  try{
    paint=renderer(await kernel(),level,source)
    self.postMessage({ready:true})
  }catch{self.postMessage({error:'renderer'})}
}
function next(){
  if(!frame||!paint)return
  if(!band){
    start=performance.now()
    const w=frame.w,h=frame.h
    // At fit the 240 × 200 fluorescence volume is already oversampled
    // at 430 × 355. Increase the budget for zoomed projections.
    const budget=frame.projected?Math.min(530000,160000*Math.max(1,frame.zoom)**2):530000
    const scale=Math.min(1,Math.sqrt((frame.fine?budget:preview)/(w*h)))
    frame.w=Math.max(1,Math.round(w*scale))
    frame.h=Math.max(1,Math.round(h*scale))
    band=paint.begin(frame)
  }
  const {w,h,fine}=frame
  const buffer=band(fine?Math.max(6,Math.floor(20000/w)):h)
  if(!buffer){port.port2.postMessage(0);return}
  const time=performance.now()-start
  // Keep previews in the worker's frame budget even when software rendering.
  if(!fine&&(time<12||time>20)){
    const limit=Math.max(.68,Math.min(1.24,15/Math.max(time,1)))
    preview=Math.max(148**2,Math.min(387**2,preview*limit))
  }
  self.postMessage({frame:{...frame,buffer},time},{transfer:[buffer]})
  band=undefined
  frame=undefined
}
port.port1.onmessage=()=>{
  try{next()}
  catch{frame=undefined;band=undefined;self.postMessage({error:'renderer'})}
}
self.onmessage=({data}:MessageEvent<Open|Init|Job>)=>{
  if('url' in data){volume(data).catch(()=>self.postMessage({error:'volume'}));return}
  if('source' in data){open(data);return}
  if(!paint)return
  if(!frame)port.port2.postMessage(0)
  band=undefined
  frame=data
}
