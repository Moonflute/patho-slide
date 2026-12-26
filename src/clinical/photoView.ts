// The journal panels are independent fields. Coordinates are fractions of
// each photograph. A linked zoom is a multiple of the fit, never a µm scale.
export type Point={x:number;y:number}
export type View=Point&{zoom:number;turn:number}
export type Size={w:number;h:number}
export const start:View={x:.5,y:.5,zoom:1,turn:0}
const clamp=(v:number,a:number,b:number)=>Math.min(b,Math.max(a,v))
function turn(n:number,x:number,y:number):Point{
  switch(n&3){
    case 1:return {x:-y,y:x}
    case 2:return {x:-x,y:-y}
    case 3:return {x:y,y:-x}
    default:return {x,y}
  }
}
export function frame(view:View,size:Size,w:number,h:number){
  const spin=view.turn&1
  const scale=view.zoom*Math.min(size.w/(spin?h:w),size.h/(spin?w:h))
  const width=w*scale,height=h*scale
  const {x,y}=turn(view.turn,-view.x*width,-view.y*height)
  return {width,height,x:x+size.w/2,y:y+size.h/2,scale}
}
export function screenPoint(view:View,size:Size,w:number,h:number,point:Point){
  const {width,height}=frame(view,size,w,h)
  const {x,y}=turn(view.turn,(point.x-view.x)*width,(point.y-view.y)*height)
  return {x:x+size.w/2,y:y+size.h/2}
}
export function locate(view:View,size:Size,w:number,h:number,point:Point){
  const {width,height}=frame(view,size,w,h)
  const {x,y}=turn(-view.turn,point.x-size.w/2,point.y-size.h/2)
  return {x:view.x+x/width,y:view.y+y/height}
}
export function fit(view:View,size:Size,w:number,h:number):View{
  const zoom=clamp(view.zoom,1,10)
  if(zoom===1)return {...start,turn:view.turn&3}
  const {width,height}=frame({...view,zoom},size,w,h)
  const x=Math.min(.5,(view.turn&1?size.h:size.w)/(2*width))
  const y=Math.min(.5,(view.turn&1?size.w:size.h)/(2*height))
  return {x:clamp(view.x,x,1-x),y:clamp(view.y,y,1-y),zoom,turn:view.turn&3}
}
export function nextView(view:View,size:Size,w:number,h:number,from:Point,to:Point,ratio=1):View{
  const a=locate(view,size,w,h,from)
  const enlarged={...view,zoom:clamp(view.zoom*ratio,1,10)}
  const b=locate(enlarged,size,w,h,to)
  return fit({...enlarged,x:view.x+a.x-b.x,y:view.y+a.y-b.y},size,w,h)
}
export const midpoint=(points:Map<number,Point>)=>{
  const [a,b]=points.values()
  return b?{x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))}:{...a,d:1}
}
