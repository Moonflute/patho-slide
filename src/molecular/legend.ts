import {clamp,project,type Window3D} from './camera'
import {intersects,type Rect} from './annotations'
import type {Diagram} from './scene'

type Context=CanvasRenderingContext2D
export function annotate(ctx:Context,cam:Window3D,scene:Diagram,selected:number,visible:boolean){
  const {w,h}=cam
  const font=w<420?11:12
  for(const arrow of scene.arrows){
    const [x,y]=project(cam,arrow.from),[tx,ty]=project(cam,arrow.to)
    const dx=tx-x,dy=ty-y,n=Math.hypot(dx,dy)
    if(n<16)continue
    const ex=x+dx*arrow.fraction,ey=y+dy*arrow.fraction
    ctx.strokeStyle='#f3d596';ctx.lineWidth=1.5;ctx.lineCap='round'
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(ex,ey);ctx.stroke()
    ctx.beginPath();ctx.moveTo(ex,ey)
    ctx.lineTo(ex-(8*dx+3.6*dy)/n,ey-(8*dy-3.6*dx)/n)
    ctx.lineTo(ex-(8*dx-3.6*dy)/n,ey-(8*dy+3.6*dx)/n)
    ctx.fillStyle='#f3d596';ctx.fill()
  }
  ctx.font='615 '+font+'px "Patho Slide UI", Arial, sans-serif'
  ctx.textAlign='center';ctx.textBaseline='middle'
  const occupied:Rect[]=[
    {cx:74,cy:17,rx:74,ry:17},
    {cx:59,cy:h-17,rx:59,ry:17},
    {cx:w-74,cy:h-21,rx:74,ry:21},
  ]
  const points=scene.labels.map(({at,r})=>{
    const [cx,cy]=project(cam,at)
    const d=Math.min(62,r*cam.scale*.79)
    return {cx,cy,rx:d,ry:d}
  })
  const labels=scene.labels.map(({title,dy,dx,bright},i)=>{
    const {cx:x,cy:y,rx:base}=points[i]
    if(!visible&&selected!==i||x<-base||x>w+base||y<-base||y>h+base)return
    const rx=ctx.measureText(title).width/2+6,ry=font*.5+5
    let best=Infinity,out:Rect|undefined
    const direct=Math.atan2(dy,dx)
    for(const step of [0,-1,1,-2,2,3,-3,4]){
      const angle=direct+step*.7854,u=Math.cos(angle),v=Math.sin(angle)
      for(const len of [9,26,43]){
        const a=x+u*(base+len+rx),b=y+v*(base+len+ry)
        const cx=clamp(a,rx+5,w-rx-5),cy=clamp(b,ry+5,h-ry-5)
        const rect={cx,cy,rx,ry}
        let cost=Math.abs(step)*12+len*.72+Math.hypot(a-cx,b-cy)*1.7
        for(const r of occupied)if(intersects(r,rect))cost+=1200
        for(const r of points)if(intersects(r,rect))cost+=52
        if(cost<best){best=cost;out=rect}
      }
    }
    if(!out||best>1000&&selected!==i)return
    occupied.push(out)
    const {cx,cy}=out
    const d=Math.hypot(cx-x,cy-y)
    const inset=Math.min(.7,base*.73/Math.max(d,1))
    const ox=x+(cx-x)*inset,oy=y+(cy-y)*inset
    ctx.lineWidth=1.2
    ctx.beginPath();ctx.moveTo(ox,oy);ctx.lineTo(cx,cy)
    ctx.strokeStyle='#142333df';ctx.lineWidth=2.7;ctx.stroke()
    ctx.strokeStyle=selected===i?'#ffdf96':'#c8d9e7';ctx.lineWidth=1;ctx.stroke()
    ctx.beginPath();ctx.arc(ox,oy,1.9,0,2*Math.PI)
    ctx.fillStyle='#e8f4ff';ctx.fill()
    return {...out,i,title,bright}
  })
  for(const item of labels)if(item){
    const {cx,cy,rx,ry,i,title,bright}=item
    const active=i===selected
    ctx.fillStyle=active?'#ffdf96':'#111a24eb'
    ctx.fillRect(cx-rx,cy-ry,rx*2,ry*2)
    ctx.fillStyle=active?'#162032':bright?'#ffdf96':'#ecf3fb'
    ctx.fillText(title,cx,cy+.7)
  }
  return labels
}
