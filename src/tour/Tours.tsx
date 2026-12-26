import {useState} from 'react'
import {ArrowRight,Check,ChevronRight,Play,RotateCcw} from 'lucide-react'
import {courses,findCourse} from './courses'
import {progress,answered,tourPath,clearCourse} from './progress'
import {prepareBar,useTour} from './context'
import './tours.css'

export default function Tours({id,go}:{id?:string;go:(path:string)=>void}){
  const selected=findCourse(id??'')??courses[0]
  const {steps}=selected
  const nav=useTour()
  const [confirm,ask]=useState(false)
  const [failed,fail]=useState(false)
  const records=courses.map(progress)
  const data=records[courses.indexOf(selected)]
  const total=answered(data)
  const done=total===steps.length
  const revise=data.answers.indexOf(false)
  const suggested=done?(revise<0?0:revise):data.recent??0
  function open(at:number){
    nav.visit({id:selected.id,at},steps[at].path)
  }
  function erase(){
    fail(!clearCourse(selected))
    ask(false)
  }
  return <section className="tg-library" aria-label="안내 실습 목록">
    <div className="tg-index">
      <div className="tg-head"><strong>실습 주제</strong><span>문항 확인</span></div>
      <div className="tg-choices" role="group" aria-label="실습 주제">
        {courses.map((course,i)=><button key={course.id} type="button"
          aria-pressed={selected===course} onClick={()=>{if(course!==selected)go(tourPath(course.id))}}>
          <img src={'./specimens/'+course.thumb+'.webp'} width="52" height="46" alt="" decoding="async"/>
          <span><strong>{course.name}</strong><span>{course.topic}</span></span>
          <small>{answered(records[i])}/{course.steps.length}</small>
        </button>)}
      </div>
    </div>
    <div className="tg-lesson" onFocus={prepareBar} onPointerDown={prepareBar}>
      <div className="tg-intro">
        <div><small>{selected.name}　·　{steps.length}단계</small><h2>{selected.topic}</h2></div>
        <button className="tg-primary" onClick={()=>open(suggested)}>
          {done?<RotateCcw/>:<Play/>}
          {done?(revise<0?'처음부터 복습':'틀린 문제 복습'):data.recent==null?'1단계 시작':(suggested+1)+'단계 이어서'}
        </button>
        <p>{selected.summary}</p>
      </div>
      <ol className="tg-steps">
        {steps.map(({view,title,instruction},i)=>{
          const result=data.answers[i]
          return <li key={i}><button onClick={()=>open(i)} data-index={i}>
            <span className="tg-num">{i+1}</span>
            <span className="tg-row"><span><strong>{title}</strong><span>{view}</span></span>
              <span>{instruction}</span></span>
            {result!==null&&<span className={'tg-status'+(result?' ok':'')}>{result?<><Check/>정답</>:<><RotateCcw/>복습</>}</span>}
            <ChevronRight/>
          </button></li>
        })}
      </ol>
      <div className="tg-result" aria-live="polite">
        {done?<span>확인 완료　정답 {data.answers.filter(Boolean).length} / {steps.length}</span>:<span>확인한 문항　{total} / {steps.length}</span>}
        <button onClick={()=>go(selected.more[1])}>{selected.more[0]}<ArrowRight/></button>
      </div>
      {selected.id==='colon'&&<div className="tg-additional"><button onClick={()=>go('anatomy/crypt/straight')}>실제 대장샘 회전 영상 · 샘염과 샘농양 비교<ArrowRight/></button></div>}
      <div className="tg-note">
        <p>각 단계는 별도 자료를 사용합니다. 직접 연결된 절편과 검사에는 같은 표본인지 표시합니다.</p>
        <div><p>{failed?'저장 공간을 사용할 수 없습니다.':'이어 볼 단계와 최근 정오만 이 브라우저에 저장합니다.'}</p>
          {(data.recent!==null||total>0)&&(confirm?<span>이 주제 기록을 지울까요?
            <button onClick={()=>ask(false)}>취소</button><button onClick={erase}>지우기</button>
          </span>:<button onClick={()=>ask(true)}>기록 초기화</button>)}
        </div>
      </div>
    </div>
  </section>
}
