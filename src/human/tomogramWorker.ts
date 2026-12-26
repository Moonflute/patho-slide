import {restoreGrid} from './predict'
import {grids,type Study} from './grid'
import {gridSize,reading,type RenderRequest} from './tomogram'
import {cast,prepare} from './volumeRays'

let field:ReturnType<typeof prepare>|undefined
let pending:RenderRequest|undefined
let frame:Uint32Array<ArrayBuffer>|undefined
let hits:Uint32Array<ArrayBuffer>|undefined
let y=0
const channel=new MessageChannel()
channel.port1.onmessage=()=>{
  if(!pending||!field||!frame)return
  const {h,w}=pending
  // A newer camera can interrupt an expensive still render between bands.
  const stop=pending.fast?h:Math.min(h,y+Math.max(4,Math.floor(5500/w)))
  cast(field,pending,frame,y,stop,hits)
  if(stop!==h){y=stop;channel.port2.postMessage(0);return}
  self.postMessage({frame,hits,request:pending},{transfer:hits?[frame.buffer,hits.buffer]:[frame.buffer]})
  frame=undefined;hits=undefined;pending=undefined
}
async function fetchStudy(study:Study,project:boolean,url:string){
  const res=await fetch(url)
  if(!res.ok||!res.body)throw Error('Volume unavailable')
  const [width,height]=grids[study].dims
  const count=gridSize(grids[study])*(study==='chest'?4:1)
  const data=new Uint8Array(count)
  const stream=res.body.pipeThrough(new DecompressionStream('deflate')).getReader()
  let offset=0,progress=0
  for(;;){
    const {done,value}=await stream.read()
    if(done)break
    data.set(value,offset)
    if(study!=='chest')restoreGrid(data,width,height,offset,offset+value.length)
    offset+=value.length
    if(offset/count>=progress+.055){
      progress=offset/count
      self.postMessage({progress})
    }
  }
  if(offset!==count)throw Error('Incomplete volume')
  if(project)field=prepare(reading(study,data.buffer))
  self.postMessage({buffer:data.buffer},{transfer:[data.buffer]})
}
self.onmessage=({data}:MessageEvent<{study:Study;project:boolean;url:string}|RenderRequest>)=>{
  if('study' in data){
    fetchStudy(data.study,data.project,data.url).catch(()=>self.postMessage({error:true}))
    return
  }
  if(!field)return
  if(!pending)channel.port2.postMessage(0)
  y=0;pending=data
  hits=data.fast||data.mode===2&&!field.mask?undefined:new Uint32Array(data.w*data.h)
  if(frame?.length!==data.w*data.h)frame=new Uint32Array(data.w*data.h)
}
