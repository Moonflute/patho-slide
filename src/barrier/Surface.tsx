import {aids} from '../sections/aids'
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {Box,Focus,Maximize,Minus,Pause,Play,Plus,Slice} from 'lucide-react'
import {clamp,identity,rotate} from '../molecular/camera'
import {bar,plane} from './study'
import {grids,human,type Vector} from './fields'
import {bounds,initialPose,orientation,project,scaleFor,type Model,type Request} from './raster'
import {useBox,useGrid,useRaster,useWheel} from './useGrid'
import {useGestures} from './gestures'

type Props={
  grid:ReturnType<typeof useGrid>;p:Vector;setPoint:(v:Vector)=>void
  model:Omit<Model,'pan'|'zoom'|'matrix'>
  marks:boolean;playing:boolean;retry:()=>void
  change:(options:Partial<Model>)=>void
}
const axisName=['X','Y','Z']
const axisColor=['#efa99a','#abe4b5','#9fcef7']
function Outline({frame,p,w,h,marks}:{frame:Request;p:Vector;w:number;h:number;marks:boolean}){
  const {level,axis,cut,slice,matrix:m}=frame
  const req={...frame,w,h}
  const [x,y]=project(req,p)
  const [a,b]=plane[axis]
  const mirrored=cut&&m[a]<-.9999&&m[3+b]>.9999
  const size=bounds(level)
  const t=bar(scaleFor(req),Math.min(115,w*.22),grids[level].step)
  return <>{marks&&<svg className="gb-overlay" width={w} height={h} aria-hidden="true">
    {cut&&<polygon className="gb-cut" points={[[0,0],[1,0],[1,1],[0,1]].map(([u,v])=>{
      const pt:Vector=[0,0,0]
      pt[axis]=slice;pt[a]=u*size[a];pt[b]=v*size[b]
      return project(req,pt).slice(0,2).join(',')
    }).join(' ')}/>}
    <path className="gb-target" transform={'translate('+x+' '+y+')'} d="M-17 0h12M5 0h12M0-17v12M0 5v12"/>
    <g transform={'translate('+(w-45)+' 44)'}>
      {[0,1,2].sort((i,j)=>m[j+6]-m[i+6]).map(d=><g key={d}>
        <line x1={0} y1={0} x2={24*m[d]} y2={24*m[3+d]} stroke={axisColor[d]} strokeWidth={1.5}/>
        <text textAnchor="middle" fill={axisColor[d]} x={34*m[d]} y={34*m[3+d]+4}>{axisName[d]}</text>
      </g>)}
    </g>
  </svg>}
  {mirrored&&<div className="gb-mirror">단면과 좌우 반전</div>}
  {level!=='tubule'&&<div className="gb-scale"><i style={{width:t.length}}/>{t.label}</div>}</>
}

export function Surface({grid,p,setPoint,model,marks,change,playing,retry}:Props){
  const {level,cut,reverse,axis,block,projected}=model
  const node=useRef<HTMLDivElement>(null)
  const {w,h}=useBox(node)
  const [pose,move]=useState(()=>initialPose(level)),[spin,play]=useState(false)
  useLayoutEffect(()=>{
    play(false)
    move(prev=>prev.zoom===1&&prev.pan[0]===0&&prev.pan[1]===0?prev:{...prev,pan:[0,0],zoom:1})
  },[model.trace])
  const spec=useMemo(()=>({...model,...pose}),[model,pose])
  const {canvas,shown,pick}=useRaster(grid,spec,w,h,spin||playing&&cut)
  const loading=!shown
  const maxPan=(zoom:number)=>Math.max(.35,zoom*.55)
  function zoom(r:number,x=w/2,y=h/2,dx=0,dy=0){
    move(prev=>{
      const z=clamp(prev.zoom*r,.45,6),s=z/prev.zoom,k=maxPan(z)
      const offset=(v:number,u:number,d:number)=>clamp(u+(v-u)*s+d,-k,k)
      return {...prev,zoom:z,pan:[offset(prev.pan[0],x/w-.5,dx/w),offset(prev.pan[1],y/h-.5,dy/h)]}
    })
  }
  function turn(x:number,y:number){move(prev=>({...prev,matrix:rotate(prev.matrix,x,y)}))}
  function face(matrix:number[]){
    play(false);move({...initialPose(level),matrix})
  }
  function reset(){
    play(false);move(initialPose(level))
  }
  useEffect(()=>{
    if(!spin||!w||!h||loading)return
    let plan=0,prev=performance.now()
    function tick(now:number){
      if(now-prev>21){
        turn(-Math.min(60,now-prev)*.00053,0)
        prev=now
      }
      plan=requestAnimationFrame(tick)
    }
    plan=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(plan)
  },[spin,w,h,loading])
  useWheel(node,e=>{
    const box=node.current!.getBoundingClientRect()
    zoom(Math.exp(-.002*clamp(e.deltaY,-140,140)),e.clientX-box.left,e.clientY-box.top)
  })
  const gestures=useGestures({
    down:()=>play(false),
    tap:({x,y})=>{
      const q=pick(x/w,y/h)
      if(q)setPoint(q)
    },
    drag:({pan,dx,dy,ratio,x,y})=>{
      if(pan)zoom(ratio,x,y,dx,dy)
      else turn(-dx*.009,dy*.009)
    }
  })
  return <section className="gb-section gb-volume">
    <div className="gb-sub">
      <b>{model.trace&&human(level)?aids[level].title+' · 추정':projected?'최대강도 투영':block?'3D 영상 블록':'3D 추정 표면'}</b>
      <button title="원자료 블록 표시" aria-pressed={block} onClick={()=>change({block:!block,projected:false,trace:false})}><Box/>블록</button>
      <button title="자동 회전" disabled={loading} onClick={()=>play(!spin)} aria-pressed={spin}>{spin?<Pause/>:<Play/>}</button>
      <div className="gb-gap"/>
      <button title="입체 축소" onClick={()=>zoom(.8)} disabled={pose.zoom<=.45}><Minus/></button>
      <button title="3D 시점 초기화" onClick={reset}><Maximize/></button>
      <button title="입체 확대" onClick={()=>zoom(1.25)} disabled={pose.zoom>=6}><Plus/></button>
    </div>
    <div ref={node} className="gb-field gb-solid" tabIndex={0} role="group" aria-label="입체 회전과 위치 선택"
      {...gestures}
      onKeyDown={e=>{
        if(e.key==='ArrowLeft'||e.key==='ArrowRight')turn(e.key==='ArrowLeft'?.12:-.12,0)
        else if(e.key==='ArrowUp'||e.key==='ArrowDown')turn(0,e.key==='ArrowUp'?-.12:.12)
        else if(e.key==='+'||e.key==='-')zoom(e.key==='+'?1.25:.8)
        else if(e.key==='Home')reset()
        else return
        play(false);e.preventDefault()
      }}>
      <canvas ref={canvas} aria-label={human(level)?'인체 조직 3D 재구성':'전자현미경 3D 재구성'}/>
      {shown&&!!w&&!!h&&<Outline frame={shown} p={p} w={w} h={h} marks={marks}/>}
      {grid.error?<button className="gb-retry" onClick={retry}>3D 다시 열기</button>:
        loading&&<div className="ha-wait">{grid.raw?'3D 준비 중…':'원자료 읽는 중…'}</div>}
      <div className="gb-float">{Math.round(pose.zoom*100)}%</div>
    </div>
    <div className="gb-sub gb-views">
      {human(level)?<>
        <button title="앞쪽에서 보기" onClick={()=>face(identity())}>앞면</button>
        <button title="옆쪽에서 보기" onClick={()=>face(rotate(identity(),Math.PI/2,0))}>옆면</button>
      </>:<>
      <button title="내강을 내려다본 시점" onClick={()=>face(rotate(identity(),-.27,1.25,-.08))}>내강 쪽</button>
      <button title="발돌기를 올려다본 시점" onClick={()=>face(rotate(identity(),.29,-1.21,-.12))}>발돌기 쪽</button>
      </>}
      <div className="gb-gap"/>
      <button title="현재 단면에서 자르기" aria-pressed={cut} onClick={()=>{
        if(!cut)change({cut:true,reverse:pose.matrix[axis+6]<0})
        else change({cut:false})
      }}><Slice/>절단</button>
      <button title="반대편을 남기고 절단" disabled={!cut} onClick={()=>{
        change({reverse:!reverse})
        face(rotate(pose.matrix,Math.PI,0))
      }}>반대편</button>
      <button title="절단면 정면 보기" aria-description="2D 단면의 가로와 세로 방향에 맞춥니다." onClick={()=>{
        change({cut:true,reverse:axis===1});face(orientation(axis,axis===1))
      }}><Focus/></button>
    </div>
  </section>
}
