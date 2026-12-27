import {bandRenderer} from './volumeBands'
import {bakedName,dimensions,sampleRate,sampleVolume,type Source,type Volume} from './volumeData'
import {unpackVolume,volumeOrders,tissueRenderer,type Render,type ViewFrame} from './tissueVolume'
import {readGrid} from './voxelCodec'

export type Init={source:Source;base:string}
export type Request=Render & {serial:number}
export type Reply=ViewFrame & {request:Request}

async function load({source,base}:Init):Promise<Volume>{
  const name=bakedName(source)
  if(typeof DecompressionStream!=='undefined'){
    try{
      const res=await fetch(new URL(name+'.vol',base))
      if(!res.ok)throw Error('Missing sample')
      const file=await res.blob()
      const header=new Uint8Array(await file.slice(0,2).arrayBuffer())
      const packed=header[0]===0,rate=packed?header[1]:header[0]
      const stream=file.slice(packed?2:1).stream().pipeThrough(new DecompressionStream('deflate'))
      const [x,y,z]=dimensions(rate&127)
      const size=x*y*z
      if(!size||size>10000000)throw Error('Invalid volume dimensions')
      const bytes=new Uint8Array(size+(rate&128?513:Math.ceil(size/8)))
      const reader=stream.getReader()
      let offset=0
      for(;;){
        const {done,value}=await reader.read()
        if(done)break
        bytes.set(value,offset)
        offset+=value.length
      }
      if(packed){
        if(!(rate&128)||offset<=513)throw Error('Incomplete tissue map')
        const [a,b]=volumeOrders[bytes[512]],n=[x,y,z]
        readGrid(bytes.slice(513,offset),bytes.subarray(513),n[a],n[a]*n[b])
      }else if(offset!==bytes.length)throw Error('Incomplete volume')
      return unpackVolume(source,rate,bytes)
    }catch{ /* Compute the same anatomy locally if the static asset is unavailable. */ }
  }
  return sampleVolume(source,sampleRate(source))
}

let render:ReturnType<typeof tissueRenderer>|undefined
let bands:ReturnType<typeof bandRenderer>
let latest:Request|undefined
let detail:Worker|undefined,available=false
let lower:ViewFrame|undefined,upper:ViewFrame|undefined
let specimen:{source:Source;volume:Volume}
function send(request:Request,frame:ViewFrame){
  self.postMessage({...frame,request},{transfer:[frame.pixels.buffer,frame.ids.buffer]})
}
function combine(request:Request){
  if(!lower||!upper)return
  const pixels=new Uint8ClampedArray(request.w*request.h*4),ids=new Uint8Array(request.w*request.h)
  pixels.set(upper.pixels)
  pixels.set(lower.pixels,upper.pixels.length)
  ids.set(upper.ids)
  ids.set(lower.ids,upper.ids.length)
  send(request,{pixels,ids,scale:upper.scale})
  lower=upper=undefined
}
let single=false
function fallback(){
  available=false
  single=true
  detail?.terminate()
  detail=undefined
  if(latest?.fine)paint(latest)
}
function assist(){
  if(detail||single||navigator.hardwareConcurrency<4||typeof Worker==='undefined')return
  try{
    detail=new Worker(new URL('./atlasDetail.ts',import.meta.url),{type:'module'})
    detail.onerror=fallback
    detail.onmessage=({data})=>{
      if(data==='ready'){available=true;return}
      if(data.serial===latest?.serial&&latest?.fine){
        lower=data
        combine(latest)
      }
    }
    // Clone the decoded grid once. No second network request or shared
    // memory headers are needed on a static Pages host.
    detail.postMessage(specimen)
  }catch{single=true;detail?.terminate();detail=undefined}
}
function paint(request:Request){
  lower=upper=undefined
  bands.cancel()
  if(available)detail!.postMessage(null)
  if(!request.fine){send(request,render!(request));return}
  const {w,h}=request
  if(w*h>485000){
    assist()
    if(available){
      const start=Math.ceil(h/2)
      detail!.postMessage({request,start})
      bands.draw(request,0,start,frame=>{upper=frame;combine(request)})
      return
    }
  }
  bands.draw(request,0,h,frame=>send(request,frame))
}
self.onmessage=async({data}:MessageEvent<Init|Request>)=>{
  if('source' in data){
    specimen={source:data.source,volume:await load(data)}
    render=tissueRenderer(specimen.source,specimen.volume)
    bands=bandRenderer(render)
    if(latest)paint(latest)
    else render.prepare()
  }else{
    latest=data
    if(render)paint(latest)
  }
}
