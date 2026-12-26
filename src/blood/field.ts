export type Point={x:number;y:number}
export type Pose=Point&{zoom:number;degrees:number}
export const home:Pose={x:180,y:181.5,zoom:0,degrees:0}
export const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x))
export function rotate(x:number,y:number,degrees:number){
  const angle=degrees*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
  return {x:c*x-s*y,y:s*x+c*y}
}
export function screen(p:Pose,x:number,y:number){return rotate((x-p.x)*p.zoom,(y-p.y)*p.zoom,p.degrees)}
export function move(p:Pose,from:Point,to:Point,zoom=p.zoom,degrees=p.degrees):Pose{
  const a=rotate(from.x,from.y,-p.degrees),b=rotate(to.x,to.y,-degrees)
  zoom=clamp(zoom,.25,24)
  return {
    x:clamp(p.x+a.x/p.zoom-b.x/zoom,0,360),y:clamp(p.y+a.y/p.zoom-b.y/zoom,0,363),
    zoom,degrees:Math.round((degrees+360)%360*100)/100
  }
}
export function fit(w:number,h:number,degrees:number){
  const a=rotate(1,0,degrees),s=Math.abs(a.y),c=Math.abs(a.x)
  return Math.max(.05,Math.min(w/(360*c+363*s),h/(363*c+360*s)))
}
