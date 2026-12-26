import {deskStore} from './storageKeys.ts'
import {areaLabel,at,distance,isScan,lengthLabel,limits,project,scaleBar,scanNumber,slideName,stainFor,type Position,type SlidePose,type Size} from './optics.ts'
import {pairFor,type ScanKey} from '../wsi.ts'

export const inkTypes=['ruler','box','polygon','pen','point','count'] as const
export type InkType=typeof inkTypes[number]
export type Tool=InkType|'pan'|'zoom'|'select'|'rotate'
export const toolName:Record<Tool,string>={pan:'이동',zoom:'확대',select:'주석 선택',rotate:'회전',ruler:'길이',box:'사각 면적',polygon:'다각 면적',pen:'펜',point:'메모',count:'계수'}
export const colors=['#edbf00','#0070e2','#d9281e','#009253','#813dcc','#20242b']
export type Mark={id:string;key:ScanKey;type:InkType;stroke:string;path:Position[];label:string;k:number;angle:number}
export type History={past:Mark[][];list:Mark[];future:Mark[][]}
export const empty=(list:Mark[]=[]):History=>({past:[],list,future:[]})
export const undo=(h:History)=>h.past.length?{past:h.past.slice(0,-1),list:h.past.at(-1)!,future:[h.list,...h.future]}:h
export const redo=(h:History)=>h.future.length?{past:[...h.past,h.list],list:h.future[0],future:h.future.slice(1)}:h
export const change=(h:History,list:Mark[]):History=>({past:[...h.past.slice(-49),h.list],list,future:[]})
export const inScan=(key:ScanKey,p:Position)=>{
  const {w,h}=limits(key)
  return Number.isFinite(p.x)&&Number.isFinite(p.y)&&p.x>=0&&p.y>=0&&p.x<=w&&p.y<=h
}
export const inside=(key:ScanKey,p:Position)=>{
  const {w,h}=limits(key)
  return {x:Math.max(0,Math.min(w,p.x)),y:Math.max(0,Math.min(h,p.y))}
}
export const measureArea=(path:Position[])=>Math.abs(path.reduce((area,p,i)=>{
  const q=path[(i+1)%path.length]
  return area+p.x*q.y-p.y*q.x
},0)/2)
export const measureLength=(path:Position[])=>path.slice(1).reduce((sum,p,i)=>sum+distance(p,path[i]),0)
export const enclosed=(mark:Mark)=>mark.type==='box'||mark.type==='polygon'
export function validPolygon(path:Position[]){
  if(path.length<3||measureArea(path)<.01)return false
  function cross(a:Position,b:Position,c:Position){return (b.x-a.x)*(c.y-a.y)-(c.x-a.x)*(b.y-a.y)}
  const n=path.length
  for(let i=0;i<n;i++){
    const a=path[i],b=path[(i+1)%n]
    if(distance(a,b)<.01)return false
    for(let j=i+2;j<n;j++){
      if(i===0&&j===n-1)continue
      const c=path[j],d=path[(j+1)%n]
      if(cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0
        &&Math.max(a.x,b.x)>=Math.min(c.x,d.x)&&Math.max(c.x,d.x)>=Math.min(a.x,b.x)
        &&Math.max(a.y,b.y)>=Math.min(c.y,d.y)&&Math.max(c.y,d.y)>=Math.min(a.y,b.y))return false
    }
  }
  return true
}
export function measurement(mark:Mark){
  if(enclosed(mark)&&mark.path.length>2)return areaLabel(measureArea(mark.path))
  if(mark.type==='ruler'||mark.type==='pen')return lengthLabel(measureLength(mark.path))
  return ''
}
export function center({path}:Mark){
  return path.reduce((v,p)=>({x:v.x+p.x/path.length,y:v.y+p.y/path.length}),{x:0,y:0})
}
export function boxPath(v:SlidePose,size:Size,a:Position,b:Position){
  const first=project(v,size,a),last=project(v,size,b)
  return [a,at(v,size,{x:first.x,y:last.y}),b,at(v,size,{x:last.x,y:first.y})]
}
export function selectMark(p:Position,list:Mark[],tol:number){
  const edge=(a:Position,b:Position)=>{
    const x=b.x-a.x,y=b.y-a.y
    const t=Math.min(1,Math.max(0,((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1)))
    return distance(p,{x:a.x+x*t,y:a.y+y*t})<=tol
  }
  for(let n=list.length-1;n>=0;n--){
    const m=list[n],q=m.path
    let inside=false
    for(let i=0;i<q.length;i++){
      const a=q[i],b=q[(i+1)%q.length]
      if(i===q.length-1&&!enclosed(m)){
        if(distance(p,a)<=tol)return m
        break
      }
      if(edge(a,b))return m
      if((a.y>p.y)!==(b.y>p.y)&&p.x<(b.x-a.x)*(p.y-a.y)/(b.y-a.y)+a.x)inside=!inside
    }
    if(enclosed(m)&&inside)return m
  }
}
export {deskStore} from './storageKeys.ts'
export function read<T>(key:string,initial:T,guard:(x:unknown)=>x is T):T{
  try{
    const parsed=JSON.parse(localStorage.getItem(deskStore+key)??'null')
    if(guard(parsed))return parsed
  }catch{/* Storage is optional. */}
  return initial
}
export function save(key:string,content:unknown){
  try{localStorage.setItem(deskStore+key,JSON.stringify(content));return true}catch{return false}
}
export type SavedView=SlidePose&{id:string;label:string}
export function validViews(x:unknown):x is SavedView[]{
  return Array.isArray(x)&&x.length<=500&&x.every(s=>
    s&&isScan(s.key)&&typeof s.id==='string'&&s.id.length>0&&s.id.length<=80
    &&typeof s.label==='string'&&s.label.length<=80&&inScan(s.key,s)
    &&Number.isFinite(s.k)&&s.k>=.1&&s.k<10000&&Number.isFinite(s.angle))
    &&new Set(x.map(s=>s.id)).size===x.length
}
export function isMark(m:unknown):m is Mark{
  if(!m||typeof m!=='object')return false
  const a=m as Mark
  return isScan(a.key)&&inkTypes.includes(a.type)&&Array.isArray(a.path)
    &&a.path.length<= (a.type==='pen'?10000:500)
    &&a.path.every(p=>p&&inScan(a.key,p))
    &&(a.type==='box'?a.path.length===4:a.type==='polygon'?a.path.length>=3:
      a.type==='pen'?a.path.length>=2:a.path.length===(a.type==='ruler'?2:1))
    &&(!enclosed(a)||validPolygon(a.path))
    &&colors.includes(a.stroke)&&typeof a.label==='string'&&a.label.length<=140
    &&typeof a.id==='string'&&a.id.length>0&&a.id.length<=80
    &&Number.isFinite(a.k)&&a.k>=.1&&a.k<10000&&Number.isFinite(a.angle)
}
export const isMarks=(x:unknown):x is Mark[]=>Array.isArray(x)&&x.length<=4000&&x.every(isMark)&&new Set(x.map(m=>m.id)).size===x.length
export function toCSV(list:Mark[]){
  const quote=(v:string|number)=>{
    let text=String(v)
    if(typeof v==='string'&&/^[\s]*[-+@=]/.test(text))text="'"+text
    return '"'+text.replaceAll('"','""')+'"'
  }
  return '\ufeff'+[
    ['scan','stain','source','tool','label','center_x_um','center_y_um','length_um','area_um2','vertices_um'],
    ...list.map(m=>[m.key,stainFor(m.key),pairFor(m.key).credit,toolName[m.type],m.label,
      center(m).x.toFixed(3),center(m).y.toFixed(3),
      m.type==='ruler'||m.type==='pen'?measureLength(m.path).toFixed(3):'',
      enclosed(m)?measureArea(m.path).toFixed(3):'',
      m.path.map(p=>p.x.toFixed(3)+' '+p.y.toFixed(3)).join('|')])
  ].map(row=>row.map(quote).join(',')).join('\r\n')
}

export function drawMarks(ctx:CanvasRenderingContext2D,v:SlidePose,box:Size,list:Mark[],selected?:string,draft?:Mark){
  ctx.save()
  ctx.lineCap=ctx.lineJoin='round'
  ctx.font='600 12px "Patho Slide UI", sans-serif'
  ctx.textBaseline='middle'
  let count=0
  for(const m of draft?[...list,draft]:list){
    if(!m.path.length)continue
    if(m.type==='count')count++
    const pts=m.path.map(p=>project(v,box,p))
    if(pts.every(p=>p.x<-180)||pts.every(p=>p.y<-32)||pts.every(p=>p.x>box.w+32)||pts.every(p=>p.y>box.h+32))continue
    const p=pts[0],last=pts[pts.length-1],hot=m.id===selected||m===draft
    ctx.beginPath()
    if(m.type==='point'||m.type==='count'){
      ctx.arc(p.x,p.y,5,0,Math.PI*2)
      ctx.fillStyle=m.stroke;ctx.fill()
    }else{
      ctx.moveTo(p.x,p.y)
      for(const pos of pts.slice(1))ctx.lineTo(pos.x,pos.y)
      if(enclosed(m)&&pts.length>=3){
        ctx.closePath()
        ctx.fillStyle=m.stroke+'18';ctx.fill()
      }
      if(m.type==='ruler'){
        const a=Math.atan2(last.y-p.y,last.x-p.x),dx=6*Math.sin(a),dy=6*Math.cos(a)
        for(const q of [p,last]){ctx.moveTo(q.x+dx,q.y-dy);ctx.lineTo(q.x-dx,q.y+dy)}
      }
    }
    ctx.strokeStyle='#121922bf';ctx.lineWidth=hot?4.6:3.5;ctx.stroke()
    ctx.strokeStyle=m.stroke;ctx.lineWidth=hot?2.8:1.9;ctx.stroke()
    if(hot&&m.type!=='pen'){
      for(const q of pts){
        ctx.fillStyle='#fff';ctx.fillRect(q.x-3,q.y-3,6,6)
        ctx.strokeStyle='#242936';ctx.lineWidth=1;ctx.strokeRect(q.x-3,q.y-3,6,6)
      }
    }
    const label=[m.type==='count'?String(count):m.label,measurement(m)].filter(Boolean).join('  ')
    if(!label)continue
    const t=m.type==='ruler'?{x:(p.x+last.x)/2-10,y:(p.y+last.y)/2-5}:p
    const text=label.length>28?label.slice(0,27)+'…':label,w=ctx.measureText(text).width+13
    const x=t.x+8,y=t.y-22
    ctx.fillStyle='rgba(23,30,38,.89)';ctx.fillRect(x,y,w,20)
    ctx.fillStyle=m.stroke;ctx.fillRect(x,y,3,20)
    ctx.fillStyle='#fff';ctx.fillText(text,x+8,y+10)
  }
  ctx.restore()
}
export function drawLegend(ctx:CanvasRenderingContext2D,v:SlidePose,{w,h}:Size,detail:string){
  const {label,pixels}=scaleBar(v.k,w)
  ctx.save()
  ctx.fillStyle='#18202be6';ctx.fillRect(0,h-64,w,64)
  ctx.font='600 12px sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff'
  ctx.fillText(label,18+pixels/2,h-41)
  ctx.fillRect(18,h-32,pixels,2);ctx.fillRect(18,h-38,2,8);ctx.fillRect(16+pixels,h-38,2,8)
  ctx.textAlign='left'
  ctx.fillText('PS '+scanNumber(v.key)+'   '+slideName(v.key)+'   '+stainFor(v.key)+'    '+detail,pixels+42,h-45,Math.max(1,w-pixels-48))
  ctx.font='11px sans-serif'
  ctx.fillText(pairFor(v.key).credit+'  ·  교육용   /   '+v.key+'   x '+v.x.toFixed(1)+'  y '+v.y.toFixed(1)+' µm',pixels+42,h-28,Math.max(1,w-pixels-48))
  ctx.fillStyle='#e5ecf8'
  ctx.fillText('Patho Slide · 발췌 및 주석  https://moonflute.github.io/patho-slide/sources.html#slide-'+v.key,18,h-10,Math.max(1,w-26))
  ctx.restore()
}
export function download(data:Blob,name:string){
  const link=document.createElement('a'),url=URL.createObjectURL(data)
  link.href=url;link.download=name;link.click()
  window.setTimeout(()=>URL.revokeObjectURL(url),12000)
}
