import {useEffect,useRef,useState} from 'react'
import {ArrowLeft,Check,ChevronLeft,ChevronRight,ListOrdered,RotateCcw,X} from 'lucide-react'
import {findCourse,type Course} from './courses'
import {remember,type Ticket} from './progress'
import {useTour} from './context'
import './step.css'

type Move={at:number;course:Course;next:()=>void;reviewing:boolean}
function Question({course,at,next,close,answer,select,reviewing}:Move&{close:()=>void;answer?:number;select:(n:number)=>void}){
  const modal=useRef<HTMLDialogElement>(null)
  const step=course.steps[at]
  const feedback=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const el=modal.current!
    el.showModal()
    return ()=>el.close()
  },[])
  useEffect(()=>{if(answer!==undefined)feedback.current?.focus()},[answer])
  return <dialog ref={modal} className="tg-quiz" aria-labelledby="tg-question"
    onKeyDown={e=>e.stopPropagation()} onCancel={e=>{e.stopPropagation();e.preventDefault();close()}}>
    <div className="tg-quiz-head"><span>{course.name}　{at+1} / {course.steps.length}　·　{step.title}</span>
      <button aria-label="문제 닫기" onClick={close}><X/></button>
    </div>
    <div className="tg-quiz-body">
      <h2 id="tg-question">{step.question}</h2>
      <div className="tg-answers">
        {step.options.map((label,i)=><button key={i} disabled={answer!==undefined} onClick={()=>select(i)}
          data-status={answer===undefined?'':i===step.answer?'correct':answer===i?'incorrect':''}>
          <span>{i+1}</span><span>{label}</span>
          {answer!==undefined&&i===step.answer?<small><Check/>정답</small>:answer===i?<small>선택</small>:null}
        </button>)}
      </div>
      {answer!==undefined&&<div className="tg-why" tabIndex={-1} ref={feedback} role="status">
        <strong>{answer===step.answer?'맞았습니다.':'정답은 '+(step.answer+1)+'번입니다.'}</strong> {step.reason}
      </div>}
    </div>
    <div className="tg-actions">
      <button onClick={close}><ArrowLeft/>시야 다시 보기</button>
      <button className={answer!==undefined?'tg-primary':''} onClick={next}>
        {reviewing?'학습 기록으로':answer===undefined?'건너뛰기':at+1===course.steps.length?'결과 보기':'다음 단계'}<ChevronRight/>
      </button>
    </div>
  </dialog>
}

function Active({course,at}:{course:Course;at:number}){
  const {visit,leave,overview,ticket}=useTour()
  const reviewing=ticket?.origin==='review'
  const item=course.steps[at]
  const [query,ask]=useState(false)
  const [answer,record]=useState<number>()
  const [failed,fail]=useState(false)
  const trigger=useRef<HTMLButtonElement>(null)
  useEffect(()=>{fail(!remember(course,at))},[course,at])
  function step(i:number){
    if(i>=course.steps.length){overview();return}
    visit({...ticket,id:course.id,at:i},course.steps[i].path,i===at)
  }
  const next=()=>step(at+1)
  const last=at+1===course.steps.length
  function answerWith(n:number){
    record(n)
    fail(!remember(course,at,n===item.answer))
  }
  function close(){
    ask(false)
    trigger.current?.focus({preventScroll:true})
  }
  const end=last&&reviewing?'학습 기록으로':last?'결과 보기':'다음 단계'
  return <div className="tg-bar" data-origin={item.path} role="region" aria-label="실습 안내">
    <button className="tg-all" onClick={overview} title={reviewing?'학습 기록으로':'실습 순서와 기록'} aria-label={reviewing?'학습 기록으로':'실습 순서와 기록'}>
      <ListOrdered/><span>{reviewing?'학습 기록':course.name}</span><strong>{at+1} / {course.steps.length}</strong>
    </button>
    <div className="tg-target" aria-live="polite"><small>{item.view}</small><strong>{item.title}</strong>
      <span>{item.instruction}</span>
    </div>
    <div className="tg-controls">
      <button onClick={()=>step(at)} title="처음 시야로 돌아가기" aria-label="처음 시야로 돌아가기"><RotateCcw/></button>
      <button disabled={!at} onClick={()=>step(at-1)} title="이전 단계" aria-label="이전 단계"><ChevronLeft/></button>
      <button ref={trigger} className="tg-primary" onClick={()=>ask(true)} aria-haspopup="dialog">
        {answer===undefined?'관찰 확인':'해설 보기'}
      </button>
      <button onClick={next} title={end} aria-label={end}><span>{last?reviewing?'기록':'결과':'다음'}</span><ChevronRight/></button>
      <button className="tg-stop" onClick={leave} aria-label="이 화면에서 안내만 끄기" title="이 화면에서 안내만 끄기"><X/></button>
    </div>
    {failed&&<span className="tg-failed" role="status">기록 저장 불가</span>}
    {query&&<Question {...{at,course,reviewing,close,answer}} next={reviewing?overview:next} select={answerWith}/>}
  </div>
}
export default function StepBar({ticket:{at,id}}:{ticket:Ticket}){
  const course=findCourse(id)
  if(!course?.steps[at])return null
  return <Active course={course} at={at}/>
}
