import {useLayoutEffect,useState} from 'react'
import {ArrowLeft,ChevronRight,FolderOpen,List,RotateCcw} from 'lucide-react'
import data from '../../PLAN.md?subjects-data'
import subjects from '../../PLAN.md?subjects-index'
import type {Subject} from './subjects'
import type {Leave,Selection} from './history'

export default function SubjectView({subject,go,initial,restore}:{subject:Subject;go:Leave;initial:Selection;restore:()=>void}){
  const {groups,see}=data.pages[subject.key]
  const [filter,set]=useState(initial.subset??'')
  const [more,expand]=useState(initial.expanded?.split('|')??[])
  const count=groups.reduce((n,[,ids])=>n+ids.length,0)
  const used=new Set<string>()
  const highlights=groups.flatMap(([group,ids])=>{
    if(group==='함께 볼 자료')return []
    const id=ids.find(i=>data.links[i].picture&&!used.has(data.links[i].picture!))
    if(id===undefined)return []
    used.add(data.links[id].picture!)
    return [{group,link:data.links[id]}]
  }).slice(0,4)
  useLayoutEffect(restore,[])
  const open=(path:string)=>go(path,{subset:filter,expanded:more.join('|')})
  return <section className="su-page" aria-label={subject.name+' 전체 자료'}>
    <div className="su-pagebar">
      <h2>{subject.name}<small>자료 {count}개</small></h2>
      <button onClick={()=>go('start')}><ArrowLeft/>홈</button>
    </div>
    {!filter&&highlights.length>0&&<div className="su-feature" style={{'--columns':Math.min(highlights.length,4)} as React.CSSProperties}>
      {highlights.map(({group,link})=><button key={group} onClick={()=>open(link.path)}>
        <img src={link.picture} alt="" decoding="async" data-group={group}/>
        <span><small>{group}</small><b>{link.title}</b></span><ChevronRight/>
      </button>)}
    </div>}
    {groups.length>4&&<div className="su-filter" role="group" aria-label="자료 유형">
      <button aria-pressed={!filter} onClick={()=>set('')}><List/>전체</button>
      {groups.map(([group,ids])=><button key={group} aria-pressed={filter===group} onClick={()=>set(filter===group?'':group)}>{group} <small>{ids.length}</small></button>)}
    </div>}
    <div className="su-register">
      {groups.map(([group,ids])=>{
        if(filter&&filter!==group)return null
        const longer=ids.length>6,full=!!filter||more.includes(group)
        return <section key={group} aria-label={group} className="su-row">
          <h3>{group}<small>{ids.length}</small></h3>
          <div>
            {ids.slice(0,full?ids.length:6).map(id=>{
              const link=data.links[id]
              return <button key={id} data-path={link.path} onClick={()=>open(link.path)}>{link.title}<ChevronRight/></button>
            })}
            {group==='전장 슬라이드'&&subject.group==='전장 표본 보유'&&<button className="su-more" onClick={()=>open('start/slides/'+subject.key)}>표본 목록<ChevronRight/></button>}
            {longer&&!filter&&<button className="su-more" aria-expanded={full} onClick={()=>expand(full?more.filter(x=>x!==group):[...more,group])}>
              {full?'접기':'+ '+(ids.length-6)+'개 더 보기'}</button>}
          </div>
        </section>
      })}
      {filter&&<button className="su-restore" onClick={()=>set('')}><RotateCcw/>전체 자료 보기</button>}
    </div>
    {see.length>0&&<div className="su-matches"><strong><FolderOpen/>연결된 주제</strong>
      {see.map(key=><button key={key} onClick={()=>open('start/topic/'+key)}>{subjects.find(s=>s.key===key)!.name}<ChevronRight/></button>)}
    </div>}
    <p className="su-note">같은 주제의 서로 다른 표본과 교육용 모형을 모았습니다. 실제 영상과 모의 절단의 위치가 일치하지 않을 수 있습니다.</p>
  </section>
}
