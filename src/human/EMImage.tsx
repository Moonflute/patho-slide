import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent} from 'react'
import {Crosshair,Minus,Plus,RotateCcw} from 'lucide-react'
import {camera,type Pose} from '../sculptGL'
import {basis} from './tomogram'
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

type FaceProps={g:Field;cut:Section;pose?:Pose;el:HTMLCanvasElement;flip:boolean;fill:number;opacity:number}
// Draw the source plane in front of the clipped half, only when viewed
// from the exposed side. All lengths here are normalized by mesh radius.
export function Embedded({g,cut,pose,el,flip,fill,opacity}:FaceProps){
  const canvas=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{
    const node=canvas.current!,ctx=node.getContext('2d')!
    if(!pose)return
    const mat=camera(pose)
    const {u,v,n}=basis(cut.axis,0)
    const front=(n[0]*mat[2]+n[1]*mat[5]+n[2]*mat[8])*(flip?-1:1)>.005
    function draw(){
      const r=Math.min(devicePixelRatio,1.5),w=Math.round(node.clientWidth*r),h=Math.round(node.clientHeight*r)
      if(w!==node.width)node.width=w
      if(h!==node.height)node.height=h
      ctx.resetTransform()
      ctx.clearRect(0,0,w,h)
      if(!w||!h||!front||!pose)return
      const scale=Math.min(w*.91,h*.926)*pose.zoom*fill/2
      const X=(q:number[])=>(q[0]*mat[0]+q[1]*mat[3]+q[2]*mat[6])*scale
      const Y=(q:number[])=>-(q[0]*mat[1]+q[1]*mat[4]+q[2]*mat[7])*scale
      ctx.setTransform(X(u),Y(u),X(v),Y(v),X(n)*cut.depth+w*(1+pose.x)*.5,Y(n)*cut.depth+h*(1-pose.y)*.5)
      const {left,top,width,height}=cut
      ctx.globalAlpha=opacity/100
      ctx.drawImage(el,left,top,width/g.nm,height/g.nm)
      ctx.globalAlpha=1
      ctx.strokeStyle='#d6edf9'
      ctx.lineWidth=r/scale
      ctx.strokeRect(left,top,width/g.nm,height/g.nm)
    }
    draw()
    const ro=new ResizeObserver(draw)
    ro.observe(node)
    return ()=>ro.disconnect()
  },[g,cut,pose,el,flip,fill,opacity])
  return <canvas className="ha-cap" ref={canvas} aria-hidden="true"/>
}
