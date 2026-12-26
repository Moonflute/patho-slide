import {useEffect,useMemo,useState} from 'react'
import {ArrowUpRight,Check,ChevronRight,RotateCcw,Star,X} from 'lucide-react'
import {directory,families} from './directory'
import {notes} from './notes'
import {home,type Pose} from './field'
import type {Family} from './samples'
import {all,cell,id,imagePath,label,review,round,type Cell,type Ledger,type Pool,type Turn} from './study'
import Photo from './Photo'

const pools:Record<Pool,string>={mixed:'전체에서 16장',retry:'오답',star:'별표'}
type Props={active:boolean;ledger:Ledger;record:(c:Cell,correct?:boolean)=>void;open:(a:Cell,b?:Cell)=>void}
export default function Practice({active,ledger,record,open}:Props){
  const [pool,setPool]=useState<Pool>('mixed')
  const [turns,prepare]=useState<Turn[]>(()=>round(ledger,pool))
  const [index,move]=useState(0),[pose,change]=useState<Pose>({...home,zoom:-2})
  const turn=turns[index],sample=turn?.sample,kind=sample?.kind,guess=turn?.guess
  const correct=guess===kind,answers=turns.filter(t=>t.guess)
  const score=answers.filter(t=>t.guess===t.sample.kind).length
  const sets=useMemo(()=>({retry:review(ledger,'retry').length,star:review(ledger,'star').length,
    seen:all.filter(a=>ledger[id(a)]?.attempts).length}),[ledger])
  function jump(i:number){
    move(i);change({...home,zoom:-2})
  }
  function start(newPool:Pool){
    const next=round(ledger,newPool)
    if(!next.length)return
    setPool(newPool);prepare(next);jump(0)
  }
  function answer(value:Family){
    if(!turn||guess)return
    record(sample,value===kind)
    prepare(old=>old.map((t,i)=>i===index?{...t,guess:value}:t))
  }
  function next(){
    const undone=turns.findIndex((t,i)=>i>index&&!t.guess)
    const first=turns.findIndex(t=>!t.guess)
    jump(undone>=0?undone:first>=0?first:turns.length)
  }
  useEffect(()=>{
    if(!active)return
    function press(e:KeyboardEvent){
      if(e.defaultPrevented||e.repeat||e.ctrlKey||e.metaKey||e.altKey||!turn)return
      const option=families[Number(e.key)-1]
      if(option&&!guess){answer(option);e.preventDefault()}
      else if(guess&&e.key==='n'){next();e.preventDefault()}
    }
    window.addEventListener('keydown',press)
    return ()=>window.removeEventListener('keydown',press)
  })
  const picker=<div className="bf-pool" aria-label="연습 범위">
    {(['mixed','retry','star'] as const).map(p=><button key={p} aria-pressed={p===pool} disabled={p!=='mixed'&&!sets[p]}
      onClick={()=>start(p)} title={pools[p]+'로 새 회차 시작'}>{pools[p]}{p!=='mixed'&&' '+sets[p]}</button>)}
  </div>
  const track=<div className="bf-track" aria-label="문항으로 이동">
    {turns.map(({sample,guess},i)=><button key={i} aria-label={(i+1)+'번 문항'} aria-pressed={i===index} data-result={!guess?'':guess===sample.kind?'ok':'miss'}
      onClick={()=>jump(i)}>{i+1}</button>)}
  </div>
  if(!turn)return <div className="bf-report">
    <h3>분류 연습 결과　{score} / {turns.length}</h3>
    <p>이 브라우저에서 {sets.seen} / 320장 학습 · 오답 {sets.retry}장 · 별표 {sets.star}장</p>
    {picker}
    <div className="bf-results">
      {turns.map((t,i)=>{
        const right=t.guess===t.sample.kind
        return <button key={i} onClick={()=>jump(i)}>
          <img src={imagePath(t.sample)} alt=""/>
          <span>{i+1}. {label(t.sample)}<small>{right?'일치':'내 선택 · '+directory[t.guess!].ko}</small></span>
          {right?<Check/>:<X/>}
        </button>
      })}
    </div>
  </div>
  return <div className="bf-practice">
    <div className="bf-test-view">
      <Photo title={'문항 '+(index+1)} c={sample} blind={!guess} active locked v={pose} set={change}
        select={()=>{}} choose={()=>{}} mark={{index:-1,on:false}} tag={()=>{}}
        starred={!!ledger[id(sample)]?.star} toggle={()=>record(sample)}/>
      {track}
    </div>
    <aside className="bf-practice-info">
      <div className="bf-head"><b>{pools[pool]} · {index+1} / {turns.length}</b><span>일치 {score} / {answers.length}</span></div>
      <section key={index}>
        <h3>가운데 세포의 분류는?</h3>
        <div className="bf-choices">
          {families.map((k,i)=><button key={k} aria-pressed={guess===k} disabled={!!guess} onClick={()=>answer(k)} data-answer={!!guess&&kind===k}>
            <small>{i+1}</small>{directory[k].ko}{!!guess&&kind===k?<Check/>:guess===k?<X/>:null}
          </button>)}
        </div>
        {guess?<div className="bf-feedback" role="status">
          <b>{correct?'원자료와 일치':'원자료 분류'}　{directory[kind].ko}</b>
          <button className="bf-next" onClick={next}>{answers.length===turns.length?'결과 보기':'다음 문항'} <kbd>N</kbd><ChevronRight/></button>
          <p>{notes[kind].look}</p>
          {!correct&&<div><strong>{directory[guess].ko}와 구별하기</strong><p>{notes[guess].trap}</p></div>}
          <button className="bf-link" onClick={()=>open(sample,correct?undefined:cell(guess))}>
            <ArrowUpRight/>{correct?'표본 설명 열기':'내가 고른 분류와 나란히 보기'}</button>
          <button className="bf-link" aria-pressed={!!ledger[id(sample)]?.star} onClick={()=>record(sample)}><Star/>별표 {ledger[id(sample)]?.star?'해제':'추가'}</button>
        </div>:<p>핵의 모양, 염색질, 세포질의 폭과 과립을 살펴보세요. 숫자키 1~8로도 선택할 수 있습니다.</p>}
      </section>
      <div className="bf-round"><b><RotateCcw/> 새 회차</b>{picker}
        <small>이 기기에서 {sets.seen} / 320장 학습 · 답한 사진은 바로 기록됩니다.</small>
        <small>원저자의 8개 분류로 연습합니다. 선별된 사진의 비율은 실제 혈구 분포와 다릅니다.</small>
      </div>
    </aside>
  </div>
}
