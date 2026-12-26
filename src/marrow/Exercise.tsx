import {useEffect,useMemo,useState} from 'react'
import {ArrowUpRight,Check,ChevronRight,RotateCcw,X} from 'lucide-react'
import {readLocal,writeLocal} from '../plane'
import {lexicon} from './atlas'
import {here,name,type Site} from './catalog'
import {eligible,fresh,graded,key,validate} from './practice'
import Microscope from './Microscope'

export default function Exercise({active,inspect}:{active:boolean;inspect:(s:Site)=>void}){
  const [log,save]=useState(()=>validate(readLocal(key,{})))
  const [turns,load]=useState(()=>fresh(log)),[index,move]=useState(0)
  const [temporary,warn]=useState(false)
  const current=turns[index],seen=Object.keys(log).length,retry=Object.values(log).filter(r=>r.retry).length
  const point=useMemo(()=>current?here(current.s):null,[current?.s])
  const score=turns.filter(t=>t.s.kind===t.guess).length
  const open=current?.guess!==undefined
  function start(review=false){
    const next=fresh(log,review)
    if(next.length){load(next);move(0)}
  }
  function judge(k:number){
    if(!current||open||!current.options.includes(k))return
    const next=graded(log,current.s,k)
    save(next);warn(!writeLocal(key,next))
    load(turns.map((t,i)=>i===index?{...t,guess:k}:t))
  }
  useEffect(()=>{
    if(!active||!current)return
    function keys(e:KeyboardEvent){
      if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return
      if(e.key==='n'&&open)move(index+1)
      else if(!open&&/^[1-5]$/.test(e.key))judge(current.options[Number(e.key)-1])
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown',keys)
    return ()=>window.removeEventListener('keydown',keys)
  })
  const progress=<p className="mr-explain">이 브라우저에서 {seen} / {eligible.length}개 관찰 · 복습 {retry}개
    {temporary&&' · 현재 회차의 기록을 저장할 수 없습니다.'}</p>
  if(!point)return <div className="bf-report mr-report">
    <h3>원자료와 일치　{score} / {turns.length}</h3>
    {progress}
    <div className="bf-pool"><button onClick={()=>start()}><RotateCcw/>새 문제</button>
      <button disabled={!retry} onClick={()=>start(true)}>다시 풀기 {retry}</button></div>
    <div className="mr-summary">
      {turns.map(({s,guess},i)=><button key={i} onClick={()=>inspect(s)}>{guess===s.kind?<Check/>:<X/>}
        <span>{i+1}. {name(s.kind)}　{guess!==s.kind&&<small>내 선택 · {name(guess!)}</small>}</span>
        <ArrowUpRight/></button>)}
    </div>
  </div>
  const {s,options,guess}=current,source=lexicon(s.kind)
  return <div className="mr-exercise">
    <div className="mr-view">
      <div className="bf-caption"><strong>골수도말 분류 연습</strong><div/><span>{index+1} / {turns.length}</span></div>
      <Microscope key={s.id} selection={point} choose={()=>{}} blind tool={false} exit={()=>{}} highlight={null} outlines={false}/>
    </div>
    <aside className="mr-training">
      <h3>표시된 세포에 가장 가까운 형태는?</h3>
      <div className="mr-options">
        {options.map((k,i)=><button key={i} aria-label={name(k)} disabled={open} onClick={()=>judge(k)}
          data-result={open?k===s.kind?'hit':k===guess?'miss':'':''}>
          <b>{i+1}</b><span>{name(k)}</span>{open&&(k===s.kind?<Check/>:k===guess?<X/>:null)}</button>)}
      </div>
      {open?<div className="mr-answer" aria-live="polite">
        <strong>{guess===s.kind?'일치':'다시 보기'} · {source.ko}</strong>
        <div className="mr-turn">
          <button onClick={()=>inspect(s)}>원래 시야<ArrowUpRight/></button>
          <button aria-pressed="true" title="다음 (N)" onClick={()=>move(index+1)}>{index+1===turns.length?'결과':'다음 문제'}<ChevronRight/></button>
        </div>
        <p>{source.look}</p>
        <p>{source.pitfall}</p>
      </div>:<>
        <p className="mr-explain">개별 판독 기록이 모두 최종 분류와 일치한 지점만 출제합니다. 주석을 남긴 연구자의 분류와 비교하는 연습입니다.</p>
        <p className="mr-explain">숫자 키로 선택하고 N으로 넘길 수 있습니다.</p>
        {index===0&&retry>0&&<button className="bf-link" onClick={()=>start(true)}><RotateCcw/>이전 오답으로 시작</button>}
      </>}
      {progress}
    </aside>
  </div>
}
