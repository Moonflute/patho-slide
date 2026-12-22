import type {Request} from './atlasWorker'
import type {Source,Volume} from './volumeData'
import {tissueRenderer} from './tissueVolume'
import {bandRenderer} from './volumeBands'

type Input={source:Source;volume:Volume}|{request:Request;start:number}|null
let bands:ReturnType<typeof bandRenderer>
self.onmessage=({data}:MessageEvent<Input>)=>{
  if(!data){bands.cancel();return}
  if('source' in data){
    bands=bandRenderer(tissueRenderer(data.source,data.volume))
    self.postMessage('ready')
    return
  }
  const {request,start}=data
  bands.draw(request,start,request.h,frame=>{
    self.postMessage({...frame,serial:request.serial},{transfer:[frame.pixels.buffer,frame.ids.buffer]})
  })
}
