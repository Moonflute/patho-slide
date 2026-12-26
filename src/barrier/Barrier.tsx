import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowRight,Box,ChevronLeft,ChevronRight,Copy,Crosshair,Eye,EyeOff,FlaskConical,Microscope,RotateCcw} from 'lucide-react'
import {clamp} from '../molecular/camera'
import {grids,type Level,type Vector} from './volumes'
import {type Model,type Axis} from './raster'
import {entry,lessons,locate,physical,planeNames,sequence,sizeText,valid,viewPath} from './study'
import {useGrid,type Cache} from './useGrid'
import {Slice} from './Slice'
import {Surface} from './Surface'
import './barrier.css'

type Props={link:(path:string)=>void;go:(path:string)=>void;slug?:string;start?:string}
type Visit={nm:Vector;message:string;path:string;tab:string}
const windows=[
  {name:'표준',black:18,white:161},
  {name:'고대비',black:45,white:151},
  {name:'전체 0–255',black:0,white:255}
]
const axes:Axis[]=[2,1,0]
function Workspace({level,start,link,go,cache,via,save}:Props&{
  level:Level;cache:Cache;via?:Visit;save:(v:Visit)=>void
}){
  const opening=entry(level,start)
  const [axis,select]=useState(opening.axis)
  const [nm,anchor]=useState(via?.nm??physical(level,opening.p))
  const p=locate(level,nm)??opening.p
  const grid=grids[level],lesson=lessons[level],n=lesson.sites.length
  const [tab,show]=useState(via?.tab??'image')
  const [focus,reframe]=useState(0),[smooth,interpolate]=useState(true)
  const [at,mark]=useState(-1),[blind,hide]=useState(false)
  const landmark=lesson.sites[at]
  const [tone,windowing]=useState(0),[threshold,tune]=useState(lesson.density)
  const [cut,clip]=useState(false),[reverse,flip]=useState(false),[block,fill]=useState(false)
  const [marks,outline]=useState(true),[running,play]=useState(false)
  const [version,reload]=useState(0)
  const data=useGrid(level,cache,version)
  const [notice,report]=useState(via?.message||'')
  const {black,white}=windows[tone]
  const slice=cut?p[axis]:0
  const model=useMemo(()=>({level,axis,slice,cut,reverse,block,threshold,black,white}),
    [level,axis,slice,cut,reverse,block,threshold,black,white])
  const change=({cut,reverse,block}:Partial<Model>)=>{
    if(cut!==undefined)clip(cut)
    if(reverse!==undefined)flip(reverse)
    if(block!==undefined)fill(block)
  }
  const max=grid.dims[axis]-1
  function point(v:Vector){
    play(false);mark(-1);report('')
    anchor(physical(level,v))
  }
  function depth(d:number){
    const q=p.slice() as Vector
    q[axis]=clamp(d,0,max)
    point(q)
  }
  useEffect(()=>{
    if(!running)return
    const timer=setInterval(()=>{
      if(document.hidden)return
      anchor(current=>{
        const q=locate(level,current)!
        q[axis]=(q[axis]+1)%(max+1)
        return physical(level,q)
      })
    },106)
    return ()=>clearInterval(timer)
  },[running,level,max,axis])
  useEffect(()=>{
    if(!notice)return
    const timer=setTimeout(()=>report(''),5400)
    return ()=>clearTimeout(timer)
  },[notice])
  function visit(to:Level){
    if(to===level)return
    const inView=locate(to,nm)
    const path=inView?viewPath(to,axis,inView):'barrier/'+to
    save({path,tab,nm:inView?nm:physical(to,entry(to).p),
      message:inView?'같은 위치에서 가장 가까운 원자료 격자를 표시합니다.':'선택점이 새 시야 밖에 있어 기본 위치로 이동했습니다.'})
    link(path)
  }
  function guide(i:number){
    play(false);report('');mark(i);outline(true)
    const site=lesson.sites[i]
    if(!site)return
    reframe(v=>v+1);select(site.axis);anchor(physical(level,site.at))
  }
  async function copy(){
    const url=new URL(document.location.href)
    url.hash='anatomy/'+viewPath(level,axis,p)
    try{await navigator.clipboard.writeText(url.href);report('단면 위치 링크를 복사했습니다.')}
    catch{window.prompt('단면 위치 링크',url.href)}
  }
  const retry=()=>reload(v=>v+1)
  return <div className="gb-work" data-level={level} data-tab={tab} data-location={[axis,...p].join('-')}>
    <header className="gb-head">
      <div><h3>사구체 여과장벽</h3><span>생쥐 · FIB-SEM</span></div>
      <nav aria-label="전자현미경 시야">
        {sequence.map(id=><button key={id} aria-pressed={id===level}
          title={lessons[id].name+' · 격자 간격 '+grids[id].step+' nm · '+(grids[id].bytes/1e6).toFixed(1)+' MB'}
          onClick={()=>visit(id)}>
          {lessons[id].name}<small>{grids[id].step} nm</small>
        </button>)}
      </nav>
      <div className="gb-gap"/>
      <button title="십자선과 다음 시야 범위" aria-pressed={marks} onClick={()=>outline(!marks)}><Crosshair/><span>표시</span></button>
      <button title="단면 위치 링크 복사" onClick={copy}><Copy/><span>위치 복사</span></button>
    </header>
    <div className="gb-fields">
      <Slice key={level+'-'+axis+'-'+focus} smooth={smooth} interpolate={()=>interpolate(!smooth)} level={level} p={p} setPoint={point} axis={axis}
        step={delta=>depth(p[axis]+delta)} depth={depth} running={running}
        play={()=>{mark(-1);play(!running)}} black={black} white={white}
        raw={data.raw} progress={data.progress} fail={data.error==='volume'} retry={retry} marks={marks}/>
      <Surface grid={data} p={p} setPoint={point} model={model} change={change}
        marks={marks} playing={running} retry={retry}/>
      {notice&&<div className="gb-notice" role="status">{notice}</div>}
    </div>
    {cut&&tab==='model'&&<div className="gb-mobile-depth gb-sub">
      <select aria-label="3D 절단 방향" value={axis} onChange={e=>{select(+e.target.value as Axis);play(false);mark(-1)}}>
        {axes.map(d=><option key={d} value={d}>{planeNames[d]}</option>)}
      </select>
      <input type="range" min={0} max={max} value={p[axis]} onChange={e=>depth(+e.target.value)} aria-label="3D 절단 깊이"/>
      <output>{p[axis]+1} / {max+1}</output>
    </div>}
    <div className="gb-controls">
      <div>
        {axes.map(d=><button key={d} aria-pressed={axis===d} onClick={()=>{select(d);play(false);mark(-1)}}>{planeNames[d]}</button>)}
        <label className="gb-window"><span>명암</span>
          <select aria-label="단면 명암" value={tone} onChange={e=>windowing(+e.target.value)}>
            {windows.map(({name},i)=><option key={name} value={i}>{name}</option>)}
          </select>
        </label>
        <small>{sizeText(grid.dims[0]*grid.step)} × {sizeText(grid.dims[1]*grid.step)} × {sizeText(grid.dims[2]*grid.step)}</small>
      </div>
      <div>
        <label>표면 기준 <input type="range" min={63} max={152} aria-label="표면 밝기 기준" value={threshold}
          disabled={block} onChange={e=>tune(+e.target.value)}/><output>{block?'—':threshold}</output></label>
        <button title="표면 기준 초기화" disabled={block} onClick={()=>tune(lesson.density)}><RotateCcw/></button>
        <small>드래그 회전 · 휠 확대 · 클릭 단면 이동</small>
      </div>
    </div>
    <footer className="gb-foot">
      <article>
        <div className="gb-guide">
          <b>관찰 지점</b>
          <button title="이전 관찰 지점" onClick={()=>guide(at<=0?n-1:at-1)}><ChevronLeft/></button>
          <select aria-label="여과장벽 관찰 지점" value={at} onChange={e=>guide(+e.target.value)}>
            <option value={-1}>자유 탐색 · {n}곳</option>
            {lesson.sites.map((s,i)=><option key={s.label} value={i}>{i+1}{blind?'번 지점':'　'+s.label}</option>)}
          </select>
          <button title="다음 관찰 지점" onClick={()=>guide((at+1)%n)}><ChevronRight/></button>
          <button title="설명 가리고 복습" aria-pressed={blind} onClick={()=>{hide(!blind);if(!landmark)guide(0)}}>
            {blind?<Eye/>:<EyeOff/>}{blind?'해설':'가리기'}
          </button>
          {landmark&&!blind&&<small>{landmark.term}</small>}
        </div>
        <p>{!landmark?lesson.intro:blind?landmark.question:landmark.read}</p>
      </article>
      <aside>
        <b>사람 신장과 비교 <span>별도 표본</span></b>
        <div>
          <button onClick={()=>link('kidney')}><Box/>신장 해부</button>
          <button onClick={()=>go('slide/kidney')}><Microscope/>H&amp;E</button>
          <button onClick={()=>go('atlas/stain/membrane')}><FlaskConical/>기저막</button>
          <button onClick={()=>go('atlas/stain/crescent')}>반월체<ArrowRight/></button>
        </div>
      </aside>
    </footer>
    <nav className="gb-tabs" aria-label="관찰 화면">
      {['image','model','clinical'].map((mode,i)=><button key={mode} aria-pressed={tab===mode} onClick={()=>{play(false);show(mode)}}>
        {['2D 단면','3D 재구성','비교 학습'][i]}
      </button>)}
    </nav>
  </div>
}
export default function Barrier(props:Props){
  const cache=useRef<Cache>({})
  const via=useRef<Visit|undefined>(undefined)
  const level=valid(props.slug)
  const path='barrier/'+level+(props.start?'/'+props.start:'')
  return <Workspace key={path} {...props} cache={cache.current} level={level}
    via={via.current?.path===path?via.current:undefined} save={v=>{via.current=v}}/>
}
