import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {clamp} from './anatomy'
import {planeBox} from './plane'
import {openField,quickField,watchField} from './fieldAssets'
import {Ink} from './Ink'

type Source=HTMLImageElement|HTMLCanvasElement
// Photo zoom is relative to the fitted image. Only the scan viewer has
// calibrated coordinates. Never infer magnification from the JPEG dimensions.
export function PhotoField({source,compare,split=.5,zoom,setZoom,caption,credit,target,onPick}:{
  compare?:string;split?:number
  onPick?:(x:number,y:number)=>void
  target?:readonly [number,number]
  source:string|HTMLCanvasElement;zoom:number;setZoom:(n:number)=>void;caption:string;credit?:string
}){
  const canvas=useRef<HTMLCanvasElement>(null)
  const [image,show]=useState<Source|null>(typeof source==='string'?null:source)
  const [second,showSecond]=useState<Source|null>(null)
  const [preview,rough]=useState(false)
  const [guide,locate]=useState(false)
  const press=useRef<{x:number;y:number}|null>(null)
  const fingers=useRef(new Map<number,{x:number;y:number}>())
  const [failed,error]=useState(false)
  const [pos,pan]=useState({u:0,v:0})
  const [size,resize]=useState({w:1,h:1})
  useEffect(()=>{
    if(typeof source!=='string'){show(source);return}
    const release=watchField(source,compare)
    let aborted=false,done=false
    error(false)
    const thumbnail=quickField(source)
    if(thumbnail)Promise.all([thumbnail,compare?quickField(compare):null]).then(([a,b])=>{
      if(!aborted&&!done&&(!compare||b)){
        show(a);showSecond(b??null);rough(true)
      }
    }).catch(()=>{}) // The full-size drawing is independent of the preview.
    Promise.all([openField(source),compare?openField(compare):null]).then(([a,b])=>{
      done=true
      if(!aborted){show(a);showSecond(b);rough(false)}
    },()=>{done=true;if(!aborted){error(true);show(null);rough(false)}})
    return ()=>{aborted=true;release()}
  },[source,compare])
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
    el.dataset.render=image instanceof HTMLCanvasElement?'canvas':'image'
    if(image instanceof HTMLCanvasElement){
      c.drawImage(image,0,0,1,1,0,0,w,h)
    }else{
      c.fillStyle='#eeeced';c.fillRect(0,0,w,h)
    }
    const left=w/2-(u+.5)*width,top=h/2-(v+aspect/2)*width
    c.drawImage(image,left,top,width,width*aspect)
    if(second){
      // Clip cached bitmaps directly in screen space. Moving the wipe allocates
      // neither a new 1320×990 intermediate canvas nor a second full raster.
      const x=Math.round(w*split)
      c.save();c.beginPath();c.rect(x,0,w-x,h);c.clip()
      c.drawImage(second,left,top,width,width*aspect);c.restore()
      if(x>0&&x<w){
        c.fillStyle='#fff';c.fillRect(x-2*scale,top,4*scale,width*aspect)
        c.fillStyle='#21588c';c.fillRect(x-scale,top,2*scale,width*aspect)
      }
    }
    el.dataset.quality=preview?'preview':'fine'
  },[image,second,split,size,u,v,span,aspect,preview])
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
      onDoubleClick={()=>{locate(false);pan({u:0,v:0});setZoom(1)}}
      onKeyDown={e=>{
        const keys:Record<string,number[]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowDown:[0,1],ArrowUp:[0,-1]}
        if(Object.hasOwn(keys,e.key)){
          e.preventDefault()
          const [x,y]=keys[e.key];pan({u:u+x*span*.1,v:v+y*span*.1})
        }
      }}
      onPointerDown={e=>{
        if(e.button!==0)return
        e.currentTarget.setPointerCapture(e.pointerId)
        press.current=fingers.current.size?null:planeBox(e.currentTarget).point(e)
        fingers.current.set(e.pointerId,planeBox(e.currentTarget).point(e))
      }}
      onPointerMove={e=>{
        const points=fingers.current,p=points.get(e.pointerId)
        if(!p)return
        const {x,y}=planeBox(e.currentTarget).point(e)
        if(press.current&&Math.hypot(x-press.current.x,y-press.current.y)>4)press.current=null
        const other=[...points.values()].find(q=>q!==p)
        if(other){
          const ratio=Math.hypot(x-other.x,y-other.y)/Math.max(1,Math.hypot(p.x-other.x,p.y-other.y))
          setZoom(clamp(zoom*ratio,1,5))
        }else{
          locate(false)
          pan({u:clamp(u-(x-p.x)*span/size.w,-dx,dx),v:clamp(v-(y-p.y)*span/size.w,-dy,dy)})
        }
        points.set(e.pointerId,{x,y})
      }}
      onPointerUp={e=>{
        if(press.current&&onPick){
          const [x,y]=planeBox(e.currentTarget).offsets(press.current)
          onPick(.5+u+x*span,.5+(v+y*span)/aspect)
        }
        press.current=null
      }}
      onLostPointerCapture={e=>fingers.current.delete(e.pointerId)}/>
    {target&&image&&<>
      <button className="guide-jump" aria-pressed={guide} onClick={()=>{
        pan(guide?{u:0,v:0}:{u:target[0]-.5,v:(target[1]-.5)*aspect})
        setZoom(guide?1:2.6);locate(!guide)
      }}>{guide?'전체 사진':'관찰 위치'}</button>
      {guide&&<div className="markers"><span className="guide-ring" style={{
        left:50+(target[0]-.5-u)*100/span+'%',top:50+((target[1]-.5)*aspect-v)*100/height+'%'
      }}/></div>}
    </>}
    {preview?<small className="plate-pending">미리보기 · 정밀 도식 준비 중</small>:image?<Ink storage={typeof source==='string'&&!compare?source.replace(/\.avif$/,'.webp'):caption} canvas={canvas} center={{u,v}} span={span} caption={caption} credit={credit}/>:
      <small className="photo-state">{failed?'사진을 열지 못했습니다. 새로고침해 주세요.':'불러오는 중…'}</small>}
  </div>
}
