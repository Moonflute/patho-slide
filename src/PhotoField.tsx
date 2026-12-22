import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {clamp} from './anatomy'
import {Ink} from './Ink'

type Source=HTMLImageElement|HTMLCanvasElement
// Photo zoom is relative to the fitted image. Only the scan viewer has
// calibrated coordinates. Never infer magnification from the JPEG dimensions.
export function PhotoField({source,zoom,setZoom,caption,credit}:{
  source:string|HTMLCanvasElement;zoom:number;setZoom:(n:number)=>void;caption:string;credit?:string
}){
  const canvas=useRef<HTMLCanvasElement>(null)
  const [image,show]=useState<Source|null>(typeof source==='string'?null:source)
  const [failed,error]=useState(false)
  const [pos,pan]=useState({u:0,v:0})
  const [size,resize]=useState({w:1,h:1})
  useEffect(()=>{
    if(typeof source!=='string'){show(source);return}
    const img=new Image()
    img.decoding='async'
    img.onload=()=>show(img);img.onerror=()=>error(true);img.src=source
    return ()=>{img.onload=img.onerror=null}
  },[source])
  useLayoutEffect(()=>{
    const el=canvas.current!
    const update=()=>resize({w:Math.max(1,el.clientWidth),h:Math.max(1,el.clientHeight)})
    const observer=new ResizeObserver(update)
    observer.observe(el);update()
    return ()=>observer.disconnect()
  },[])
  const aspect=image?image.height/image.width:.75
  const span=Math.max(1,aspect*size.w/size.h)/zoom
  const height=span*size.h/size.w
  const dx=Math.max(0,(1-span)/2),dy=Math.max(0,(aspect-height)/2)
  const u=clamp(pos.u,-dx,dx),v=clamp(pos.v,-dy,dy)
  useLayoutEffect(()=>{
    if(!image)return
    const el=canvas.current!,c=el.getContext('2d')!
    const scale=Math.min(2,devicePixelRatio,1500/size.w,1200/size.h)
    const w=Math.round(size.w*scale),h=Math.round(size.h*scale)
    if(el.width!==w)el.width=w
    if(el.height!==h)el.height=h
    const width=w/span
    if(image instanceof HTMLCanvasElement){
      c.drawImage(image,0,0,1,1,0,0,w,h)
    }else{
      c.fillStyle='#eeeced';c.fillRect(0,0,w,h)
    }
    c.drawImage(image,w/2-(u+.5)*width,h/2-(v+aspect/2)*width,width,width*aspect)
    el.dataset.quality='fine'
  },[image,size,u,v,span,aspect])
  useEffect(()=>{
    const el=canvas.current!
    const wheel=(e:WheelEvent)=>{
      if(e.ctrlKey||e.metaKey)return
      e.preventDefault()
      setZoom(clamp(zoom*(e.deltaY>0?.8:1.25),1,5))
    }
    el.addEventListener('wheel',wheel,{passive:false})
    return ()=>el.removeEventListener('wheel',wheel)
  },[zoom,setZoom])
  return <div className="viewport photo-field">
    <canvas ref={canvas} aria-label={caption} tabIndex={0}
      onDoubleClick={()=>{pan({u:0,v:0});setZoom(1)}}
      onKeyDown={e=>{
        const keys:Record<string,number[]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}
        if(Object.hasOwn(keys,e.key)){
          e.preventDefault()
          const [x,y]=keys[e.key];pan({u:u+x*span*.1,v:v+y*span*.1})
        }
      }}
      onPointerDown={e=>{
        if(e.button!==0||!e.isPrimary)return
        const el=e.currentTarget
        el.setPointerCapture(e.pointerId)
        el.onpointermove=p=>pan({u:clamp(u-(p.clientX-e.clientX)*span/size.w,-dx,dx),v:clamp(v-(p.clientY-e.clientY)*span/size.w,-dy,dy)})
        el.onlostpointercapture=()=>{el.onpointermove=null}
      }}/>
    {image?<Ink canvas={canvas} center={{u,v}} span={span} caption={caption} credit={credit}/>:
      <small className="photo-state">{failed?'사진을 열지 못했습니다. 새로고침해 주세요.':'불러오는 중…'}</small>}
  </div>
}
