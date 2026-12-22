import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import { Minus,Plus,Scan } from 'lucide-react'
import {clamp,home,type Camera,type Cut,type Stain} from './anatomy'
import {walls,clip,contour,counts,dimensions,dot,rectangle,type Point} from './atlasGeometry'
import {primary} from './atlasCatalog'
import {wallSize,atlasStep} from './wallSize'
import type {Surface} from './atlasWorker'
import {dragHandlers} from './Viewers'
import type {Overview} from './worker'
import {sameSection,type OrganView} from './slide'

type Texture=HTMLCanvasElement|{sheet:HTMLImageElement;left:number;top:number;width:number;height:number}
function unpack(sheet:HTMLImageElement){
  return walls.map((plane,i)=>{
    const {w:width,h:height}=wallSize(plane)
    const he={sheet,width,height,left:i%3*atlasStep,top:Math.floor(i/3)*atlasStep}
    return {he,pas:{...he,top:he.top+atlasStep*2}}
  })
}
function texture(image:ImageData) {
  const el=document.createElement('canvas')
  el.width=image.width;el.height=image.height
  el.getContext('2d')!.putImageData(image,0,0)
  return el
}
const sides=walls.map(cut=>rectangle(cut,true))
type Stack=ReturnType<typeof stack>
// Pack slices into a single atlas per axis. Choosing the axis closest to
// the eye avoids gaps when a stack is viewed nearly edge-on.
function stack(grid:Uint8Array,region:number,axis:number){
  const a=(axis+1)%3,b=(axis+2)%3,n=counts[axis],w=counts[a],h=counts[b]
  const pixels=new ImageData(w,h*n),data=pixels.data
  const steps=[1,counts[0],counts[0]*counts[1]]
  for(let k=0;k<n;k++)for(let j=0;j<h;j++){
    let index=k*steps[axis]+j*steps[b]
    for(let i=0;i<w;i++,index+=steps[a]){
      if(grid[index]!==region)continue
      const d=((k*h+j)*w+i)*4
      const light=(grid[index+steps[1]]!==region?28:0)+(grid[index-1]!==region?18:0)+
        (grid[index+steps[2]]!==region?17:0)-8+11*Math.sin(index*6.8)
      data[d]=14+light;data[d+1]=121+light;data[d+2]=126+light;data[d+3]=238
    }
  }
  function corner(i:number,j:number,k:number) {
    const p=[0,0,0]
    p[a]=i*dimensions[a];p[b]=j*dimensions[b];p[axis]=((k+.5)/n*2-1)*dimensions[axis]
    return {x:p[0],y:p[1],z:p[2]}
  }
  const slices=Array.from({length:n},(_,k)=>[corner(-1,-1,k),corner(1,-1,k),corner(1,1,k),corner(-1,1,k)])
  return {source:texture(pixels),slices,h,w,n}
}
function project(canvas:HTMLCanvasElement,camera:Camera,cut:Cut,open:boolean,
  faces:(Texture|undefined)[],surface?:Texture,detail?:Stack) {
  const {yaw,pitch,zoom}=camera
  const ratio=Math.min(1.6,devicePixelRatio,Math.sqrt(1300000/Math.max(1,canvas.clientWidth*canvas.clientHeight)))
  const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio)
  if(!h||!w)return
  if(canvas.width!==w)canvas.width=w
  if(canvas.height!==h)canvas.height=h
  const ctx=canvas.getContext('2d')!
  const s=Math.min(h/7.43,w/7.95)*zoom
  const a=Math.sin(yaw),b=Math.cos(yaw),p=Math.sin(pitch),q=Math.cos(pitch)
  const eye={x:a*q,y:p,z:b*q}
  const at=({x,y,z}:Point)=>[w/2+(b*x-a*z)*s,h/2+((a*x+b*z)*p-y*q)*s] as const
  function path(points:Point[]){
    ctx.beginPath()
    for(const v of points)ctx.lineTo(...at(v))
    ctx.closePath()
  }
  function paint(source:Texture,rect:Point[],row=0,height=source.height){
    const [x,y]=at(rect[0]),[u,v]=at(rect[1]),[i,j]=at(rect[3])
    ctx.save()
    ctx.setTransform(u-x,v-y,i-x,j-y,x,y)
    if('sheet' in source)ctx.drawImage(source.sheet,source.left,source.top,source.width,height,0,0,1,1)
    else ctx.drawImage(source,0,row,source.width,height,0,0,1,1)
    ctx.restore()
  }
  const {points,normal:rectangleNormal,offset}=rectangle(cut)
  const side=dot(rectangleNormal,eye)<0?-1:1
  const border=contour(points)
  ctx.clearRect(0,0,w,h)
  if(detail){
    const {slices,h:height,n,source}=detail
    const axis=dominant(camera)
    const reverse=[eye.x,eye.y,eye.z][axis]<0
    for(let i=0;i<n;i++){
      const k=reverse?n-1-i:i
      paint(source,slices[k],k*height,height)
    }
  }
  sides.forEach(({points:rect,normal},i)=>{
    const light=dot(normal,eye)*(i%2?1:-1)
    if(light<=0)return
    path(open&&!detail?clip(rect,v=>(dot(v,rectangleNormal)-offset)*side):rect)
    if(detail){
      ctx.strokeStyle='rgba(75,135,152,.42)'
      ctx.lineWidth=ratio
      ctx.stroke()
      return
    }
    ctx.save()
    ctx.clip()
    ctx.fillStyle='#efdde5';ctx.fill()
    const face=faces[i]
    if(face)paint(face,rect)
    ctx.fillStyle='rgba(57,8,55,'+(.04+.29*(1-light))+')'
    ctx.fill()
    ctx.restore()
  })
  path(border)
  if(open&&!detail) {
    ctx.save();ctx.clip()
    ctx.fillStyle='#fff6fa';ctx.fill()
    if(surface)paint(surface,points)
    ctx.restore()
  }
  ctx.fillStyle=open&&!detail?'#00fbff08':'#28e6ed35'
  ctx.fill()
  ctx.lineWidth=ratio*1.7;ctx.strokeStyle='#02b7c5';ctx.stroke()
}
function dominant({yaw,pitch}:Camera) {
  const values=[Math.abs(Math.sin(yaw)*Math.cos(pitch)),Math.abs(Math.sin(pitch)),Math.abs(Math.cos(yaw)*Math.cos(pitch))]
  return values.indexOf(Math.max(...values))
}

export default function AtlasBlock({organ,cut,overview,stain}:{organ:OrganView;cut:Cut;overview:Overview|null;stain:Stain}){
  const {topic,altered,mask}=organ
  const [camera,move]=useState(home)
  const [open,toggle]=useState(true)
  const [grid,set]=useState<Uint8Array>()
  const needGrid=!!mask&&!grid
  const [faces,update]=useState<{he:Texture;pas:Texture}[]>([])
  const canvas=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    // Leave the first frame to the already decoded section. Rapid tab
    // changes cancel this callback without creating a worker or textures.
    let worker:Worker|undefined
    let disposed=false
    const compute=()=>{
      if(disposed)return
      worker=new Worker(new URL('./atlasWorker.ts',import.meta.url),{type:'module'})
      const surfaces:{he:Texture;pas:Texture}[]=[]
      worker.onmessage=({data}:MessageEvent<Surface>)=>{
        surfaces[data.index]={he:texture(data.he),pas:texture(data.pas)}
        if(data.index===1||data.index===0)update(surfaces.slice())
        if(data.index===0)worker?.terminate()
      }
      worker.postMessage({topic,altered})
    }
    const start=window.setTimeout(()=>{
      if(altered||!primary.some(([id])=>id===topic))return compute()
      const sheet=new Image()
      sheet.src='./specimens/'+topic+'-faces.webp'
      sheet.decode().then(()=>{
        if(!disposed)update(unpack(sheet))
      },compute)
    },54)
    return ()=>{disposed=true;clearTimeout(start);worker?.terminate()}
  },[topic,altered])
  // Structure isolation is optional. Avoid sampling half a million voxels
  // on every ordinary tab change, and reuse the index for all four masks.
  useEffect(()=>{
    if(!needGrid)return
    const worker=new Worker(new URL('./atlasWorker.ts',import.meta.url),{type:'module'})
    worker.onmessage=({data}:MessageEvent<Uint8Array>)=>{set(data);worker.terminate()}
    worker.postMessage({topic,altered,mask:1})
    return ()=>worker.terminate()
  },[topic,altered,needGrid])
  const textures=useMemo(()=>faces.map(f=>stain==='PAS'?f.pas:f.he),[faces,stain])
  const stacks=useMemo(()=>new Map<number,Stack>(),[grid,mask])
  const axis=dominant(camera)
  const redraw=useRef<()=>void>(()=>{})
  const face=useMemo(()=>overview?texture(overview.overview):undefined,[overview])
  useLayoutEffect(()=>{
    const el=canvas.current!
    if(mask&&grid&&!stacks.has(axis))stacks.set(axis,stack(grid,mask,axis))
    const ready=overview&&sameSection(overview.view,{...overview.view,...cut,...organ,stain})
    const draw=()=>project(el,camera,cut,open,textures,ready?face:undefined,stacks.get(axis))
    redraw.current=draw
    // Coalesce consecutive pointer events and worker messages.
    const frame=requestAnimationFrame(draw)
    return ()=>cancelAnimationFrame(frame)
  },[camera,open,textures,organ,cut,stain,overview,face,stacks,axis,grid,mask])
  useLayoutEffect(()=>{
    const observer=new ResizeObserver(()=>redraw.current())
    observer.observe(canvas.current!)
    return ()=>observer.disconnect()
  },[])
  function zoom(by:number){move(c=>({...c,zoom:clamp(c.zoom*by,.48,3.1)}))}
  function rotate(x:number,y:number){move({...camera,yaw:camera.yaw-x*4,pitch:clamp(camera.pitch+y*3,-1.56,1.56)})}
  return <div className="model-stage">
    <div className="viewport model">
      <canvas ref={canvas} tabIndex={0} aria-label="3D 장기 조직. 드래그하거나 방향키로 회전합니다."
        data-quality={faces.filter(Boolean).length===6&&!needGrid?'fine':'preview'} data-region={mask}
        onKeyDown={e=>{
          if(!e.key.startsWith('Arrow'))return
          e.preventDefault()
          rotate(e.key==='ArrowLeft'?-.05:e.key==='ArrowRight'?.05:0,e.key==='ArrowUp'?-.07:e.key==='ArrowDown'?.07:0)
        }} onPointerDown={dragHandlers(rotate,()=>{})}/>
    </div>
    {mask?<span className="region-active">{grid?'구조 분리':'구조 준비 중…'}</span>:
      <div className="mode-switch">
        <button aria-pressed={!open} onClick={()=>toggle(false)}>전체</button>
        <button aria-pressed={open} onClick={()=>toggle(true)}>단면</button>
      </div>}
    <div className="view-tools">
      <button aria-label="3D 보기 초기화" onClick={()=>move(home)}><Scan/></button>
      <button aria-label="3D 축소" onClick={()=>zoom(.8)}><Minus/></button>
      <button aria-label="3D 확대" onClick={()=>zoom(1.25)}><Plus/></button>
    </div>
  </div>
}
