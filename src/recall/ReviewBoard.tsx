import {useEffect,useState} from 'react'
import {ArrowRight,Check,ChevronRight,ClipboardList,Files,ListOrdered,Microscope,RotateCcw} from 'lucide-react'
import {useTour} from '../tour/context'
import {features,type Feature} from './categories'
import {tracks,buckets,count,collect,initial,records,type Target,type Action,type Track,type Bucket} from './records'
import './records.css'

type Props={go:(route:string)=>void;launch:(target:Target)=>void;covered:boolean}
type Source=Track|'all'
type Filters={source:Source;status:Bucket;skill:Feature|'';limit:number}
const sections:Source[]=['all','tour','panel','scan']
const groups=Object.keys(buckets) as Bucket[]
const kinds=Object.keys(features) as Feature[]
const icons={all:Files,tour:ListOrdered,panel:ClipboardList,scan:Microscope}
const notes={
  repeat:'최근 오답, 분류 불일치, 확신이 낮거나 복습할 시각이 된 표본을 모았습니다.',
  unseen:'아직 답하지 않은 문제를 직접 고르세요. 표본 분류는 이름을 가리고 한 장씩 엽니다.',
  done:'최근에 맞힌 문항과 다음 복습을 기다리는 표본입니다.'
}
const empty={repeat:'다시 볼 항목이 없습니다.',unseen:'모두 한 번 이상 풀었습니다.',done:'아직 확인을 마친 항목이 없습니다.'}
const actions={repeat:'다시 풀기',unseen:'문제 열기',done:'다시 보기'}
const refresh=()=>records(collect(),Date.now())
function storageBlocked(){
  try{localStorage.getItem('ps:');return false}catch{return true}
}
// Restore the reader's filters across a full workspace change. Nothing in
// this object is persisted, sent to the server or used in a shared link.
let returning:Filters|undefined

export default function ReviewBoard({go,launch,covered}:Props){
  const tour=useTour()
  const [all,set]=useState(refresh)
  const [filters,choose]=useState<Filters>(()=>returning??{source:'all',status:initial(all),skill:'',limit:16})
  const {source,status,skill,limit}=filters
  useEffect(()=>{
    returning=undefined
    if(covered)return
    const update=()=>set(refresh())
    const check=()=>{if(document.visibilityState==='visible')update()}
    update()
    const timer=window.setInterval(check,60000)
    window.addEventListener('storage',update)
    document.addEventListener('visibilitychange',check)
    return ()=>{
      window.clearInterval(timer)
      window.removeEventListener('storage',update)
      document.removeEventListener('visibilitychange',check)
    }
  },[covered])
  const rows=source==='all'?all:all.filter(item=>item.action.track===source)
  const active=rows.filter(item=>item.bucket===status)
  const categories=kinds.map(tag=>({tag,n:count(active.filter(item=>item.tag===tag))})).filter(item=>item.n)
  const tag=categories.some(item=>item.tag===skill)?skill:''
  const list=tag?active.filter(item=>item.tag===tag):active
  function pick(scope:Source){
    const items=scope==='all'?all:all.filter(item=>item.action.track===scope)
    choose({source:scope,status:initial(items),skill:'',limit:16})
  }
  function open(action:Action){
    if(action.track==='panel'){go(action.path);return}
    returning=filters
    if(action.track==='tour')tour.visit({id:action.id,at:action.at,origin:'review'},action.path)
    else launch(action.target)
  }
  const suggested=groups.find(key=>count(rows,key)>0)
  return <section className="rc-board" aria-label="내 학습 기록">
    {storageBlocked()&&<p role="alert" className="rc-storage">브라우저에서 저장 공간을 사용할 수 없습니다. 기존 기록을 확인할 수 없으며 새로 푼 결과가 남지 않을 수 있습니다.</p>}
    <div className="rc-panel">
      <div className="rc-sources" role="group" aria-label="학습 종류">
        {sections.map(key=>{
          const Icon=icons[key],items=key==='all'?all:all.filter(item=>item.action.track===key)
          const total=count(items),seen=total-count(items,'unseen')
          const n=count(items,'repeat')
          return <button key={key} aria-pressed={key===source} data-track={key} onClick={()=>pick(key)}>
            <span><Icon/>{key==='all'?'전체 학습':tracks[key]}</span>
            <span><b>{seen} / {total}</b> 응답</span>
            <span className="rc-meter"><i style={{width:100*seen/total+'%'}}/></span>
            <span className="rc-todo">{n?'다시 보기 '+n:(seen?'복습 대기 없음':'시작 전')}</span>
          </button>
        })}
      </div>
      <div className="rc-contents">
        <div className="rc-tools">
          <div role="group" aria-label="응답 상태">{groups.map(key=><button key={key} aria-pressed={key===status}
            onClick={()=>choose({...filters,status:key,skill:'',limit:16})} data-bucket={key}>
            {buckets[key]} <span>{count(rows,key)}</span>
          </button>)}</div>
          <select aria-label="관찰 주제" value={tag} disabled={!categories.length}
            onChange={e=>choose({...filters,skill:e.target.value as Filters['skill'],limit:16})}>
            <option value="">모든 관찰 주제</option>
            {categories.map(({tag,n})=><option key={tag} value={tag}>{features[tag]} ({n})</option>)}
          </select>
        </div>
        <div className="rc-action">
          <p role="status">{list.length?notes[status]:empty[status]}</p>
          {list.length?<button onClick={()=>open(list[0].action)}>
            {status==='repeat'?<RotateCcw/>:<ArrowRight/>}
            {status==='repeat'?'첫 항목 다시 풀기':status==='unseen'?'첫 항목 시작':'첫 항목 보기'}
          </button>:suggested&&<button onClick={()=>choose({...filters,status:suggested,skill:'',limit:16})}>
            {buckets[suggested]} 보기<ArrowRight/></button>}
        </div>
        {list.length>0&&<div className="rc-list">
          <div className="rc-label" aria-hidden><span>학습 종류</span><span>학습 항목</span>
            <span>관찰 주제</span><span>최근 응답</span><span/></div>
          {list.slice(0,limit).map((item,i)=>{
            const action=item.action
            return <button key={i} className="rc-entry" onClick={()=>open(action)} data-type={action.track}>
              <span className="rc-kind">{tracks[action.track]}</span>
              <span className="rc-main"><strong>{item.title}</strong><small>{item.detail}</small></span>
              <span className="rc-tag">{features[item.tag]}</span>
              <span className="rc-result">{item.bucket==='done'&&<Check/>}{item.result}</span>
              <span className="rc-open">{actions[status]}<ChevronRight/></span>
            </button>
          })}
          {list.length>limit&&<button className="rc-more" onClick={()=>choose({...filters,limit:limit+24})}>더 보기　{limit} / {list.length}</button>}
        </div>}
      </div>
    </div>
    <p className="rc-foot">이 브라우저에 저장된 최근 응답만 표시합니다. ‘관찰 주제’는 문항이 다루는 내용과 표본에서 직접 고른 ‘다시 볼 점’을 따릅니다. 표본은 지난번과 다른 관찰점에서 다시 열립니다.</p>
  </section>
}
