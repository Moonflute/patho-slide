import {labels} from './annotations.ts'
import {project,type Window3D} from './camera.ts'
import {identify,measure,type SiteScene} from './model.ts'

type Ctx=CanvasRenderingContext2D
export function bar(ctx:Ctx,w:number,h:number,scale:number){
  const angstroms=lengthStep(scale,w)
  const y=h-19,l=angstroms*scale
  ctx.save()
  ctx.fillStyle='#131a22cf'
  ctx.fillRect(8,y-24,Math.floor(l)+16,32)
  ctx.fillStyle='#e0eaf4';ctx.font='600 11px "Patho Slide UI", Arial, sans-serif'
  ctx.textAlign='center'
  ctx.fillText(angstroms+' Å',16+l*.5,y-10)
  ctx.fillRect(16,y,l,1.5)
  for(const x of [16,16+l])ctx.fillRect(x-.75,y-3,1.5,7)
  ctx.restore()
}
export function lengthStep(scale:number,width:number){
  const n=Math.min(92,width*.26)/scale
  const f=10**Math.floor(Math.log10(n))
  return Number((f*(n>=f*5?5:n>=f*2?2:1)).toPrecision(2))
}

export function tag(ctx:Ctx,text:string,cx:number,cy:number,tone:string,size=12){
  ctx.font='600 '+size+'px "Patho Slide UI", Arial, sans-serif'
  const w=ctx.measureText(text).width
  ctx.fillStyle='#0d1721e8'
  ctx.fillRect(cx-w/2-5,cy-10,w+10,20)
  ctx.fillStyle=tone
  ctx.textAlign='center'
  ctx.textBaseline='middle'
  ctx.fillText(text,cx,cy+.6)
}
function stroke(ctx:Ctx,color:string,width:number){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
}
export function markPair(ctx:Ctx,cam:Window3D,scene:SiteScene,ids:number[],name:boolean,custom:boolean){
  const {w,h}=cam
  const pts=ids.map(id=>{
    const ball=scene.balls.find(s=>s.id===id)
    if(!ball)return
    const [x,y]=project(cam,ball.xyz)
    const label=identify(scene.model,id)
    return {x,y,label,r:Math.max(7,Math.min(24,ball.r*cam.scale+3))}
  })
  const [a,b]=pts
  const accent=custom?'#a1f6eb':'#ffde84'
  if(!a)return
  if(b){
    ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y)
    stroke(ctx,'#091420de',3.3)
    ctx.setLineDash([4,3]);stroke(ctx,accent,1.8);ctx.setLineDash([])
  }
  for(const p of pts)if(p){
    ctx.beginPath()
    ctx.arc(p.x,p.y,p.r,0,Math.PI*2)
    stroke(ctx,'#0d1722cf',3.5);stroke(ctx,accent,1.55)
    ctx.beginPath();ctx.arc(p.x,p.y,2.6,0,Math.PI*2)
    ctx.fillStyle=accent;ctx.fill();stroke(ctx,'#141b23',1)
  }
  ctx.font='600 12px "Patho Slide UI", Arial, sans-serif'
  const captions=labels(w,h,pts.filter(p=>!!p),
    b?measure(scene.model,[ids[0],ids[1]]).toFixed(2)+' Å':null,name,s=>ctx.measureText(s).width)
  for(const {cx,cy,start} of captions)if(start){
    const dx=cx-start.x,dy=cy-start.y,t=start.r/(Math.hypot(dx,dy)||1)
    ctx.beginPath()
    ctx.moveTo(start.x+dx*t,start.y+dy*t);ctx.lineTo(cx,cy)
    stroke(ctx,'#132230c9',2.6);stroke(ctx,'#e7f1f8',1.1)
  }
  for(const {cx,cy,start,text} of captions)
    tag(ctx,text,cx,cy,start?'#eef4fb':accent,start?12:13)
}
