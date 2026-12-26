import {clamp,rotate,type Point} from '../blood/field.ts'
import type {Field} from './fields.ts'
import type {Selection,Site} from './catalog.ts'
export type {Point}
export type Size={width:number;height:number}
export type Lens=Point&{scale:number;degrees:number}
export type Segment={from:Point;to:Point}
export const origin:Point={x:0,y:0}
export const dims=(f:Field)=>({width:1024*f.cols,height:1024*f.rows})
export const middle=(a:Point,b:Point)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2})
export const depth=(a:Point,b:Point)=>Math.hypot(b.x-a.x,b.y-a.y)
export const length=(f:Field,s:Segment)=>Math.hypot((s.to.x-s.from.x)*f.step[0],(s.to.y-s.from.y)*f.step[1])
export function center({box:[l,t,w,h]}:Site){return {x:l+w/2,y:t+h/2}}
export function fit(f:Field,box:Size,degrees=0){
  const d=dims(f),a=rotate(1,0,degrees),s=Math.abs(a.y),c=Math.abs(a.x)
  const w=d.width*f.step[0],h=d.height*f.step[1]
  return Math.max(.05,Math.min(box.width/(w*c+h*s),box.height/(h*c+w*s)))
}
export function aim(p:Selection,box:Size,degrees=0):Lens{
  const {at:s,view}=p,f=s.field,d=dims(f)
  const full=fit(f,box,degrees)
  const [sx,sy]=f.step
  const area={x:d.width/2,y:d.height/2,scale:full,degrees}
  if(view==='fit')return area
  const {x,y}=center(s)
  if(view==='auto'){
    const cover=Math.max(box.width/(d.width*sx),box.height/(d.height*sy))
    const scale=Math.min(cover,full*1.7)
    const hw=Math.min(d.width/2,box.width/(2*scale*sx)),hh=Math.min(d.height/2,box.height/(2*scale*sy))
    return {x:clamp(x,hw,d.width-hw),y:clamp(y,hh,d.height-hh),scale,degrees}
  }
  const size=Math.max(s.box[2]*sx,s.box[3]*sy)
  return {x,y,scale:Math.max(full,Math.min(5/sx,Math.min(box.width,box.height)/Math.max(18,2.42*size))),degrees}
}
export function project(f:Field,v:Lens,p:Point){
  return rotate((p.x-v.x)*f.step[0]*v.scale,(p.y-v.y)*f.step[1]*v.scale,v.degrees)
}
export function inverse(f:Field,v:Lens,p:Point){
  const t=rotate(p.x,p.y,-v.degrees)
  return {x:v.x+t.x/(v.scale*f.step[0]),y:v.y+t.y/(v.scale*f.step[1])}
}
export function within(f:Field,p:Point){
  const d=dims(f)
  return p.x>=0&&p.x<=d.width&&p.y>=0&&p.y<=d.height
}
export function bound(f:Field,p:Point){
  const d=dims(f)
  return {x:clamp(p.x,0,d.width),y:clamp(p.y,0,d.height)}
}
export function shift(f:Field,v:Lens,from:Point,to:Point,scale=v.scale,degrees=v.degrees):Lens{
  scale=clamp(scale,.3,8/f.step[0])
  degrees=Math.round(((degrees%360)+360)%360*100)/100
  const anchor=inverse(f,v,from),p=rotate(to.x,to.y,-degrees)
  const x=anchor.x-p.x/(scale*f.step[0]),y=anchor.y-p.y/(scale*f.step[1])
  return {...bound(f,{x,y}),scale,degrees}
}
export function niceScale(scale:number,width:number){
  const target=Math.min(116,width*.23)/scale
  const power=10**Math.floor(Math.log10(Math.max(.01,target)))
  const um=power*(target>=power*5?5:target>=power*2?2:1)
  return {um,px:um*scale}
}
export function matrix(f:Field,v:Lens,size:Size){
  const r=rotate(v.scale,0,v.degrees)
  const x=project(f,v,origin)
  return 'matrix('+[r.x*f.step[0],r.y*f.step[0],-r.y*f.step[1],r.x*f.step[1],size.width/2+x.x,size.height/2+x.y].join(',')+')'
}
export function corners(s:Site,scale:number){
  const [x,y,w,h]=s.box
  const pad=3/scale/s.field.step[0]
  const len=Math.min(21/scale/s.field.step[0],Math.min(w,h)*.28+pad)
  let d=''
  for(const a of [-1,1])for(const b of [-1,1]){
    const l=a<0?x-pad:x+w+pad,t=b<0?y-pad:y+h+pad
    d+='M'+(l-a*len)+' '+t+'h'+a*len+'v'+(-b*len)
  }
  return d
}
