import {useEffect,useRef,useState} from 'react'
import {ArrowRight,BookOpenText,Check,ChevronRight,Clock3,Download,Eye,FileUp,Microscope,Scan,Trash2,X} from 'lucide-react'
import {Window} from './Panels'
import {fields,kind,scanKeys,slideName,type SlidePose} from './optics'
import {options,confidence,correct,format,isLog,merge,nextLabel,pitfalls,queue,record,tracks,type Card,type Report,type Track,type Trial} from './review'
import {download} from './marks'
import {SlideGlass} from './Dock'
import './review.css'
export {recalled,chooseTrial,isLog,opening,reviewKey} from './review'

type Common={log:Card[];update:(list:Card[])=>void;close:()=>void;temporary:boolean}
type Task=Common&{trial:Trial;view:SlidePose;hidden:boolean;focus:number;visit:(n:number)=>void;reveal:()=>void;next:()=>void;ledger:()=>void}
type Ledger=Common&{study:(track:Track)=>void;open:(view:SlidePose)=>void;repeat:(card:Card)=>void}
const short=(t:number)=>{
  const d=new Date(t)
  return d.getFullYear()+'.'+String(d.getMonth()+1).padStart(2,'0')+'.'+String(d.getDate()).padStart(2,'0')
}
const temporaryText='브라우저 저장이 제한되어 이번 창에만 기록됩니다. 복습 기록에서 파일로 내보낼 수 있습니다.'
function Challenge({trial,view,log,update,visit,reveal,close,next,focus,hidden,ledger,temporary}:Task){
  const {key,prior,track}=trial
  const [claim,note]=useState('')
  const [alternative,compare]=useState('')
  const [certainty,rate]=useState<Report['certainty']>('보통')
  const [result,commit]=useState<Card>()
  const feedback=useRef<HTMLDivElement>(null)
  const assessment=kind(key)
  const q=queue(log)
  useEffect(()=>{
    if(result)feedback.current?.scrollIntoView({block:'nearest'})
  },[!!result])
  function submit(answer:Report['answer']){
    if(result)return
    const item=record(trial,{view,point:focus,answer,when:Date.now(),certainty,evidence:claim.trim(),differential:alternative.trim(),reason:''})
    commit(item)
    update([item,...log.filter(v=>v.view.key!==key)])
  }
  function reason(value:Report['reason']){
    if(!result)return
    const item={...result,reason:value}
    commit(item)
    update(log.map(v=>v.view.key===key?item:v))
  }
  return <aside className="ps-inspector rv-guide" hidden={hidden} aria-label="표본 분류 연습">
    <div className="ps-strip"><strong><Microscope/>표본 분류 연습</strong><button title="가이드 닫기" onClick={close}><X/></button></div>
    <div className="ps-challenge">
      <div className="rv-progress">
        <b>{track==='auto'?(prior?'재관찰':'첫 응답'):tracks[track]}</b>
        <span>응답 {log.length} / {scanKeys.length}</span><span>복습 {q.due.length}</span>
      </div>
      <p>두 시야에서 배열과 핵을 확인하고 표본 전체의 교육용 분류를 고르세요.</p>
      <div className="ps-locations">
        {[0,1].map(i=><button key={i} aria-pressed={focus===i} onClick={()=>visit(i)}>관찰점 {i+1}</button>)}
      </div>
      {!result&&<>
        <label className="rv-label">관찰 근거
          <textarea rows={2} maxLength={320} value={claim} onChange={e=>note(e.target.value)} placeholder="배열, 경계, 핵에서 본 변화"/>
        </label>
        <label className="rv-label">감별과 추가 확인
          <textarea rows={2} maxLength={320} value={alternative} onChange={e=>compare(e.target.value)} placeholder="다른 가능성과 구별할 소견"/>
        </label>
        <div className="rv-rating" role="group" aria-label="확신도">확신도
          {confidence.map(a=><button key={a} onClick={()=>rate(a)} aria-pressed={certainty===a}>{a}</button>)}
        </div>
        <small>메모는 선택 사항입니다. 개인 식별정보는 입력하지 마세요.</small>
      </>}
      <div className="rv-answers">
        {options.map(a=><button key={a} disabled={!!result} aria-pressed={result?.answer===a} onClick={()=>submit(a)}>
          {a}{result&&a===assessment&&<Check/>}
        </button>)}
      </div>
      {result?<div className="ps-answer" ref={feedback} role="status">
        <b>{correct(result)?'자료의 분류와 일치합니다.':'자료의 분류는 '+assessment+'입니다.'}</b>
        <p>관찰점 {focus+1} · {fields(key)[focus].note}</p>
        <div className="rv-next"><Clock3/>다음 복습　{nextLabel(result.due,result.when)}<span>확신 {certainty}</span></div>
        <label className="rv-reason">다시 볼 점
          <select value={result.reason} onChange={e=>reason(e.target.value as Report['reason'])}>
            {pitfalls.map(p=><option key={p} value={p}>{p||'선택 안 함'}</option>)}
          </select>
        </label>
        {(result.evidence||result.differential||prior)&&<details className="rv-recall">
          <summary>내 근거와 이전 기록</summary>
          {(result.evidence||result.differential)&&<p>{[result.evidence,result.differential].filter(Boolean).join(' · ')}</p>}
          {prior&&<p>이전 · {short(prior.when)}　{prior.answer} / {prior.certainty}<br/>{[prior.evidence,prior.differential,prior.reason].filter(Boolean).join(' · ')}</p>}
        </details>}
      </div>:<p className="rv-disclaimer">처음 누른 답만 기록합니다. 한 시야에서 병변이 보이지 않을 수도 있습니다.</p>}
      {temporary&&<p role="alert">{temporaryText}</p>}
      <button onClick={reveal}><Eye/>표본명과 해설 보기</button>
      <button onClick={next}>{track!=='auto'&&!q[track].some(k=>k!==key)?'목록으로':'다음 표본'}<ArrowRight/></button>
      <button onClick={ledger}><BookOpenText/>복습 기록</button>
    </div>
  </aside>
}

function ReviewLog({log,study,open,repeat,temporary,update,close}:Ledger){
  const [now,tick]=useState(()=>Date.now())
  const [picked,select]=useState(log[0]?.view.key)
  const [scope,filter]=useState<'all'|'difficult'|'due'>('all')
  const [ask,confirm]=useState(false)
  const [message,notify]=useState('')
  const input=useRef<HTMLInputElement>(null)
  useEffect(()=>{
    const t=window.setInterval(()=>tick(Date.now()),30000)
    return ()=>clearInterval(t)
  },[])
  const q=queue(log,now)
  const tries=log.reduce((n,x)=>n+x.attempts,0),hits=log.reduce((n,x)=>n+x.matches,0)
  const rows=scope==='all'?log:q[scope].map(id=>log.find(r=>r.view.key===id)!)
  const selected=rows.find(r=>r.view.key===picked)??rows[0]
  const key=selected?.view.key
  async function upload(file?:File){
    if(!file)return
    try{
      if(file.size>1500000)throw Error()
      const data=JSON.parse(await file.text())
      if(data.format!==format||!isLog(data.log))throw Error()
      const combined=merge(log,data.log)
      const extra=combined.filter(a=>!log.some(b=>b.view.key===a.view.key&&b.when===a.when)).length
      if(extra){update(combined);select(combined[0].view.key);filter('all')}
      notify(extra?'더 최근인 기록 '+extra+'건을 반영했습니다.':'더 최근인 기록이 없습니다.')
    }catch{notify('올바른 Patho Slide 복습 파일을 선택하세요.')}
    finally{if(input.current)input.current.value=''}
  }
  const store=()=>download(new Blob([JSON.stringify({format,log},null,2)],{type:'application/json'}),'Patho-Slide-review.json')
  return <Window title="표본 분류 · 복습 기록" close={close} wide>
    <div className="rv-book">
      <div className="rv-overview">
        <strong>{log.length} / {scanKeys.length} 표본</strong><span>누적 {tries}회 · 분류 일치 {hits}회</span>
        <span>{temporary?'이 창에서만 유지':'현재 브라우저에 저장'}</span>
      </div>
      <div className="rv-launch">
        <button onClick={()=>study('auto')}><Microscope/>이어 풀기</button>
        {(['due','fresh','difficult'] as const).map(k=><button key={k} disabled={!q[k].length} onClick={()=>study(k)}>
          {tracks[k]}<b>{q[k].length}</b><ChevronRight/>
        </button>)}
      </div>
      <div className="rv-main">
        <div className="rv-log">
          <div className="rv-switch">
            {(['all','due','difficult'] as const).map((s,i)=><button key={s} aria-pressed={scope===s} onClick={()=>filter(s)}>
              {['전체','복습할 표본','불일치·낮은 확신'][i]}</button>)}
          </div>
          <div className="rv-columns"><span>최근 응답</span><span>표본</span><span>일치 / 응답</span><span>다음 복습</span></div>
          <div className="rv-rows">
            {rows.map(card=><button key={card.view.key} aria-current={key===card.view.key} onClick={()=>select(card.view.key)}>
              <span>{short(card.when)}</span><b>{slideName(card.view.key)}</b>
              <span>{card.matches} / {card.attempts}</span><span>{nextLabel(card.due,now)}</span>
            </button>)}
            {!rows.length&&<p>{log.length?'이 조건에 해당하는 표본이 없습니다.':'연습에서 분류를 고르면 응답과 시야가 여기에 기록됩니다.'}</p>}
          </div>
        </div>
        {selected?<div className="rv-card" key={key}>
          <div className="rv-card-head"><SlideGlass id={key}/><div><strong>{slideName(key)}</strong><span>{kind(key)} · H&E</span></div></div>
          <div className="rv-card-actions">
            <button onClick={()=>open(selected.view)}><Scan/>응답 시야 열기</button>
            <button onClick={()=>repeat(selected)}>다른 관찰점에서 풀기<ArrowRight/></button>
          </div>
          {[selected,selected.previous].map((r,i)=>r&&<div key={i} className="rv-entry">
            <h4>{i?'이전':'최근'} 응답　{short(r.when)}</h4>
            <p>{r.answer} · {correct(r)?'일치':'불일치'} · 확신 {r.certainty}</p>
            <b>관찰 근거</b><p>{r.evidence||'미기록'}</p>
            <b>감별과 추가 확인</b><p>{r.differential||'미기록'}</p>
            {r.reason&&<><b>다시 볼 점</b><p>{r.reason}</p></>}
            {!!i&&<button onClick={()=>open(r.view)}>이전 시야 열기</button>}
          </div>)}
        </div>:<div className="rv-card rv-empty"><strong>분류를 먼저 예측해 보세요.</strong><p>표본명과 메모를 가린 상태로 시작합니다. 답을 고르면 관찰 근거와 감별, 확신도, 현재 위치와 배율을 기록합니다. 같은 표본을 다시 볼 때는 다른 관찰점에서 시작합니다.</p></div>}
      </div>
      <div className="rv-hint">
        <span>불일치는 10분 후, 일치는 1·3·7·14·30·60일 간격으로 복습합니다. 확신이 낮으면 다음 날 다시 봅니다. 복습일 전에 다시 맞혀도 예정일은 미뤄지지 않습니다. 학습용 일정이며 진단 정확도 평가가 아닙니다.</span>
        <span>표본별 최근 두 응답과 누적 횟수를 보관합니다. 불러오기는 표본별 최신 기록을 유지합니다. 메모가 포함되므로 파일을 안전하게 보관하세요.</span>
      </div>
      {(temporary||message)&&<p className="rv-message" role="status">{temporary?temporaryText+' ':''}{message}</p>}
      <div className="ps-win-buttons">
        {ask?<><b>이 브라우저의 복습 기록을 모두 지울까요?</b>
          <button onClick={()=>confirm(false)}>취소</button>
          <button onClick={()=>{update([]);filter('all');confirm(false);notify('복습 기록을 비웠습니다.')}}>기록 삭제</button></>:<>
          <button onClick={()=>confirm(true)} disabled={!log.length}><Trash2/>비우기</button>
          <button onClick={()=>input.current?.click()}><FileUp/>불러오기</button>
          <button onClick={store} disabled={!log.length}><Download/>내보내기</button>
        </>}
      </div>
      <input type="file" hidden ref={input} accept=".json,application/json" onChange={e=>upload(e.target.files?.[0])}/>
    </div>
  </Window>
}

export default function Review(props:Task|Ledger){
  return 'trial' in props?<Challenge {...props}/>:<ReviewLog {...props}/>
}
