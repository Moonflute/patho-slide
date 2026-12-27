import {choices,isStudy} from './foundations.ts'
import {plate} from './plates.ts'
import {optics} from './microscopy.ts'

export function drawField(ctx:CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D,id:string,index:number){
  if(!isStudy(id)||!choices(id)[index])throw Error('Invalid teaching plate')
  ctx.scale(2.2,2.2)
  plate(ctx,id,index,31)
  optics(ctx,id)
}

export function teachingField(id:string,index:number){
  const image=document.createElement('canvas')
  image.width=1320;image.height=990
  const ctx=image.getContext('2d',{willReadFrequently:true})!
  drawField(ctx,id,index)
  return image
}
