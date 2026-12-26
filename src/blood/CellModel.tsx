import {useEffect,useRef,useState} from 'react'
import {Box,Crosshair,Focus,Layers,Minus,Plus,RotateCcw,ScanLine,SplitSquareHorizontal,SquareDashed} from 'lucide-react'
import {directory,poster} from './directory'
import type {Family} from './samples'
import type {Plane} from './study'
import {orbit,type Scene} from './scene'
import Wipe from './Wipe'
import {profiles} from './geometry'

const names=['세포질','핵','과립','공포']
function available(k:Family){
  return 1+(k!=='platelet'?2:0)+(k!=='erythroblast'?4:0)+(k==='monocyte'?8:0)
}
const fraction=(n:number)=>(n>0?'+':'')+n
type Props={kind:Family;plane:Plane|null;adjust:(p:Plane)=>void}

export default function CellModel({kind,plane,adjust}:Props){
  const root=useRef<HTMLDivElement>(null),scene=useRef<Scene|null>(null)
  const [state,status]=useState<'loading'|'ready'|'failed'>('loading')
  const [wipe,compare]=useState(false)
  const [part,show]=useState(0),[opacity,coat]=useState(.105),[zoom,setZoom]=useState(1)
  const [selected,pick]=useState({id:0,pinned:false})
  const [away,back]=useState(false),[empty,voids]=useState(false)
  const full=available(kind),mask=part||full
  const {ko}=directory[kind]
  useEffect(()=>{
    const nodes=Array.from(root.current!.querySelectorAll('canvas'),canvas=>({
      canvas,marker:canvas.parentElement!.querySelector<HTMLElement>('.bf-target')!
    }))
    try{
      scene.current=orbit(nodes,kind,{mask,plane,opacity},{
        error:()=>status('failed'),change:setZoom,
        status:(id,pinned)=>pick({id,pinned}),
        loaded:(a,e)=>{status('ready');back(a);voids(e)}
      })
    }catch{status('failed')}
    return ()=>{scene.current?.dispose();scene.current=null}
  },[kind,!!plane])
  useEffect(()=>{scene.current?.configure({mask,plane,opacity})},[mask,opacity,plane])
  function reset(){
    show(0);coat(.105)
    scene.current?.reset()
  }
  const ready=state==='ready'
  return <div ref={root} className={'bf-spatial'+(plane?' split':'')} data-cell={kind}>
    <div className="bf-axis-panels">
      {(plane?[0,1]:[0]).map(i=><section key={i} className="bf-pane">
        <div className="bf-caption">
          {i?<ScanLine/>:<Box/>}<strong>{i?'같은 위치의 단면':'교육용 3D'}</strong>
          <small>{i&&plane?plane.axis+' · '+fraction(plane.tilt)+'°':ko+' 01'}</small>
          <div/>
          {!plane&&<button title="정면에서 사진과 3D를 같은 크기로 대조" disabled={!ready} aria-label="도말 비교선"
            aria-pressed={wipe} onClick={()=>{if(!wipe)scene.current?.align();compare(!wipe)}}><SplitSquareHorizontal/>비교선</button>}
          {i?<button title="단면 확대 초기화" onClick={()=>scene.current?.fitSlice()}>맞춤</button>:
            <button disabled={wipe} onClick={()=>scene.current?.align()} title="기준 방향으로 정렬"><Focus/>{plane?'절단면 정렬':'정면'}</button>}
        </div>
        <div className={'bf-render'+(i?' paper':'')}>
          {!i&&!ready&&<img src={poster(kind)} alt={ko+' 모형 미리보기'}/>}
          <canvas tabIndex={wipe?-1:0} data-panel={i?'slice':'solid'} aria-label={ko+(i?' 단면 위치 선택':' 3D 모형 회전')}/>
          <span className="bf-target" hidden><Crosshair/></span>
          {wipe&&!plane&&ready&&<Wipe kind={kind} close={()=>compare(false)}/>}
          {!ready&&<div className="bf-message" role="status">{state==='loading'?'세포 모형 계산 중…':'입체 보기를 열지 못했습니다. WebAssembly 지원을 확인하세요.'}</div>}
          {ready&&!!i&&empty&&<div className="bf-message">이 깊이에서 선택한 구조와 만나지 않습니다.</div>}
          {ready&&!i&&away&&<button className="bf-message" onClick={()=>scene.current?.align()}>절단면이 보이도록 돌리기</button>}
        </div>
        <div className="bf-local">
          {wipe?<><span>선을 끌어 윤곽 대조</span><i/><button onClick={()=>compare(false)}>회전으로 복귀</button></>:<>
          {i?<span>클릭으로 위치 대조</span>:<>
            <button aria-label="세포 왼쪽 회전" onClick={()=>scene.current?.turn(-.26,0)}><RotateCcw/></button>
            <button aria-label="세포 자세 초기화" onClick={reset}>초기화</button>
          </>}
          <i/>
          <button aria-label={i?'단면 축소':'세포 축소'} onClick={()=>scene.current?.zoom(.8,i)}><Minus/></button>
          {!i&&<output>{Math.round(zoom*100)}%</output>}
          <button aria-label={i?'단면 확대':'세포 확대'} onClick={()=>scene.current?.zoom(1.25,i)}><Plus/></button>
          {!i&&<button aria-label="세포 오른쪽 회전" onClick={()=>scene.current?.turn(.26,0)}><RotateCcw style={{transform:'scaleX(-1)'}}/></button>}
          </>}
        </div>
      </section>)}
    </div>
    <div className="bf-model-tools">
      <div className="bf-part-row">
        <button aria-pressed={!part} onClick={()=>show(0)}><Layers/>전체</button>
        {names.map((name,i)=>full&(1<<i)?<button key={i} aria-pressed={part===1<<i} onClick={()=>show(part===1<<i?0:1<<i)}>
          <i style={{background:'#'+(i===3?'c7d2e5':profiles[kind].tint[i].toString(16))}}/>{name}
        </button>:null)}
        {!plane&&<label>불투명도<input type="range" aria-label="세포질 불투명도" min={0} max={1} step={.005} value={opacity} disabled={!!part} onChange={e=>coat(+e.target.value)}/></label>}
        {selected.id>0&&<button className="bf-readout" title="선택 지우기" onClick={()=>scene.current?.clear()}><Crosshair/>{names[selected.id-1]}{selected.pinned?' · 고정':''}</button>}
      </div>
      {plane&&<div className="bf-plane-row"><SquareDashed/>
        {(['X','Y','Z'] as const).map(axis=><button aria-pressed={plane.axis===axis} key={axis}
          onClick={()=>adjust({depth:plane.depth,tilt:0,axis})}>{axis}</button>)}
        <label>깊이<input type="range" min={-100} max={100} aria-label="세포 절단 깊이" value={plane.depth}
          onChange={e=>adjust({...plane,depth:+e.target.value})}/><output>{fraction(plane.depth)}%</output></label>
        <label>각도<input type="range" min={-80} max={80} aria-label="세포 절단 각도" value={plane.tilt}
          onChange={e=>adjust({...plane,tilt:+e.target.value})}/><output>{fraction(plane.tilt)}°</output></label>
        <button aria-label="중앙 단면 복원" onClick={()=>adjust({axis:plane.axis,tilt:0,depth:0})}><RotateCcw/></button>
      </div>}
    </div>
  </div>
}
