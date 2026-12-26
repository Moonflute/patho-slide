import {at,project,type Size,type SlidePose} from './optics.ts'
import {drawMarks,type Mark} from './marks.ts'

export type InkFrame={view:SlidePose;size:Size;list:Mark[];selected:string;ratio:number}
export function inkPosition(from:SlidePose,size:Size,to:SlidePose,viewport:Size){
  const k=from.k/to.k,angle=to.angle-from.angle
  if(k<.73||k>1.42||Math.abs(angle)>24&&Math.abs(angle)<336)return
  // Reuse only if the padded annotation bitmap covers all four corners.
  for(const x of [0,viewport.w])for(const y of [0,viewport.h]){
    const p=project(from,size,at(to,viewport,{x,y}))
    if(p.x<1||p.y<1||p.x>size.w-1||p.y>size.h-1)return
  }
  return {...project(to,viewport,from),k,angle}
}
const place=(x:number,y:number,k=1,a=0)=>'translate('+x+'px,'+y+'px) rotate('+a+'deg) scale('+k+') translate(-50%,-50%)'

export function updateInk(el:HTMLCanvasElement,cache:{current?:InkFrame},view:SlidePose,box:Size,
  list:Mark[],selected:string,draft?:Mark){
  if(!list.length&&!draft){
    cache.current=undefined
    if(el.width||el.height){el.width=0;el.height=0;el.style.width=el.style.height='0px'}
    return
  }
  const r=Math.min(devicePixelRatio,2)
  const last=cache.current
  const pad=!draft&&list.length>=96?Math.min(238,Math.ceil(box.w*.25),Math.ceil(box.h*.35)):0
  function paint(){
    const size={w:box.w+pad*2,h:box.h+pad*2}
    const w=Math.round(size.w*r),h=Math.round(size.h*r)
    if(el.width!==w)el.width=w
    if(el.height!==h)el.height=h
    el.style.width=size.w+'px'
    el.style.height=size.h+'px'
    el.style.transform=place(box.w/2,box.h/2)
    const ctx=el.getContext('2d')!
    ctx.setTransform(r,0,0,r,0,0)
    ctx.clearRect(0,0,size.w,size.h)
    drawMarks(ctx,view,size,list,selected,draft)
    el.dataset.quality='fine'
    cache.current=pad?{size,list,selected,view,ratio:r}:undefined
  }
  if(pad&&last&&last.ratio===r&&last.list===list&&last.selected===selected){
    const p=inkPosition(last.view,last.size,view,box)
    if(p){
      el.style.transform=place(p.x,p.y,p.k,p.angle)
      el.dataset.quality='motion'
      // Keep the hit test and PNG export in native micrometres throughout.
      const t=window.setTimeout(paint,110)
      return ()=>clearTimeout(t)
    }
  }
  paint()
}
