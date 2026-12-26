import {useLayoutEffect,useEffect,useRef,useState,type PointerEvent} from 'react'
import {clamp} from '../anatomy'
import {type Affine,type Frame,type Point,type Rotation,apply,center,glandAt,identify,inverse,product,rect,stackPlanes} from './series'
import {accent,labels,traces} from './traces'

type Image=HTMLImageElement|HTMLCanvasElement
export type Layers={low?:HTMLImageElement;preview?:HTMLImageElement;high?:HTMLImageElement}
export type Camera={p:Point;zoom:number}
export const home:Camera={p:center,zoom:1}
export type PaintOptions={guides:boolean;selected:number;photoBox:boolean;aligned:boolean}
type Props=PaintOptions&{frame:Frame;image:Layers;camera:Camera;change:(next:Camera)=>void;onSelect?:(i:number)=>void}
const bound=(p:Point):Point=>({x:clamp(p.x,-230,1510),y:clamp(p.y,-190,1150)})
export function useSize(){
  const ref=useRef<HTMLCanvasElement>(null)
  const [size,set]=useState({w:2,h:2})
  useLayoutEffect(()=>{
    const el=ref.current!
    function rescale(){
      const w=el.clientWidth,h=el.clientHeight
      if(!w||!h)return
      const d=Math.min(devicePixelRatio,2,1800/w,1500/h)
      const a=Math.max(1,Math.round(w*d)),b=Math.max(1,Math.round(h*d))
      if(el.width!==a)el.width=a
      if(el.height!==b)el.height=b
      set({w,h})
    }
    const observer=new ResizeObserver(rescale)
    observer.observe(el);rescale()
    return ()=>observer.disconnect()
  },[])
  return [ref,size] as const
}
function outlines(c:CanvasRenderingContext2D,transform:Affine,frame:Frame,selected:number){
  c.setTransform(1,0,0,1,0,0)
  const d=c.canvas.width/c.canvas.clientWidth
  const paths=traces[frame.n]
  if(!paths)return
  for(const [i,ring] of paths.entries()){
    c.beginPath()
    let x=0,y=0
    for(const point of ring){
      const p=apply(transform,point)
      c.lineTo(p.x,p.y);x+=p.x/ring.length;y+=p.y/ring.length
    }
    c.closePath()
    c.strokeStyle='#ffffffd9';c.lineWidth=(i===selected?4.9:3.3)*d;c.stroke()
    c.strokeStyle=accent[i];c.lineWidth=(i===selected?2.8:1.55)*d;c.stroke()
    if(i===selected){c.fillStyle=accent[i]+'18';c.fill()}
    const s=9*d
    c.beginPath();c.arc(x,y,s,0,2*Math.PI)
    c.fillStyle=accent[i];c.fill();c.lineWidth=d;c.strokeStyle='#fff';c.stroke()
    c.font='600 '+(11*d)+'px sans-serif'
    c.textAlign='center';c.fillStyle='#fff';c.textBaseline='middle';c.fillText(labels[i],x,y+.5*d)
  }
}
function render(c:CanvasRenderingContext2D,image:Image,transform:Affine){
  c.setTransform(...transform)
  c.drawImage(image,0,0,1280,960)
}
export function View({frame,image,aligned,photoBox,guides,selected,camera,change,onSelect}:Props){
  const [ref,size]=useSize()
  const {w,h}=size
  const {p,zoom}=camera
  const scale=Math.min(w/1280,h/960)*zoom
  const conversion=aligned?frame.m:identify
  const centerPoint=aligned?p:apply(inverse(frame.m),p)
  const fingers=useRef(new Map<number,Point>())
  const press=useRef<Point|null>(null)
  useLayoutEffect(()=>{
    const el=ref.current!,c=el.getContext('2d',{alpha:false})!
    const d=el.width/w
    const view:Affine=[d*scale,0,0,d*scale,el.width/2-d*scale*centerPoint.x,el.height/2-d*scale*centerPoint.y]
    const raw=product(view,conversion)
    const registered=aligned?view:product(view,inverse(frame.m))
    c.resetTransform()
    c.fillStyle='#bfc3c8'
    c.fillRect(0,0,el.width,el.height)
    const shown=image.low??image.preview
    el.dataset.frame=String(frame.n)
    if(!shown){el.dataset.quality='loading';el.dataset.native='0';return}
    render(c,shown,raw)
    if(frame.box){
      const [x,y,bw,bh]=frame.box
      if(image.high)c.drawImage(image.high,x,y,bw,bh)
      if(photoBox){
        c.strokeStyle='white';c.lineWidth=3.2/scale;c.strokeRect(x,y,bw,bh)
        c.strokeStyle='#1b6387';c.lineWidth=1.45/scale;c.strokeRect(x,y,bw,bh)
        c.fillStyle='#164968';c.fillRect(x,y-18/scale,38/scale,18/scale)
        c.font='600 '+11/scale+'px sans-serif';c.fillStyle='white';c.textAlign='center';c.textBaseline='middle'
        c.fillText('40×',x+19/scale,y-8.5/scale)
      }
    }
    if(guides)outlines(c,registered,frame,selected)
    el.dataset.quality=image.low?'fine':'preview'
    el.dataset.native=image.high?.naturalWidth===1280?'40':image.low?'10':'0'
  },[frame,image.low,image.preview,image.high,aligned,conversion,photoBox,guides,selected,w,h,centerPoint.x,centerPoint.y,scale,ref])
  function coords(e:{clientX:number;clientY:number}){
    const r=ref.current!.getBoundingClientRect()
    return {x:e.clientX-r.left-w/2,y:e.clientY-r.top-h/2}
  }
  function model(screen:Point){
    const q={x:centerPoint.x+screen.x/scale,y:centerPoint.y+screen.y/scale}
    return aligned?q:apply(frame.m,q)
  }
  function move(a:Point,b:Point,ratio=1){
    const k=clamp(zoom*ratio,.55,20)
    const t=model(a),dest=model({x:b.x*zoom/k,y:b.y*zoom/k})
    change({p:bound({x:p.x+t.x-dest.x,y:p.y+t.y-dest.y}),zoom:k})
  }
  const wheelAction=useRef<(e:WheelEvent)=>void>(()=>{})
  useLayoutEffect(()=>{
    wheelAction.current=e=>{
      const target=coords(e)
      move(target,target,Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-140,140)*.00225))
    }
  })
  useEffect(()=>{
    const el=ref.current!
    function wheel(e:WheelEvent){
      if(e.ctrlKey||e.metaKey)return
      e.preventDefault();wheelAction.current(e)
    }
    el.addEventListener('wheel',wheel,{passive:false})
    return ()=>el.removeEventListener('wheel',wheel)
  },[ref])
  function drag(e:PointerEvent){
    const points=fingers.current,prev=points.get(e.pointerId)
    if(!prev)return
    const q=coords(e),other=[...points.values()].find(a=>a!==prev)
    if(press.current&&Math.hypot(q.x-press.current.x,q.y-press.current.y)>3)press.current=null
    if(other){
      const middle=(t:Point)=>({x:(t.x+other.x)/2,y:(t.y+other.y)/2})
      move(middle(prev),middle(q),Math.hypot(q.x-other.x,q.y-other.y)/Math.max(1,Math.hypot(prev.x-other.x,prev.y-other.y)))
    }else move(prev,q)
    points.set(e.pointerId,q)
  }
  return <canvas ref={ref} tabIndex={0} aria-label="연속 절편 사진"
    onDoubleClick={()=>change(home)}
    onKeyDown={e=>{
      if(e.key==='+'||e.key==='-'){e.preventDefault();change({p,zoom:clamp(zoom*(e.key==='+'?1.2:1/1.2),.55,20)})}
    }}
    onPointerDown={e=>{
      if(e.button!==0)return
      const q=coords(e);press.current=fingers.current.size?null:q
      fingers.current.set(e.pointerId,q);e.currentTarget.setPointerCapture(e.pointerId)
    }}
    onPointerMove={drag}
    onPointerUp={()=>{
      if(press.current){
        const q=model(press.current),i=onSelect?glandAt(frame,q):-1
        if(i>=0)onSelect?.(i)
        else if(frame.box){
          const raw=apply(inverse(frame.m),q),[x,y,a,b]=frame.box
          if(raw.x>x&&raw.y>y&&raw.x<x+a&&raw.y<y+b)change({p:apply(frame.m,rect(frame.box)),zoom:3.6})
        }
      }
      press.current=null
    }}
    onLostPointerCapture={e=>fingers.current.delete(e.pointerId)}/>
}

type StackProps={list:readonly Frame[];index:number;images:(HTMLImageElement|undefined)[]
  image:Layers;rotation:Rotation;gap:number;isolate:boolean;guides:boolean;selected:number;pick:(i:number)=>void}
export function Stack({list,index,images,image,rotation,gap,isolate,guides,selected,pick}:StackProps){
  const [ref,size]=useSize()
  const {w,h}=size
  useLayoutEffect(()=>{
    const el=ref.current!,c=el.getContext('2d')!
    c.resetTransform();c.clearRect(0,0,el.width,el.height)
    c.lineJoin='round'
    const d=el.width/w
    const planes=stackPlanes(rotation,list,gap,el.width,el.height)
    for(let i=0;i<list.length;i++){
      const on=i===index
      if(isolate&&i>index)break
      const f=list[i],img=on?image.low??images[i]:images[i]
      if(!img)continue
      const view=planes[i]
      const pose=product(view,f.m)
      c.globalAlpha=on?1:i<index?.59:.22
      render(c,img,pose)
      if(on&&image.high&&f.box)c.drawImage(image.high,...f.box)
      c.globalAlpha=1
      c.resetTransform()
      c.beginPath()
      for(const p of [{x:0,y:0},{x:1280,y:0},{x:1280,y:960},{x:0,y:960}]){
        const q=apply(pose,p)
        c.lineTo(q.x,q.y)
      }
      c.closePath()
      c.lineWidth=(on?2.5:1.05)*d
      c.strokeStyle=on?'#ffcf71':'#b6d6f7ad'
      c.stroke()
      if(on&&guides)outlines(c,view,f,selected)
    }
    el.dataset.quality=images.filter(Boolean).length===list.length?'fine':'preview'
    el.dataset.frame=String(list[index].n)
  },[images,image.low,image.high,w,h,list,rotation,gap,index,isolate,guides,selected,ref])
  return <canvas ref={ref} tabIndex={0} aria-label="정렬된 절편의 입체 배열"
    onKeyDown={e=>{
      if(e.key==='Home')pick(0)
      else if(e.key==='End')pick(list.length-1)
    }}/>
}
