import {outline,packed} from '../sections/aids'
import {useLayoutEffect,useMemo,useRef,useState} from 'react'
import {ChevronLeft,ChevronRight,Maximize,Minus,Pause,Play,Plus,Ruler} from 'lucide-react'
import {grids,human,spacing,type Field as Level,type Vector} from './fields'
import {type Axis} from './raster'
import {bar,nextField,plane,planeNames,section,sizeText} from './study'
import {clamp} from '../molecular/camera'
import {useBox,useWheel} from './useGrid'
import {useGestures} from './gestures'

type Props={level:Level;axis:Axis;p:Vector;setPoint:(p:Vector)=>void;black:number;white:number
  smooth:boolean;interpolate:()=>void
  step:(delta:number)=>void;depth:(v:number)=>void;running:boolean;play:()=>void
  raw?:Uint8Array;progress:number;fail:boolean;retry:()=>void;marks:boolean;trace?:boolean
}
const home={zoom:1,x:0,y:0}
type Line={a:number;b:number;x:number;y:number;axis:Axis;depth:number}

export function Slice({level,p,axis,setPoint,step,depth,running,play,black,white,raw,progress,fail,retry,marks,trace,smooth,interpolate}:Props){
  const [camera,move]=useState(home)
  const [ruler,measure]=useState(false),[line,draw]=useState<Line>()
  const root=useRef<HTMLDivElement>(null),layer=useRef<HTMLCanvasElement>(null)
  const {w,h}=useBox(root)
  const [i,j]=plane[axis],grid=grids[level],{dims}=grid
  const frame=p[axis],last=dims[axis]-1,cols=dims[i],rows=dims[j]
  const stepY=spacing(level,j),ratioY=stepY/grid.step
  const measureAllowed=level!=='tubule'||axis===2
  const tool=ruler&&measureAllowed
  const base=Math.max(.1,Math.min((w-16)/cols,(h-16)/(rows*ratioY)))
  const scale=base*camera.zoom,scaleY=scale*ratioY
  const sx=w*.5+camera.x*scale,sy=h*.5+camera.y*scale
  const x0=sx-cols*scale*.5,y0=sy-rows*scaleY*.5
  const px=(v:number)=>x0+(v+.5)*scale,py=(v:number)=>y0+(v+.5)*scaleY
  const xy=(x:number,y:number)=>({
    x:clamp(Math.floor((x-x0)/scale),0,cols-1),y:clamp(Math.floor((y-y0)/scaleY),0,rows-1)
  })
  const contour=useMemo(()=>{
    const roi=raw&&trace&&marks?packed(raw):undefined
    return roi&&outline(roi,dims,axis,i,j,frame)
  },[dims,axis,i,j,frame,raw,trace,marks])
  const next=human(level)?undefined:nextField(level)
  const within=next&&frame>=next.min[axis]&&frame<next.min[axis]+next.size[axis]
  const length=bar(scale,Math.min(w*.23,117)||85,grid.step)
  const drawn=tool&&line&&line.axis===axis&&line.depth===frame?line:undefined
  useLayoutEffect(()=>{
    const image=layer.current
    if(!raw||!image||!w||!h)return
    const {width,height,image:data}=section(level,axis,frame,raw,black,white)
    image.getContext('2d')?.putImageData(new ImageData(data,width,height),0,0)
  },[raw,black,white,frame,level,axis,w,h])
  function zoom(ratio:number,x=w/2,y=h/2,dx=0,dy=0){
    move(c=>{
      const z=clamp(c.zoom*ratio,1,10)
      const ds=1/(base*z)-1/(base*c.zoom)
      const bx=Math.max(0,cols/2-w/(2*base*z)),by=Math.max(0,rows*ratioY/2-h/(2*base*z))
      return {zoom:z,x:clamp(c.x+dx/(base*z)+(x-w/2)*ds,-bx,bx),y:clamp(c.y+dy/(base*z)+(y-h/2)*ds,-by,by)}
    })
  }
  function select(x:number,y:number){
    if(x<x0||y<y0||x>=x0+cols*scale||y>=y0+rows*scaleY)return
    const target=p.slice() as Vector,q=xy(x,y)
    target[i]=q.x;target[j]=q.y
    setPoint(target)
  }
  useWheel(root,e=>{
    if(!e.deltaY)return
    const r=root.current!.getBoundingClientRect()
    if(e.ctrlKey||e.altKey||e.metaKey)zoom(Math.exp(-.002*clamp(e.deltaY,-140,140)),e.clientX-r.left,e.clientY-r.top)
    else step(Math.sign(e.deltaY)*(e.shiftKey?5:1))
  })
  const gestures=useGestures({
    down:({x,y,shift})=>{
      if(!tool||shift)return
      const a=xy(x,y)
      draw({...a,a:a.x,b:a.y,axis,depth:frame})
    },
    tap:({x,y})=>{if(!tool)select(x,y)},
    drag:({x,y,dx,dy,pan,ratio})=>{
      if(pan||camera.zoom>1&&!tool)zoom(ratio,x,y,dx,dy)
      else if(tool)draw(l=>l&&({...l,...xy(x,y)}))
      else select(x,y)
    }
  })
  return <section className="gb-section gb-slices">
    <div className="gb-sub">
      <b>연속 단면 · {planeNames[axis]}</b>
      <button title={measureAllowed?'두 점 사이 거리 · 드래그':'깊이 간격 미확정 · XY에서만 측정할 수 있습니다'} disabled={!measureAllowed} aria-pressed={tool} onClick={()=>{measure(!ruler);draw(undefined)}}><Ruler/>거리</button>
      <button title="확대 시 픽셀 사이 밝기 보간" aria-pressed={smooth} onClick={interpolate}>보간</button>
      <div className="gb-gap"/>
      <button title="단면 축소" disabled={camera.zoom<=1} onClick={()=>zoom(.8)}><Minus/></button>
      <button title="단면 맞춤" onClick={()=>move(home)}><Maximize/></button>
      <button title="단면 확대" disabled={camera.zoom>=10} onClick={()=>zoom(1.25)}><Plus/></button>
    </div>
    <div ref={root} className={'gb-field gb-plane'+(tool?' ruler':camera.zoom>1?' pan':'')}
      role="group" aria-label={human(level)?'인체 조직 단면':'전자현미경 단면'} tabIndex={0} {...gestures}
      onKeyDown={e=>{
        if(e.key==='+'||e.key==='-')zoom(e.key==='+'?1.25:.8)
        else if(e.key==='Home')depth(0)
        else if(e.key==='End')depth(last)
        else if(e.key==='ArrowLeft'||e.key==='ArrowUp')step(-1)
        else if(e.key==='ArrowRight'||e.key==='ArrowDown')step(1)
        else return
        e.preventDefault()
      }}>
      <canvas aria-label="원자료의 직교 단면" ref={layer} width={cols} height={rows}
        style={{imageRendering:smooth?'auto':'pixelated',left:x0,top:y0,width:cols*scale,height:rows*scaleY}}/>
      {raw&&<>
        <svg width={w} height={h} className="gb-overlay" aria-hidden="true">
          {contour&&<path d={contour} vectorEffect="non-scaling-stroke" className="td-contour"
            transform={'translate('+x0+' '+y0+') scale('+scale+' '+scaleY+')'}/>}
          {marks&&within&&<rect className="gb-roi" x={px(next.min[i])} y={py(next.min[j])}
            width={next.size[i]*scale} height={next.size[j]*scaleY}/>}
          {marks&&<path transform={'translate('+px(p[i])+' '+py(p[j])+')'} d="M-23 0h17M6 0h17M0-23v17M0 6v17" className="gb-target"/>}
          {drawn&&<g className="gb-ruler">
            <line x1={px(drawn.a)} y1={py(drawn.b)} x2={px(drawn.x)} y2={py(drawn.y)}/>
            <circle cx={px(drawn.a)} cy={py(drawn.b)} r={2.7}/>
            <circle cx={px(drawn.x)} cy={py(drawn.y)} r={2.7}/>
          </g>}
        </svg>
        <div className="gb-scale"><i style={{width:length.length}}/>{length.label}</div>
        <div className="gb-float">{tool?(drawn?sizeText(Math.hypot(grid.step*(drawn.x-drawn.a),stepY*(drawn.y-drawn.b))):'드래그로 측정'):
          level==='tubule'&&axis===2?'Z · '+(frame+1)+'번 단면':'XYZ'[axis]+' = '+sizeText(frame*spacing(level,axis))}</div>
      </>}
      {fail?<button className="gb-retry" onClick={e=>{e.stopPropagation();retry()}}>단면 다시 받기</button>:
        !raw&&<div className="ha-wait">원자료 읽는 중　{Math.round(progress*100)}%</div>}
    </div>
    <div className="gb-sub gb-track">
      <button title={running?'연속 재생 정지':'연속 재생'} disabled={!raw} onClick={play} aria-pressed={running}>{running?<Pause/>:<Play/>}</button>
      <button title="이전 단면" onClick={()=>step(-1)} disabled={!frame}><ChevronLeft/></button>
      <input type="range" min={0} max={last} value={frame} onChange={e=>depth(+e.target.value)} aria-label={human(level)?'조직 단면 깊이':'전자현미경 깊이'}/>
      <button title="다음 단면" onClick={()=>step(1)} disabled={frame===last}><ChevronRight/></button>
      <output>{frame+1} / {last+1}</output>
    </div>
  </section>
}
