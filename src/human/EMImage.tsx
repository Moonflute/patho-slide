import {useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState,type PointerEvent} from 'react'
import {Crosshair,Minus,Plus,RotateCcw} from 'lucide-react'
import type {Frame} from '../sculptGL'
import {project,useProjection} from './projection'
import {indexOf,structureAt,type Field,type Images,type Section,type Point} from './em'

type Size={width:number;height:number}
function useArea(){
  const ref=useRef<HTMLDivElement>(null)
  const [size,resize]=useState<Size>({width:1,height:1})
  useLayoutEffect(()=>{
    const root=ref.current!
    const read=()=>resize({width:root.clientWidth,height:root.clientHeight})
    read()
    const ro=new ResizeObserver(read)
    ro.observe(root)
    return ()=>ro.disconnect()
  },[])
  return {ref,...size}
}

type Window={z:number;x:number;y:number}
const home:Window={z:1,x:0,y:0}
type ViewProps={g:Field;cut:Section;source:Images;el:HTMLCanvasElement;table:Uint8Array;mark:boolean;exam:boolean
  pick:(point:Point,part:number)=>void;move:(n:number)=>void;toggle:()=>void;overlay:number}
export function ImagePlane({g,el,cut,source,table,mark,pick,exam,move,toggle,overlay}:ViewProps){
  const {ref,width,height}=useArea()
  const root=useRef<HTMLDivElement>(null)
  const cb=useRef(move),drag=useRef<{x:number;y:number;start:Window}|null>(null)
  const [window,set]=useState(home)
  const [pixel,info]=useState<Point>()
  const fit=Math.max(.01,Math.min((width-12)/cut.width,(height-12)/cut.height))
  const ratio=fit*window.z
  const w=ratio*cut.width,h=ratio*cut.height
  const x=(width-w)/2+window.x,y=(height-h)/2+window.y
  const nm=[500,200,100,50,20,10,5,2,1].find(n=>n*ratio<=Math.min(width/3,127))??1
  const site=pixel??cut.voxel(cut.u,cut.v),p=indexOf(g,site)
  function zoom(factor:number,dx=0,dy=0){
    set(old=>{
      const z=Math.min(10,Math.max(1,old.z*factor)),r=z/old.z
      return z===1?home:{z,x:dx+(old.x-dx)*r,y:dy+(old.y-dy)*r}
    })
  }
  useLayoutEffect(()=>{
    cb.current=move
    if(root.current?.firstChild!==el)root.current?.replaceChildren(el)
  })
  useEffect(()=>{info(undefined)},[cut.current])
  useEffect(()=>{
    const node=ref.current!
    function wheel(e:WheelEvent){
      e.preventDefault()
      if(!e.ctrlKey&&!e.shiftKey){cb.current(Math.sign(e.deltaY));return}
      const r=node.getBoundingClientRect()
      zoom(Math.exp(-e.deltaY*.006),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)
    }
    node.addEventListener('wheel',wheel,{passive:false})
    return ()=>node.removeEventListener('wheel',wheel)
  },[])
  function locate(e:PointerEvent<HTMLDivElement>){
    const r=root.current!.getBoundingClientRect(),u=(e.clientX-r.left)/r.width,v=(e.clientY-r.top)/r.height
    if(u<0||u>=1||v<0||v>=1)return
    return cut.voxel(Math.floor(cut.w*u),Math.floor(cut.h*v))
  }
  return <>
    <div className="em-picture" ref={ref} role="group" tabIndex={0} aria-label="전자현미경 단면. 휠로 깊이 조절, 방향키로 한 장씩 이동"
      onKeyDown={e=>{
        if(!['ArrowDown','ArrowRight','ArrowUp','ArrowLeft'].includes(e.key))return
        e.preventDefault();move(['ArrowDown','ArrowRight'].includes(e.key)?1:-1)
      }}
      onPointerDown={e=>{
        if((e.target as Element).closest('button'))return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current={x:e.clientX,y:e.clientY,start:window}
      }}
      onPointerMove={e=>{
        const d=drag.current
        if(d&&window.z>1){
          const mx=w*.47,my=h*.47
          set({...window,x:Math.min(mx,Math.max(-mx,d.start.x+e.clientX-d.x)),y:Math.min(my,Math.max(-my,d.start.y+e.clientY-d.y))})
        }else if(!d)info(locate(e))
      }}
      onPointerLeave={()=>info(undefined)}
      onPointerCancel={()=>{drag.current=null}}
      onPointerUp={e=>{
        const d=drag.current
        drag.current=null
        if(!d||Math.hypot(e.clientX-d.x,e.clientY-d.y)>5)return
        const point=locate(e)
        if(point){info(point);pick(point,table[source.ids[indexOf(g,point)]])}
      }}>
      <div ref={root} className="em-raster" style={{left:x,top:y,width:w,height:h}}/>
      {mark&&<i className="em-cross" style={{left:x+(cut.u+.5)*ratio*cut.du,top:y+(cut.v+.5)*ratio*cut.dv}}/>}
      <span className="em-scale"><i style={{width:nm*ratio}}/>{nm} nm</span>
      <div className="em-float">
        <button title="단면 축소" disabled={window.z===1} onClick={()=>zoom(1/1.35)}><Minus/></button>
        <button title="단면 맞춤" onClick={()=>set(home)}><RotateCcw/></button>
        <button title="단면 확대" disabled={window.z===10} onClick={()=>zoom(1.35)}><Plus/></button>
        <button title="선택 좌표 표시" aria-pressed={mark} onClick={toggle}><Crosshair/></button>
      </div>
      <span className="em-corner">{overlay?'주석 '+overlay+'%':'흑백 영상'}</span>
    </div>
    <div className="em-info"><b>{exam?'구조를 선택하세요':structureAt(g,table,source.ids[p])}</b>
      <span>X {site[2]}　Y {site[1]}　Z {site[0]}　명암 {source.em[p]}</span>
    </div>
  </>
}

type FaceProps={g:Field;cut:Section;source:Images;table:Uint8Array;el:HTMLCanvasElement;flip:boolean;mark:boolean;onPoint:(p:Point)=>void}
export function Embedded({g,cut,el,flip,mark,table,source,onPoint}:FaceProps){
  const {left,top,width,height}=cut
  const {w,h,origin,stepU,stepV}=cut
  // Labels change with the acquisition plane and the visible channels.
  // Reuse their bitmap when moving the marker or orbiting a static plane.
  const maskImage=useMemo(()=>{
    const t=document.createElement('canvas'),ctx=t.getContext('2d')!
    t.width=w;t.height=h
    const img=ctx.createImageData(w,h),data=img.data
    for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
      const id=table[source.ids[origin+x*stepU+y*stepV]]
      data[k]=id;data[k+1]=id*67&255;data[k+3]=255
    }
    ctx.putImageData(img,0,0)
    return t
  },[w,h,origin,stepU,stepV,source,table])
  const mask=useCallback((c:CanvasRenderingContext2D,f:Frame)=>{
    if(!project(c,f,cut.axis,0,cut.depth,flip))return false
    c.imageSmoothingEnabled=false
    c.drawImage(maskImage,cut.left,cut.top,cut.width/g.nm,cut.height/g.nm)
    return true
  },[cut,flip,g,maskImage])
  const canvas=useProjection((c,frame,scale)=>{
    if(!project(c,frame,cut.axis,0,cut.depth,flip))return false
    c.globalAlpha=.7
    c.drawImage(el,left,top,width/g.nm,height/g.nm)
    c.globalAlpha=1
    c.strokeStyle='#d6edf9'
    c.lineWidth=1.2/scale
    c.strokeRect(left,top,width/g.nm,height/g.nm)
    if(mark&&c.canvas.clientWidth){
      const {x,y}=c.getTransform().transformPoint({
        x:left+(cut.u+.5)*cut.du/g.nm,y:top+(cut.v+.5)*cut.dv/g.nm
      })
      const r=9*c.canvas.width/c.canvas.clientWidth
      c.save();c.resetTransform()
      c.beginPath();c.arc(x,y,r,0,2*Math.PI)
      c.lineWidth=r*.4;c.strokeStyle='#322117';c.stroke()
      c.lineWidth=r*.2;c.strokeStyle='#ffe07a';c.stroke()
      c.restore()
    }
    return true
  },(c,x,y)=>{
    const p=c.getTransform().inverse().transformPoint({x,y})
    const i=Math.floor((p.x-left)*g.nm/cut.du),j=Math.floor((p.y-top)*g.nm/cut.dv)
    if(i<0||i>=cut.w||j<0||j>=cut.h)return
    onPoint(cut.voxel(i,j))
    return -1
  },mask,{cut:cut.depth,axis:cut.axis,angle:0,reverse:flip},el,mark)
  return <canvas className="ha-cap" ref={canvas} aria-hidden="true"/>
}
