import {useLayoutEffect,useState} from 'react'
import {ChevronRight,FolderOpen} from 'lucide-react'
import './subjects.css'
import {organs} from './shelfData'
import {subjectFor} from './subjectPage'
import outline from '../../PLAN.md?subjects-outline'
import {locate,chapterPath,entryPath} from './outline'
import {ChapterList,Trail} from './Directory'
import type {Subject,Directory} from './subjects'
import type {Leave,Selection} from './history'

const sections=[
  ['표본','전장 슬라이드','도말 사진','도말 소견','골수 증례','골수 소견'],
  ['구조와 단면','3D 조직 절단','3D 세포','실제 영상·단면','해부·정밀 모형','조직 도해','구조와 소견'],
  ['병변과 감별','정상과 병변','병변 사진 비교','증례 비교'],
  ['염색과 분자','염색·검사','검사 판독','분자기전'],
  ['관련 자료','함께 볼 자료']
]
const labels:Record<string,string>={'정상과 병변':'정상·병변 대조','실제 영상·단면':'실측 영상·단면','함께 볼 자료':'관련 자료','검사 판독':'검사 소견 비교'}
export type Props={subject:Pick<Subject,'name'|'key'>;topic?:string;go:Leave;initial:Selection;preserve:(state:Selection)=>void;restore:()=>void}
export default function SubjectView({data,subject,topic,go,initial,preserve,restore}:Props&{data:Directory}){
  const {groups,see}=data.pages[subject.key]
  const family=subjectFor(subject.key)?.cell?see.find(k=>k.startsWith('L-')):undefined
  const context=locate(outline,family??subject.key)!
  const {part,chapter,unit}=context
  const item=unit.entries.find(t=>t.id===topic)
  const title=item?.name??subject.name
  const focus=item&&data.focus[item.id]
  const records=groups.flatMap(([kind,all])=>{
    if(!sections.some(s=>s.slice(1).includes(kind)))return []
    const ids=focus?all.filter(i=>focus.includes(i)):all
    return ids.length?[{kind,ids}]:[]
  })
  const labelFor=(kind:string,path:string)=>item&&kind==='해부·정밀 모형'&&path.startsWith('anatomy/')?'장기 전체 해부':labels[kind]??kind
  const [filter,set]=useState(initial.subset??'')
  const [more,expand]=useState(initial.expanded?.split('|')??[])
  const count=records.reduce((n,r)=>n+r.ids.length,0)
  const visible=sections.map(([key,...kinds])=>{
    const rows=kinds.flatMap(k=>records.filter(r=>r.kind===k))
    return {key,rows,n:rows.reduce((a,r)=>a+r.ids.length,0)}
  }).filter(g=>g.n)
  const preferred=['전장 슬라이드','도말 사진','3D 조직 절단','3D 세포','정상과 병변','실제 영상·단면','염색·검사','증례 비교','골수 소견','해부·정밀 모형','구조와 소견','조직 도해','분자기전']
  const used=new Set<string>()
  const highlights=preferred.flatMap(kind=>{
    const ids=records.find(r=>r.kind===kind)?.ids
    if(!ids)return []
    const link=ids.map(i=>data.links[i]).find(l=>l.picture&&!used.has(l.picture))
    if(!link)return []
    used.add(link.picture!)
    return [{kind,link}]
  }).slice(0,4)
  useLayoutEffect(restore,[])
  useLayoutEffect(()=>preserve({subset:filter,expanded:more.join('|')}),[filter,more])
  function open(path:string){
    go(path,{subset:filter,expanded:more.join('|')})
  }
  return <>
    <Trail go={open} steps={[[ '병리 사전','atlas'],[part.short,chapterPath(part)],[chapter.title,chapterPath(part,chapter)],
      ...((item||family)?[[unit.name,entryPath(unit)] as [string,string]]:[]),[title]]}/>
    <div className="su-workspace">
      <ChapterList {...context} go={open}/>
      <section className="su-page" data-subject={subject.key} data-focus={item?.id} aria-label={title+' 전체 자료'}>
        <div className="su-pagebar">
          <h2>{title}<small>자료 {count}개</small></h2>
          <span>{chapter.source}</span>
        </div>
        {unit.entries.length>1&&<div className="su-subtopics" role="group" aria-label={unit.name+'의 세부 주제'}>
          <button aria-pressed={!item} onClick={()=>open(entryPath(unit))}>{unit.name} 전체</button>
          {unit.entries.map(t=><button key={t.id} aria-pressed={item===t} data-topic={t.id} onClick={()=>open(entryPath(unit,t))}>{t.name}</button>)}
        </div>}
        {!filter&&highlights.length>0&&<div className="su-feature" style={{'--columns':highlights.length} as React.CSSProperties}>
          {highlights.map(({kind,link})=><button key={kind} onClick={()=>open(link.path)}>
            <img src={link.picture} alt="" decoding="async" data-group={kind}/>
            <span><small>{labelFor(kind,link.path)}</small><b>{link.title}</b></span><ChevronRight/>
          </button>)}
        </div>}
        {records.length>5&&visible.length>1&&<div className="su-filter" role="group" aria-label="자료 유형">
          <button aria-pressed={!filter} onClick={()=>set('')}>전체 {count}</button>
          {visible.map(({key,n})=><button key={key} aria-pressed={filter===key} onClick={()=>set(filter===key?'':key)}>{key} <small>{n}</small></button>)}
        </div>}
        <div className="su-register">
          {visible.filter(v=>!filter||filter===v.key).flatMap(v=>v.rows.map(({kind,ids})=>{
            const full=!!filter||more.includes(kind)
            return <section key={kind} aria-label={kind} className="su-row">
              <h3>{labels[kind]??kind}<small>{ids.length}</small></h3>
              <div>
                {ids.slice(0,full?ids.length:6).map(id=>{
                  const link=data.links[id]
                  return <button key={id} data-path={link.path} onClick={()=>open(link.path)}>{labelFor(kind,link.path)==='장기 전체 해부'?'장기 전체 · ':''}{link.title}<ChevronRight/></button>
                })}
                {!item&&kind==='전장 슬라이드'&&organs.some(o=>o.key===subject.key)&&<button className="su-more" onClick={()=>open('start/slides/'+subject.key)}>표본 목록<ChevronRight/></button>}
                {ids.length>6&&!filter&&<button className="su-more" aria-expanded={full} onClick={()=>expand(prev=>prev.includes(kind)?prev.filter(x=>x!==kind):[...prev,kind])}>
                  {full?'접기':'+ '+(ids.length-6)+'개 더 보기'}</button>}
              </div>
            </section>
          }))}
        </div>
        {see.length>0&&!item&&<div className="su-matches"><strong><FolderOpen/>연결된 주제</strong>
          {see.map(key=><button key={key} onClick={()=>open('start/topic/'+key)}>{subjectFor(key)!.name}<ChevronRight/></button>)}
        </div>}
        <p className="su-note">실제 표본과 교육용 모형은 별도 자료입니다. 사진의 위치와 모의 절단면은 일치하지 않을 수 있습니다.</p>
      </section>
    </div>
  </>
}
