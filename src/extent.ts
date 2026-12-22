import {section,type Cut} from './anatomy.ts'
import {fieldWidth,type Drawing,type Layer} from './slide.ts'

// Reflect around the edges of one real model section. Repeats are for
// orientation at low magnification only, never additional sampled cells.
export function reflect(x:number,lo:number,hi:number){
  const span=hi-lo
  if(span<1e-8)return lo
  const t=(x-lo)%(2*span)
  return lo+span-Math.abs(Math.abs(t)-span)
}
export function fold(cut:Cut,u:number,v:number){
  const p=section(cut)
  return {u:reflect(u,-p.halfWidth,p.halfWidth),v:reflect(v,p.min,p.max)}
}
export function whole(view:Drawing){
  const p=section(view),d=fieldWidth(view.zoom)/view.w
  const width=2*p.halfWidth,height=p.max-p.min
  const resolution=Math.max(d,Math.sqrt(width*height/1_250_000))
  const w=Math.ceil(width/resolution),h=Math.max(1,Math.ceil(height/resolution))
  return {...view,wide:false,w,h,zoom:820/(2*p.halfWidth),v:(p.max+p.min)/2,u:0}
}
export function extend(layer:Layer,view:Drawing):Layer{
  const {w,h}=view,{w:cols,h:rows}=layer.view,p=section(view)
  const d=fieldWidth(view.zoom)/w
  const data=new Uint8ClampedArray(w*h*4),depths=new Float32Array(w*h)
  const kinds=new Uint8Array(w*h),cells=new Uint16Array(w*h)
  const pixels=new Uint32Array(data.buffer)
  const src=new Uint32Array((view.stain==='PAS'?layer.pas:layer.data).buffer)
  const xs=Int32Array.from({length:w},(_,i)=>{
    const u=reflect(view.u+(i-w/2)*d,-p.halfWidth,p.halfWidth)
    return Math.min(cols-1,Math.max(0,Math.round(cols*(u/(2*p.halfWidth)+.5))))
  })
  for(let j=0;j<h;j++){
    const v=reflect(view.v+(j-h/2)*d,p.min,p.max)
    const y=Math.min(rows-1,Math.max(0,Math.round((v-layer.view.v)/(2*p.halfWidth)*cols+rows/2)))
    for(let i=0;i<w;i++){
      const k=j*w+i,from=y*cols+xs[i]
      pixels[k]=src[from];depths[k]=layer.depths[from]
      kinds[k]=layer.kinds[from];cells[k]=layer.cells[from]
    }
  }
  return {view,names:layer.names,data,pas:data,depths,kinds,cells}
}
