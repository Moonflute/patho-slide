import {lazy,Suspense,useEffect,useMemo,useRef,useState} from 'react'
import {ArrowRight,Box,Copy,Crosshair,FlaskConical,Microscope,RotateCcw,Scan} from 'lucide-react'
import {clamp} from '../molecular/camera'
import type {Vector} from '../barrier/fields'
import type {Model,Axis} from '../barrier/raster'
import {planeNames,sizeText} from '../barrier/study'
import {type Cache,useGrid} from '../barrier/useGrid'
import {FieldGuide} from '../barrier/FieldGuide'
import {Slice} from '../barrier/Slice'
import {Surface} from '../barrier/Surface'
import {describe,series} from './directory'
import {humanGrids,type Tissue} from './grids'
import {aids} from './aids'
import {atPlane,openField,readings} from './learning'
import {axes,PlaneStrip} from './PlaneStrip'
import '../barrier/barrier.css'
import './tissue.css'

const Companion=lazy(()=>import('./Companion'))
type Props={id:Tissue;start?:string;link:(s:string)=>void;go:(s:string)=>void}
type Page='image'|'model'|'clinical'
const tabs=[['image','2D 단면'],['model','3D 재구성'],['clinical','표본 비교']] as const
const limits=['표준','고대비','전체 0–255']
const modes={
  lobule:'KRT8 신호 · 녹색으로 표시',tubule:'Z 간격 미확정 · XY만 측정 가능',acinus:'영상 간격 1.3 µm · 추정 분해능 1.64 µm'
}

function Workspace({id,link,go,start,cache,companion}:Props&{cache:Cache;companion:(place:string)=>void}){
  const study=describe(id),lesson=readings[id],grid=humanGrids[id]
  const opening=openField(id,start)
  const [axis,select]=useState(opening.axis),[p,locate]=useState(opening.p)
  const [focus,reframe]=useState(0),[smooth,interpolate]=useState(true)
  const [marks,outline]=useState(true),[running,play]=useState(false)
  const [at,mark]=useState(-1),[blind,hide]=useState(false)
  const [tone,windowing]=useState(0),[threshold,tune]=useState(lesson.density)
  const [cut,clip]=useState(false),[reverse,flip]=useState(false),[block,fill]=useState(opening.block)
  const [projected,project]=useState(opening.projected),[trace,isolate]=useState(opening.trace)
  const [version,reload]=useState(0),[notice,report]=useState('')
  const [tab,show]=useState<Page>('image')
  const data=useGrid(id,cache,version)
  const [black,white]=tone===0?lesson.window:tone===1?lesson.contrast:[0,255]
  const max=grid.dims[axis]-1,slice=cut?p[axis]:0
  const model=useMemo(()=>({level:id,axis,slice,cut,reverse,block,threshold,black,white,projected,trace}),
    [id,axis,slice,cut,reverse,block,threshold,black,white,projected,trace])
  const change=({cut,reverse,block,projected,trace}:Partial<Model>)=>{
    if(cut!==undefined)clip(cut)
    if(reverse!==undefined)flip(reverse)
    if(block!==undefined)fill(block)
    if(projected!==undefined)project(projected)
    if(trace!==undefined)isolate(trace)
  }
  const retry=()=>reload(v=>v+1)
  function pause(){play(false);mark(-1);report('')}
  function point(v:Vector){pause();locate(v)}
  function depth(d:number){
    const q=p.slice() as Vector
    q[axis]=clamp(d,0,max)
    point(q)
  }
  function changeAxis(d:Axis){pause();select(d)}
  function guide(i:number){
    play(false);report('');mark(i);outline(true)
    const site=lesson.sites[i]
    if(!site)return
    reframe(v=>v+1);select(site.axis);locate(site.at)
    const [lo,size]=grid.box
    if(trace&&site.at.some((v,i)=>v<lo[i]||v>=lo[i]+size[i]))isolate(false)
    if(tab==='model'&&!cut)show('image')
  }
  useEffect(()=>{
    if(!running)return
    const timer=setInterval(()=>{
      if(document.hidden)return
      locate(current=>{
        const q=current.slice() as Vector
        q[axis]=(q[axis]+1)%(max+1)
        return q
      })
    },106)
    return ()=>clearInterval(timer)
  },[running,max,axis])
  useEffect(()=>{
    if(!notice)return
    const timer=setTimeout(()=>report(''),4000)
    return ()=>clearTimeout(timer)
  },[notice])
  const mode=block?'block':projected?'projection':trace===(id==='acinus')?'':trace?'region':'surface'
  const address=atPlane(id,axis,p,mode)
  async function copy(){
    play(false)
    const url=new URL(document.location.href)
    url.hash=address
    try{await navigator.clipboard.writeText(url.href);report('이 단면의 위치 링크를 복사했습니다.')}
    catch{window.prompt('단면 위치 링크',url.href)}
  }
  function toggle(){
    change({trace:!trace,block:false,projected:false})
    if(trace){report('전체 조직의 명암 기준 표면으로 돌아왔습니다.');return}
    guide(id==='lobule'?0:id==='tubule'?1:2)
    if(tab==='model')show('model')
    report(aids[id].note)
  }
  const disabled=block||projected||trace
  const size=grid.dims.slice(0,id==='tubule'?2:3).map((n,i)=>sizeText(n*(i===2?grid.zStep:grid.step))).join(' × ')
  return <div className="gb-work td-work" data-level={id} data-tab={tab} data-location={[axis,...p].join('-')}>
    <header className="gb-head">
      <div><h3>{study.name}</h3><span>{study.method}</span></div>
      <nav aria-label="인체 조직 선택">
        {series.map(s=><button key={s.id} aria-pressed={id===s.id} title={s.method+' · '+(humanGrids[s.id].bytes/1e6).toFixed(1)+' MB'}
          onClick={()=>id!==s.id&&link('tissue/'+s.id)}>{s.short}</button>)}
      </nav>
      {id==='acinus'&&<button className="td-stains" onClick={()=>companion(address.split('/').at(-1)!)}>
        <FlaskConical/>같은 코어 염색
      </button>}
      <div className="gb-gap"/>
      <button title="십자선과 윤곽 표시" aria-pressed={marks} onClick={()=>outline(!marks)}><Crosshair/><span>십자선</span></button>
      <button title="단면 위치 링크 복사" onClick={copy}><Copy/><span>위치 복사</span></button>
    </header>
    <div className="gb-fields">
      <Slice key={axis+'-'+focus} level={id} {...{smooth,trace,p,axis,depth,running,black,white,retry,marks}}
        step={d=>depth(p[axis]+d)} setPoint={point} interpolate={()=>interpolate(!smooth)}
        play={()=>{mark(-1);play(!running)}}
        raw={data.raw} progress={data.progress} fail={data.error==='volume'}/>
      <PlaneStrip {...{id,axis,p,changeAxis,marks,black,white}} raw={data.raw}/>
      <Surface grid={data} {...{p,model,change,marks,retry}} setPoint={point} playing={running}/>
      {notice&&<div className="gb-notice" role="status">{notice}</div>}
    </div>
    {cut&&tab==='model'&&<div className="gb-mobile-depth gb-sub">
      <select aria-label="3D 절단 방향" value={axis} onChange={e=>changeAxis(+e.target.value as Axis)}>
        {axes.map(d=><option key={d} value={d}>{planeNames[d]}</option>)}
      </select>
      <input type="range" min={0} max={max} value={p[axis]} onChange={e=>depth(+e.target.value)} aria-label="3D 절단 깊이"/>
      <output>{p[axis]+1} / {max+1}</output>
    </div>}
    <div className="gb-controls">
      <div>
        {axes.map(d=><button key={d} aria-pressed={axis===d} onClick={()=>changeAxis(d)}>{planeNames[d]}</button>)}
        <label className="gb-window"><span>명암</span>
          <select aria-label="단면 명암" value={tone} onChange={e=>windowing(+e.target.value)}>
            {limits.map((name,i)=><option key={name} value={i}>{name}</option>)}
          </select>
        </label>
        <small>{id==='tubule'?'XY · ':''}{size}</small>
      </div>
      <div>
        <button className="td-isolate" aria-pressed={trace} onClick={toggle} title={aids[id].note}>
          {aids[id].title}
        </button>
        {id==='lobule'&&<button aria-pressed={projected} title="관찰 방향에서 가장 강한 형광 신호를 표시합니다."
          onClick={()=>change({block:false,trace:false,projected:!projected})}>최대강도</button>}
        <label title={disabled?'현재 선택한 표시 모드를 끄면 표면 기준을 조절할 수 있습니다.':undefined}>표면 기준<input type="range" min={lesson.limits[0]} max={lesson.limits[1]}
          aria-label="표면 밝기 기준" value={threshold}
          disabled={disabled} onChange={e=>tune(+e.target.value)}/><output>{disabled?'—':threshold}</output></label>
        <button title="표면 기준 초기화" disabled={disabled} onClick={()=>tune(lesson.density)}><RotateCcw/></button>
        <small>{modes[id]}</small>
      </div>
    </div>
    <footer className="gb-foot">
      <FieldGuide name={study.short+' 조직'} lesson={trace?{...lesson,intro:aids[id].note}:lesson} {...{at,guide,blind,hide}}/>
      <aside>
        <b>{study.short} 표본 비교 <span>별도 표본 · 위치 대응 없음</span></b>
        <div>
          <button onClick={()=>link(study.organ)}><Box/>해부</button>
          <button onClick={()=>go('slide/'+study.scan)}><Microscope/>H&amp;E</button>
          {id==='tubule'&&<button onClick={()=>link('barrier')}><Scan/>생쥐 사구체</button>}
          {id==='acinus'?<button onClick={()=>link('series/pancreas')}>연속 절편<ArrowRight/></button>:
            <button onClick={()=>go('atlas/cases/'+(id==='lobule'?'sampling':'interstitium'))}>
              {id==='lobule'?'유방 생검':'간질 비교'}<ArrowRight/>
            </button>}
        </div>
      </aside>
    </footer>
    <nav className="gb-tabs" aria-label="관찰 화면">
      {tabs.map(([mode,label])=><button key={mode} aria-pressed={tab===mode} onClick={()=>{play(false);show(mode)}}>{label}</button>)}
    </nav>
  </div>
}
export default function TissueDesk(props:Props){
  const cache=useRef<Cache>({}),back=useRef('')
  const {id,start,link}=props
  if(id==='acinus'&&start?.split('-')[0]==='stains')return <Suspense fallback={<p>염색 사진 여는 중…</p>}>
    <Companion start={start} link={link} close={()=>link('tissue/acinus'+(back.current?'/'+back.current:''))}/>
  </Suspense>
  return <Workspace key={id+'-'+start} {...props} cache={cache.current}
    companion={place=>{back.current=place;link('tissue/acinus/stains')}}/>
}
