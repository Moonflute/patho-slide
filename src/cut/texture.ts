import type {Frame,Overview} from '../worker'
import {sameSection,type Drawing} from '../slide'
import type {View} from '../anatomy'
import {outline,project,span,type Displayed,type Size,type UV} from './geometry'

export type Surface=Displayed&{open:boolean;stain:string}
type Layer={canvas:HTMLCanvasElement;view:Drawing}
const cache=new WeakMap<ImageData,HTMLCanvasElement>()

function raster(data:ImageData){
  const ready=cache.get(data)
  if(ready)return ready
  const canvas=document.createElement('canvas')
  canvas.width=data.width;canvas.height=data.height
  canvas.getContext('2d')!.putImageData(data,0,0)
  cache.set(data,canvas)
  return canvas
}
function paint(ctx:CanvasRenderingContext2D,source:Layer){
  const {canvas,view}=source
  const width=span(view.zoom),height=width*view.h/view.w
  ctx.drawImage(canvas,view.u-width/2,view.v-height/2,width,height)
}

// Project the optical sample onto the cut in the voxel view. The whole
// section fills the periphery and the visible microscope field supplies the
// high frequencies. Thin and unstained areas keep the underlying relief.
export function texture(frame:Frame|null,map:Overview|null){
  if(!frame&&!map)return
  const view=(frame??map)!.view
  const poly=outline(view)
  const left=Math.min(...poly.map(p=>p.u)),right=Math.max(...poly.map(p=>p.u))
  const top=Math.min(...poly.map(p=>p.v)),bottom=Math.max(...poly.map(p=>p.v))
  const factor=(frame?.fine?640:Math.min(800,Math.max(246,view.w)))/Math.max(right-left,bottom-top)
  const canvas=document.createElement('canvas')
  const w=canvas.width=Math.ceil((right-left)*factor),h=canvas.height=Math.ceil((bottom-top)*factor)
  const ctx=canvas.getContext('2d',{willReadFrequently:true})!
  ctx.setTransform(factor,0,0,factor,-left*factor,-top*factor)
  if(map&&sameSection(view,map.view))paint(ctx,{view:map.view,canvas:raster(map.overview)})
  if(frame)paint(ctx,{view,canvas:raster(frame.image)})
  const pixels=ctx.getImageData(0,0,w,h)
  const a=pixels.data
  for(let i=0;i<a.length;i+=4){
    const density=249-Math.min(a[i],a[i+1],a[i+2])
    // A stained crypt wall or septum covers the dissection below it.
    // Preserve actual air spaces, even beside highly stained nuclei.
    const strength=Math.min(1,Math.max(0,density/(view.specimen?38:55)))
    a[i+3]=a[i+3]*strength*(view.specimen?.96:.9)
  }
  ctx.putImageData(pixels,0,0)
  return {canvas,view,left,top,width:w/factor,height:h/factor}
}

export function matches(a:Surface,b:{angle:number;azimuth?:number;position:number;stain:string}){
  return a.angle===b.angle&&a.position===b.position&&a.azimuth===b.azimuth&&a.stain===b.stain
}
export function drawSurface(el:HTMLCanvasElement,frame:Surface|undefined,layer:ReturnType<typeof texture>,
  view:View,size:Size,scope:Size,mark:boolean){
  const {w,h}=size
  if(!w||!h)return
  const ratio=Math.min(devicePixelRatio||1,1.75,Math.sqrt(900000/(w*h)))
  const width=Math.round(w*ratio),height=Math.round(h*ratio)
  if(el.width!==width)el.width=width
  if(el.height!==height)el.height=height
  const ctx=el.getContext('2d')!
  ctx.setTransform(1,0,0,1,0,0)
  ctx.clearRect(0,0,width,height)
  el.dataset.state='off'
  if(!frame?.open)return
  const {matrix,screen,facing}=project(frame,size)
  if(Math.abs(facing)<.045){el.dataset.state='edge';return}
  ctx.save()
  ctx.scale(width/w,height/h)
  function trace(points:UV[]){
    ctx.beginPath()
    for(const [i,p] of points.entries()){
      const {x,y}=screen(p)
      if(i)ctx.lineTo(x,y)
      else ctx.moveTo(x,y)
    }
    ctx.closePath()
  }
  trace(outline(frame))
  ctx.clip()
  if(layer&&matches(frame,layer.view)){
    ctx.save()
    ctx.transform(...matrix)
    ctx.globalAlpha=.86+.14*Math.abs(facing)
    ctx.drawImage(layer.canvas,layer.left,layer.top,layer.width,layer.height)
    ctx.restore()
    el.dataset.state='linked'
  }else el.dataset.state='loading'
  if(mark&&scope.w){
    const hw=span(view.zoom)/2,hh=hw*scope.h/scope.w
    const {u,v}=view
    trace([{u:u-hw,v:v-hh},{u:u+hw,v:v-hh},{u:u+hw,v:v+hh},{u:u-hw,v:v+hh}])
    const {x,y}=screen(view)
    ctx.moveTo(x-9,y);ctx.lineTo(x-3,y);ctx.moveTo(x+3,y);ctx.lineTo(x+9,y)
    ctx.moveTo(x,y-9);ctx.lineTo(x,y-3);ctx.moveTo(x,y+3);ctx.lineTo(x,y+9)
    ctx.lineWidth=3;ctx.strokeStyle='#18202cc9';ctx.stroke()
    ctx.lineWidth=1.5;ctx.strokeStyle='#ffeb83';ctx.stroke()
  }
  ctx.restore()
}
