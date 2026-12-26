import {axes,bounded,dims,scale,uv,type Axis,type Vec} from './grid.ts'
import type {Specimen} from './directory.ts'
export type Flat={zoom:number;x:number;y:number}
export type Size={w:number;h:number}
export type Point={x:number;y:number}
export const fit:Flat={zoom:1,x:0,y:0}
export function flat(id:Specimen,axis:Axis,rect:Size,lens:Flat){
  const [u,v]=uv[axis],n=dims(id),pitch=scale(id)
  const a=pitch[u]*n[u],b=pitch[v]*n[v]
  const factor=Math.min(rect.w/a,rect.h/b)*lens.zoom
  const w=a*factor,h=b*factor
  const x=(.5+lens.x)*rect.w-w/2,y=(.5+lens.y)*rect.h-h/2
  const screen=(p:Vec):Point=>({x:x+(p[u]+.5)*w/n[u],y:y+(p[v]+.5)*h/n[v]})
  function grid(m:Point,at:number){
    const localX=(m.x-x)/w,localY=(m.y-y)/h
    if(!(localX>=0&&localX<1&&localY>=0&&localY<1))return
    return bounded(id,axes.map(i=>i===axis?at:Math.floor(n[i]*(i===u?localX:localY))) as Vec)
  }
  return {factor,w,h,x,y,screen,grid}
}
export function scaleBar(pixelsPerMicron:number,width:number){
  const upper=Math.min(135,width*.25)
  const length=[200,100,50,25,20,10,5,2,1].find(v=>v*pixelsPerMicron<=upper)??1
  return {length,width:length*pixelsPerMicron}
}
