import {clamp} from './camera.ts'

export type Rect={cx:number;cy:number;rx:number;ry:number}
type Marker={x:number;y:number;r:number;label:string}
export type Callout=Rect&{start?:Marker;text:string}
export function intersects(a:Rect,b:Rect){
  return Math.abs(a.cx-b.cx)<a.rx+b.rx+1&&Math.abs(a.cy-b.cy)<a.ry+b.ry+1
}
// Keep the reading and both leaders out of the way of each other and the
// fixed overlay controls. The metric takes precedence on small panels.
export function labels(w:number,h:number,points:Marker[],metric:string|null,names:boolean,width:(s:string)=>number){
  const blocks:Rect[]=[
    {cx:62,cy:17,rx:62,ry:17},
    {cx:59,cy:h-20,rx:59,ry:20},
    {cx:w-74,cy:h-22,rx:74,ry:22},
    ...points.map(p=>({cx:p.x,cy:p.y,rx:p.r+3,ry:p.r+3})),
  ]
  const result:Callout[]=[]
  function place(x:number,y:number,text:string,dx:number,dy:number,size:number,start?:Marker){
    const rx=width(text)/2+7,ry=11
    const dist=Math.hypot(dx,dy)||1
    const ux=dx/dist,uy=dy/dist
    let score=Infinity,best:Callout|undefined
    for(const t of [0,Math.PI/6,-Math.PI/6,Math.PI/3,-Math.PI/3,Math.PI/2,-Math.PI/2,.82*Math.PI,-.82*Math.PI,Math.PI]){
      const u=ux*Math.cos(t)-uy*Math.sin(t),v=uy*Math.cos(t)+ux*Math.sin(t)
      for(const k of [0,18,39]){
        const a=x+u*(size+rx+k),b=y+v*(size+ry+k)
        const cx=clamp(a,rx+4,w-rx-4),cy=clamp(b,ry+5,h-ry-5)
        const ox=Math.max(0,Math.abs(x-cx)-rx),oy=Math.max(0,Math.abs(y-cy)-ry)
        let cost=k*.11+Math.abs(t)*2+.15*Math.hypot(a-cx,b-cy)
        if(Math.hypot(ox,oy)<(start?start.r+6:8))cost+=110
        const r={cx,cy,rx,ry,text,start}
        for(const obstacle of blocks)if(intersects(r,obstacle))cost+=400
        for(const old of result)if(intersects(old,r))cost+=2000
        if(cost<score){score=cost;best=r}
      }
    }
    if(best&&(score<1800||!start))result.push(best)
  }
  const [a,b]=points
  if(!a)return result
  const vx=b?b.x-a.x:1,vy=b?b.y-a.y:.2
  if(b&&metric){
    const x=(a.x+b.x)*.5,y=(a.y+b.y)*.5
    if(x>=0&&x<=w&&y>=0&&y<=h){
      const side=vx<0?-1:1
      place(x,y,metric,vy*side||0,-vx*side||-1,16)
    }
  }
  if(names)for(const p of points){
    if(p.x<0||p.x>w||p.y<0||p.y>h)continue
    const sign=p===a?-1:1
    place(p.x,p.y,p.label,vx*sign||sign,vy*sign||sign,p.r+14,p)
  }
  return result
}
