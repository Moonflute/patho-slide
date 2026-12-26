import {useEffect,useRef,useState} from 'react'
import {ArrowRight,BookOpenText,Check,ChevronDown,ChevronLeft,ChevronRight,CircleHelp,ExternalLink,RotateCcw} from 'lucide-react'
import type {Investigation} from './investigations'
import {nextFor,progress,rememberChoice,type Result} from './score'
import type {Workup} from './workups'
import type {Pair} from './studies'
import {imageInfo} from './media'
import {isReference} from './observations'
import './guided.css'

type LoadStep=(pair:Pair)=>void
type Props={id:Investigation;exam:Workup;stage:number;show:LoadStep}
export function useGuide(id:Investigation|undefined,exam:Workup|undefined){
  const [log,record]=useState(()=>id&&exam?progress(id,exam.steps.length):[])
  const [answers,set]=useState<Record<number,number>>({})
  const [failed,error]=useState(false)
  const [report,open]=useState(false)
  function choose(stage:number,value:number){
    if(!id||!exam)return
    set(old=>({...old,[stage]:value}))
    if(value<0)return
    const next=log.slice()
    next[stage]=value===exam.steps[stage].answer?'passed':'review'
    error(!rememberChoice(id,next))
    record(next)
  }
  return {log,answers,choose,failed,report,open}
}
type Guide=ReturnType<typeof useGuide>
export function StepBar({exam,stage,show,log}:{exam:Workup;stage:number;show:LoadStep;log:Result[]}){
  return <nav className="ig-nav" aria-label="검사 판독 순서">
    <div className="ig-mobile">
      <button aria-label="앞 단계" disabled={stage<=0} onClick={()=>show(exam.steps[stage-1].pair)}><ChevronLeft/></button>
      <select aria-label="판독 단계" value={stage} onChange={e=>show(exam.steps[Number(e.target.value)].pair)}>
        {stage<0&&<option value={-1} disabled>자유 비교</option>}
        {exam.steps.map((s,i)=><option key={i} value={i}>{i+1} / {exam.steps.length}　{s.label}{log[i]==='passed'?' · 정답':log[i]==='review'?' · 복습':''}</option>)}
      </select>
      <button aria-label="뒤 단계" disabled={stage>=exam.steps.length-1} onClick={()=>show(exam.steps[stage+1].pair)}><ChevronRight/></button>
    </div>
    {exam.steps.map((s,i)=><button key={i} aria-current={i===stage?'step':undefined} data-state={log[i]} onClick={()=>show(s.pair)}>
      {log[i]==='passed'?<Check aria-label="정답"/>:log[i]==='review'?<CircleHelp aria-label="다시 풀기"/>:<b>{i+1}</b>}
      {s.label}
    </button>)}
  </nav>
}

export function Checkpoint({exam,stage,show,guide}:{exam:Workup;stage:number;show:LoadStep;guide:Guide}){
  const item=exam.steps[stage]
  const box=useRef<HTMLDivElement>(null)
  const {answers,log,choose,failed}=guide
  const pick=answers[stage]??-1
  const answered=pick>=0
  const next=nextFor(log,stage)
  const target=next??(log[stage]==='review'?stage:stage+1<exam.steps.length?stage+1:undefined)
  const revise=target!==undefined&&log[target]==='review'
  const [clicked,respond]=useState(false)
  useEffect(()=>{
    if(!clicked)return
    box.current?.scrollIntoView({block:'nearest'})
    respond(false)
  },[clicked])
  return <div className="ig-question" ref={box}>
    <div className="ig-label"><b>판독 질문 {stage+1} / {exam.steps.length}</b>
      <span>{log.filter(s=>s==='passed').length}개 맞힘{log.includes('review')?' · 복습 '+log.filter(s=>s==='review').length+'개':''}</span>
    </div>
    <strong className="ig-reminder" aria-hidden>{item.prompt}</strong>
    <div className="ig-answers" role="group" aria-label={item.prompt}>
      {item.choices.map((c,i)=><button key={i} disabled={answered}
        data-result={!answered?'':i===item.answer?'correct':i===pick?'miss':''}
        onClick={()=>{choose(stage,i);respond(true)}}>
        <b>{answered&&i===item.answer?<Check aria-label="정답"/>:i+1}</b>
        <span>{c}</span>{i===pick&&<small>내 선택</small>}
      </button>)}
    </div>
    {answered&&<div className="ig-reason" role="status">
      <div><strong>{pick===item.answer?'맞았습니다.':'정답은 '+(item.answer+1)+'번입니다.'}</strong> {item.reason}</div>
      <div className="rb-buttons">
        <button onClick={()=>choose(stage,-1)}><RotateCcw/>다시 풀기</button>
        {target!==undefined&&target!==stage?<button className="ig-next" onClick={()=>{
          if(revise)choose(target,-1)
          show(exam.steps[target].pair)
        }}>{revise?'복습':'다음'} · {exam.steps[target].label}<ArrowRight/></button>:
          <button className="ig-next" onClick={()=>guide.open(true)}><BookOpenText/>원문 결과와 대조</button>}
      </div>
    </div>}
    {failed&&<span role="status">이 기기에 풀이 결과를 저장할 수 없습니다.</span>}
  </div>
}

export function Report({exam,stage,show,guide,id}:Props&{guide:Guide}){
  const area=useRef<HTMLDivElement>(null)
  const {open,report,log,choose}=guide
  const first=exam.fields[0]
  const source=isReference(first)?null:imageInfo[first]
  const retry=log.indexOf('review')
  useEffect(()=>{
    if(report)area.current?.scrollIntoView({block:'nearest'})
  },[report])
  return <div className="ig-report" ref={area}>
    <button className="ig-toggle" aria-expanded={report} onClick={()=>open(!report)}>
      {report?<ChevronDown/>:<ChevronRight/>}<BookOpenText/>원문 결과 · 대조군 · 해석 한계
    </button>
    {report&&<>
      <dl className="rb-notes">
        <div><dt>원문 보고</dt><dd>{exam.why}</dd></div>
        <div><dt>대조와 품질</dt><dd>{exam.control}</dd></div>
        <div><dt>해석 한계</dt><dd>{exam.limit}</dd></div>
      </dl>
      <div className="rb-links">
        {source&&<a target="_blank" rel="noreferrer" href={'https://pmc.ncbi.nlm.nih.gov/articles/PMC'+source[2]+'/'}>{source[3]} 외 · 원문<ExternalLink/></a>}
        <a href={'https://doi.org/'+exam.ref[1]} target="_blank" rel="noreferrer">{exam.ref[0]}<ExternalLink/></a>
        {retry>=0&&<button data-exam={id} onClick={()=>{
          choose(retry,-1)
          show(exam.steps[retry].pair)
        }}>복습 · {exam.steps[retry].label}<ChevronRight/></button>}
        {stage<0&&<button onClick={()=>show(exam.steps[0].pair)}>판독 질문으로</button>}
      </div>
    </>}
  </div>
}
