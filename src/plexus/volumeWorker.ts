import {imageBlob} from '../imageRequest'
import {fields} from './fields'
import {restore,volume} from './grid'
import {engine,type Frame} from './raster'
import type {Specimen} from './directory'

type Load={id:Specimen;url:string;cached?:Uint8Array}
type Setup={draw:true}
const fail=(error:'volume'|'renderer')=>self.postMessage({error})
let samples:Uint8Array|undefined,id:Specimen
let renderer:ReturnType<typeof engine>|undefined
const channel=new MessageChannel()
let scheduled=false,job:Frame|undefined,draw:ReturnType<ReturnType<typeof engine>['begin']>|undefined
let start=0,last=0,preview=16200

async function open(input:Load){
  id=input.id
  if(input.cached){samples=input.cached;self.postMessage({found:true});return}
  const signal=new AbortController().signal
  const file=await imageBlob(input.url,signal)
  if(file.size!==fields[id].size)throw Error('Unexpected field')
  const reader=file.stream().pipeThrough(new DecompressionStream('deflate')).getReader()
  const data=new Uint8Array(volume(id)*3)
  let n=0
  for(;;){
    const part=await reader.read()
    if(part.done)break
    data.set(part.value,n)
    n+=part.value.length
  }
  restore(data.subarray(0,n),id)
  if(self.crypto?.subtle){
    const bytes=await self.crypto.subtle.digest('SHA-256',data)
    const hash=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
    if(hash!==fields[id].pixels)throw Error('Checksum mismatch')
  }
  samples=data
  self.postMessage({raw:data})
}
async function setup(){
  const response=await fetch(new URL('./volume.wasm',import.meta.url))
  if(!response.ok||!samples)throw Error('Renderer unavailable')
  const kernel=await WebAssembly.instantiate(await response.arrayBuffer())
  renderer=engine(kernel.instance,id,samples)
  samples=undefined
  self.postMessage({ready:true})
}
function schedule(){
  if(scheduled)return
  scheduled=true
  channel.port2.postMessage(0)
}
function band(){
  scheduled=false
  if(!job||!renderer)return
  if(!draw){
    start=performance.now()
    if(!job.fine){
      const factor=Math.min(1,Math.sqrt(preview/(job.w*job.h)))
      job={...job,w:Math.max(1,Math.round(job.w*factor)),h:Math.max(1,Math.round(job.h*factor))}
    }
    draw=renderer.begin(job)
    last=performance.now()
  }
  const {w,h,fine}=job
  const buffer=draw(fine?Math.max(6,Math.floor(5600/w)):h)
  if(!buffer){schedule();return}
  const now=performance.now()
  if(!fine){
    const estimate=w*h*18/Math.max(1,now-last)
    preview=Math.max(8700,Math.min(42000,preview*.55+estimate*.45))
  }
  self.postMessage({result:{...job,elapsed:now-start,buffer}},{transfer:[buffer]})
  draw=undefined
  job=undefined
}
channel.port1.onmessage=()=>{
  try{band()}catch{fail('renderer')}
}
self.onmessage=({data}:MessageEvent<Load|Setup|Frame>)=>{
  if('url' in data){open(data).catch(()=>fail('volume'));return}
  if('draw' in data){setup().catch(()=>fail('renderer'));return}
  // A new motion preview may cancel a high-quality band in progress.
  draw=undefined
  job=data
  schedule()
}
