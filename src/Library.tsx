import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Check, ChevronDown, ChevronRight, ChevronUp, Search, X } from 'lucide-react'
import plan from '../PLAN.md?raw'
import { parsePlan } from './catalog'
import {isOrgan,patterns,type TopicCode} from './atlasCatalog'
import { lessons } from './lessons'
import { cases, micrographs, references, sourceFor, structures } from './pathology'
import type { Specimen, Stain } from './anatomy'

export const topics = parsePlan(plan)
const parts = [...new Set(topics.map(t=>t.part))]
const paths = ['세포','조직','절편·염색','병리 변화','장기·병변']
const available = new Map(lessons.map((l,i)=>[l.id,i]))
export function Library({ lesson, open, close,go,activeTopic }:{activeTopic?:TopicCode;go:(id:TopicCode)=>void;lesson:number;open:(n:number)=>void;close:()=>void}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [query, search] = useState('')
  const [part, filter] = useState(-1)
  const [onlyLab, toggle] = useState(false)
  const [selected, select] = useState('')
  useEffect(()=>{
    const el=ref.current!
    el.showModal()
    return ()=>el.close()
  },[])
  const q = query.trim().toLowerCase().replaceAll(' ','')
  const matches = topics.filter(t=>(!onlyLab || available.has(t.id) || isOrgan(t.id)) && (part<0 || t.part===parts[part]) &&
    [...Object.values(t),lessons[available.get(t.id)??-1]?.name??'',t.id==='GI-02'?'관상선종 tubular adenoma hyperplastic polyp sessile serrated lesion':''].join(' ').toLowerCase().replaceAll(' ','').includes(q))
  return <dialog ref={ref} className="library" aria-label="학습 목록" onCancel={close}
    onClick={e=>{if(e.target===e.currentTarget) close()}}>
    <div className="library-body">
      <header><h2>학습 목록 <span className="code">{topics.length}</span></h2>
        <button className="icon-button" aria-label="닫기" onClick={close}><X/></button></header>
      <label className="search"><Search/><input type="search" placeholder="명칭, 영문명, 코드 검색" aria-label="학습 주제 검색"
        value={query} onChange={e=>search(e.target.value)}/></label>
      <div className="filters">{['전체',...paths].map((label,i)=><button key={label} aria-pressed={part===i-1}
        onClick={()=>filter(i-1)}>{label}</button>)}</div>
      <div className="filter-info"><span>{matches.length}개 주제</span>
        <label><input type="checkbox" checked={onlyLab} onChange={()=>toggle(!onlyLab)}/>실습 가능만 보기 · {available.size+Object.keys(patterns).length}</label></div>
      <div className="topic-scroll" key={part+query+onlyLab}>
        {!matches.length && <p className="empty">조건에 맞는 주제가 없습니다.</p>}
        {matches.map((t,i)=>{
          const index=available.get(t.id)
          const active=selected===t.id
          return <div key={t.id}>
            {matches[i-1]?.group!==t.group && <h3>{t.group}</h3>}
            <button className="topic" aria-expanded={index===undefined && !isOrgan(t.id) ? active : undefined} onClick={()=>{
              if(isOrgan(t.id)) go(t.id)
              else if(index!==undefined) open(index)
              else select(active?'':t.id)
            }}>
              <small>{t.id}</small><span><b>{t.name}</b><em>{t.english}</em></span>
              {index!==undefined || isOrgan(t.id) ? <strong>실습 {(activeTopic?t.id===activeTopic:index===lesson)?<Check/>:<ChevronRight/>}</strong> :
                <small>개요 {active?<ChevronUp/>:<ChevronDown/>}</small>}
            </button>
            {active && <div className="outline"><b>관찰할 구조</b><p>{t.structures}</p><b>학습 과제</b><p>{t.task}</p>
              <small>개요만 제공하는 주제입니다.</small></div>}
          </div>
        })}
      </div>
    </div>
  </dialog>
}

export function Finding({ label, specimen, stain, close }:{label:string;specimen:Specimen;stain:Stain;close:()=>void}) {
  const [tall, resize] = useState(false)
  const item=structures[label]
  const info=cases[specimen]
  const isNormal=specimen==='normal'
  const stainInfo = stain==='H&E' ? '핵은 청자색, 세포질과 섬유는 분홍색으로 나타납니다. 점액은 옅게 보입니다.' :
    '점액과 기저막을 자홍색으로 표시합니다. PAS 양성만으로 세포나 병변의 종류를 판별할 수 없습니다.'
  return <aside className={'finding'+(tall?' tall':'')} role="dialog" aria-label="구조 설명">
    <header><span>대장 · {info.short}</span>
      <button className="icon-button resize" aria-label="패널 높이 변경" onClick={()=>resize(!tall)}>{tall?<ChevronDown/>:<ChevronUp/>}</button>
      <button className="icon-button" aria-label="설명 닫기" onClick={close}><X/></button></header>
    <div className="finding-scroll" key={label+specimen}>
      <h2>{label}</h2><span>{item.english}</span>
      <h3>위치와 구조</h3><p>{item.location}</p><p>{item.detail}</p>
      <h3>{stain} 염색</h3><p>{stainInfo}</p>
      <h3>{info.feature}</h3><p>{info.hint}</p>
      <div className="caution">{item.limit} {!isNormal && info.difference}</div>
      <h3>실제 표본과 비교</h3>
      <a href={micrographs[specimen]} target="_blank" rel="noreferrer">
        {info.name} · H&E 현미경 사진<ArrowUpRight/>
      </a>
      <small>{specimen==='adenoma'?'University of Utah · WebPath':'Wikimedia Commons'}</small>
      <h3>관련 자료</h3>
      {!isNormal && <>
        <a href={sourceFor(specimen)} target="_blank" rel="noreferrer">Pathology Outlines 원문 보기<ArrowUpRight/></a>
        <small>{specimen==='adenoma'?'Adenoma overview':'Serrated lesions'} · courtesy of PathologyOutlines.com</small>
        <a href={references.official} target="_blank" rel="noreferrer">공식 업데이트와 요약<ArrowUpRight/></a>
      </>}
      <a href={references.normal} target="_blank" rel="noreferrer">Human Protein Atlas · 정상 대장<ArrowUpRight/></a>
      <a href={stain==='PAS'?references.pas:references.slide} target="_blank" rel="noreferrer">
        {stain==='PAS'?'정상 대장 PAS · 그림 1C':'Histology Guide · 정상 대장 H&E'}<ArrowUpRight/>
      </a>
    </div>
  </aside>
}
