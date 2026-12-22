import {bakedName,sampleRate,sampleVolume,type Source,type Volume} from './volumeData'
import {unpackVolume,tissueRenderer,type Render,type ViewFrame} from './tissueVolume'

export type Init={source:Source;base:string}
export type Request=Render & {serial:number}
export type Reply=ViewFrame & {request:Request}

async function load({source,base}:Init):Promise<Volume>{
  const name=bakedName(source)
  if(name&&typeof DecompressionStream!=='undefined'){
    try{
      const res=await fetch(new URL(name+'.vol',base))
      if(!res.ok)throw Error('Missing sample')
      const file=await res.blob()
      const rate=new Uint8Array(await file.slice(0,1).arrayBuffer())[0]
      const stream=file.slice(1).stream().pipeThrough(new DecompressionStream('deflate'))
      const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
      return unpackVolume(source,rate,bytes)
    }catch{ /* Compute the same anatomy locally if the static asset is unavailable. */ }
  }
  return sampleVolume(source,sampleRate(source))
}

let draw:ReturnType<typeof tissueRenderer>|undefined
let latest:Request|undefined
function send(request:Request,frame:ViewFrame){
  const transfers=[frame.pixels.buffer]
  if(frame.ids)transfers.push(frame.ids.buffer)
  self.postMessage({...frame,request},{transfer:transfers})
}
function paint(request:Request){
  const render=draw!
  if(!request.fine){send(request,render(request));return}
  // Interrupt a large still at band boundaries if the camera moves.
  const {w,h}=request
  const step=Math.max(12,Math.ceil(38000/w))
  const pixels=new Uint8ClampedArray(w*h*4)
  let ids:Uint8Array|undefined
  function band(start:number){
    if(request!==latest)return
    const end=Math.min(start+step,h)
    const frame=render(request,start,end)
    pixels.set(frame.pixels,start*w*4)
    if(frame.ids)(ids??=new Uint8Array(w*h)).set(frame.ids,start*w)
    if(end<h)setTimeout(()=>band(end),0)
    else send(request,{pixels,ids,scale:frame.scale})
  }
  band(0)
}
self.onmessage=async({data}:MessageEvent<Init|Request>)=>{
  if('source' in data){
    draw=tissueRenderer(data.source,await load(data))
    if(latest)paint(latest)
  }else{
    latest=data
    if(draw)paint(latest)
  }
}
