import {useEffect,useRef,useState,type CSSProperties} from 'react'
import {ChevronLeft,ChevronRight,ExternalLink,Pause,Play} from 'lucide-react'
import {Zoom} from './Controls'
import type {OutlineTable} from './assembly'
import {annotate} from './legend'
import {surface,type Surface} from './surface'
import {cellView,pathway,type Diagram} from './scene'
import {routes,stories} from './pathways'
import type {Pdb} from './structures'
import './pathway.css'

let outlines:OutlineTable|undefined
async function components(signal:AbortSignal){
  if(outlines)return outlines
  const res=await fetch('./specimens/pathways.vol',{signal})
  if(!res.ok||!res.body)throw Error('Outlines unavailable')
  const input:OutlineTable=await new Response(res.body.pipeThrough(new DecompressionStream('deflate'))).json()
  signal.throwIfAborted()
  if(input.p53?.length!==837||input.egfr?.length!==1322)throw Error('Unrecognized protein outlines')
  outlines=input
  return input
}

type Props={id:Pdb;step:number;alternate:boolean;link:(next:string)=>void}
const nearest=(t:number)=>Math.max(0,Math.min(3,Math.floor(t+.5)))
export default function Pathway({id,step,alternate,link}:Props){
  const key=routes[id],story=stories[key]
  const canvas=useRef<HTMLCanvasElement>(null),range=useRef<HTMLInputElement>(null)
  const camera=useRef<Surface|null>(null)
  const now=useRef(step),variant=useRef(alternate),mark=useRef(-1),labels=useRef(true)
  const [frame,setFrame]=useState(step),[alt,setAlt]=useState(alternate)
  const [playing,play]=useState(false),[names,show]=useState(true)
  const [zoom,setZoom]=useState(1),[selected,select]=useState('')
  const [ready,setReady]=useState(false),[error,fail]=useState(false),[retry,again]=useState(0)
  const [done,setDone]=useState(step===3)
  const [question,reveal]=useState(false)
  const current=story.steps[frame]
  const save=(t:number)=>{
    setDone(t>=3)
    link('pathway/'+(nearest(t)+1)+(variant.current?'/variant':''))
  }
  function draw(t:number,quick=false){
    now.current=t
    const i=nearest(t)
    setFrame(i)
    if(range.current){
      range.current.value=String(Math.round(t*100))
      range.current.style.setProperty('--pct',t/3*100+'%')
      range.current.setAttribute('aria-valuetext',story.steps[i][0])
    }
    camera.current?.scene([pathway(key,t,variant.current)],quick)
  }
  function clear(){mark.current=-1;select('')}
  function go(t:number,condition=variant.current,quick=false){
    play(false)
    clear()
    variant.current=condition
    setAlt(condition)
    draw(t,quick)
    save(t)
  }
  useEffect(()=>{
    const controller=new AbortController(),{signal}=controller
    const el=canvas.current!
    let hits:ReturnType<typeof annotate>=[]
    let diagram:Diagram|undefined
    components(signal).then(table=>{
      if(signal.aborted)return
      const aspect=el.clientWidth/Math.max(1,el.clientHeight)
      camera.current=surface([el],[pathway(key,now.current,variant.current)],cellView(aspect),{
        components:table,zoom:setZoom,
        failure:()=>{play(false);fail(true)},
        shown:()=>setReady(true),
        overlay(ctx,cam,_,__,data){
          diagram=data as Diagram
          hits=annotate(ctx,cam,diagram,mark.current,labels.current)
          el.dataset.time=diagram.time.toFixed(3)
          el.dataset.condition=diagram.variant?'alternate':'reference'
          el.dataset.stage=String(nearest(diagram.time)+1)
        },
        overlayHit:(x,y)=>hits.find(a=>a&&Math.abs(x-a.cx)<a.rx&&Math.abs(y-a.cy)<a.ry)?.i,
        pick(_,i){
          if(!diagram)return
          play(false)
          save(diagram.time)
          const label=diagram.labels[i]
          if(!label||i===mark.current)clear()
          else{mark.current=i;select(label.title+' · '+label.note)}
          if(diagram.time!==now.current)draw(diagram.time)
          else camera.current?.label()
        },
      })
    }).catch(()=>{if(!signal.aborted)fail(true)})
    return ()=>{controller.abort();camera.current?.dispose();camera.current=null}
  },[key,retry])
  useEffect(()=>{
    if(!playing)return
    const start=performance.now(),from=now.current>=3?0:now.current
    let previous=-Infinity,handle=0
    function tick(t:number){
      if(t-previous>=29){
        previous=t
        const position=Math.min(3,from+Math.max(0,t-start)/3330)
        draw(position,position<3)
        if(position>=3){
          play(false);save(3);return
        }
      }
      handle=requestAnimationFrame(tick)
    }
    function visibility(){
      if(document.hidden){play(false);save(now.current)}
    }
    document.addEventListener('visibilitychange',visibility)
    handle=requestAnimationFrame(tick)
    return ()=>{document.removeEventListener('visibilitychange',visibility);cancelAnimationFrame(handle)}
  },[playing])
  function toggle(){
    if(playing){draw(now.current);save(now.current)}
    else{clear();setDone(false)}
    play(!playing)
  }
  return <>
    <div className="ma-grid mc-grid">
      <div className="ma-left">
        <div className="mc-scenario">
          {story.compare.map((c,i)=><button key={i} aria-pressed={alt===!!i} onClick={()=>go(now.current,!!i)}>{c}</button>)}
          <label><input type="checkbox" checked={names} onChange={e=>{
            labels.current=e.target.checked;show(labels.current);camera.current?.label()
          }}/>이름표</label>
        </div>
        <div className="rb-stage mc-stage">
          <canvas tabIndex={0} ref={canvas} data-key={key} aria-label="세포 내 분자기전 3D 모식도 · 드래그나 방향키로 회전"/>
          <div className="ma-corner">{current[1]} · 모식도</div>
          <Zoom factor={zoom} zoom={f=>camera.current?.zoom(f)} reset={()=>camera.current?.reset()}/>
          {error?<div className="mc-load" role="alert">모식도를 불러오지 못했습니다. <button onClick={()=>{fail(false);again(i=>i+1)}}>다시 읽기</button></div>:
            !ready&&<span role="status">구조 준비 중…</span>}
        </div>
        <div className="mc-motion rb-motion">
          <button disabled={!ready||error} onClick={toggle} aria-label={playing?'기전 일시 정지':'기전 재생'}>
            {playing?<Pause/>:<Play/>}{playing?'정지':done?'다시':'재생'}
          </button>
          <button aria-label="이전 단계" disabled={frame===0} onClick={()=>go(frame-1)}><ChevronLeft/></button>
          <input ref={range} type="range" min={0} max={300} step={1} defaultValue={step*100}
            style={{'--pct':step/3*100+'%'} as CSSProperties} aria-label="기전 진행" aria-valuetext={current[0]} onChange={e=>go(+e.target.value/100,variant.current,true)}/>
          <button aria-label="다음 단계" disabled={frame===3} onClick={()=>go(frame+1)}><ChevronRight/></button>
          <output>{frame+1} / 4</output>
        </div>
      </div>
      <aside className="ma-index">
        <div className="ma-title">신호 경로<span>단계 선택</span></div>
        {story.steps.map(([title,area],i)=><button key={title} aria-pressed={i===frame} onClick={()=>go(i)}>
          <b>{i+1}</b><strong>{title}</strong><em>{area}</em>
        </button>)}
        <div className="ma-inspect">
          <strong>{story.compare[alt?1:0]}</strong>
          <p aria-live="polite">{alt&&current[3]||current[2]}</p>
          <small>단백질이나 이름표를 누르면 해당 구조의 역할을 볼 수 있습니다.</small>
        </div>
      </aside>
    </div>
    {selected&&<p className="mc-selection">{selected}</p>}
    <p className="ma-caption">분자 크기와 이동·색 변화는 학습용입니다. 신호의 흐름을 단계별로 표시하며 실험으로 측정한 운동이나 변이의 입체구조를 재현하지 않습니다.</p>
    <section className="mc-review">
      <button aria-expanded={question} onClick={()=>reveal(!question)}>
        <ChevronRight/>{story.question}<span>{question?'해설 접기':'해설 보기'}</span>
      </button>
      {question&&<p>{story.answer}</p>}
      <div>기능 자료
        {story.sources.map(([name,accession])=><a key={accession} href={'https://www.uniprot.org/uniprotkb/'+accession+'/entry'}
          target="_blank" rel="noreferrer">{name} <ExternalLink/></a>)}
        <a href="./specimens/sculpt.html#pathway" target="_blank" rel="noreferrer">구조 출처 <ExternalLink/></a>
      </div>
    </section>
  </>
}
