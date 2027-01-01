import { useState } from 'react'
import {ArrowUpRight, ChevronDown, ChevronUp, X} from 'lucide-react'
import topics from '../PLAN.md?topics'
import {dyes} from './stainLab'
import { cases, micrographs, references, sourceFor, structures } from './pathology'
import type { Specimen, Stain } from './anatomy'

export {topics}

export function Finding({ label, specimen, stain, close }:{label:string;specimen:Specimen;stain:Stain;close:()=>void}) {
  const [tall, resize] = useState(false)
  const item=structures[label]
  const info=cases[specimen]
  const isNormal=specimen==='normal'
  const stainInfo=dyes[stain][1]
  return <aside className={'finding'+(tall?' tall':'')} role="dialog" aria-label="구조 설명">
    <header><span>대장 · {info.short}</span>
      <button className="icon-button resize" aria-label="패널 높이 변경" onClick={()=>resize(!tall)}>{tall?<ChevronDown/>:<ChevronUp/>}</button>
      <button className="icon-button" aria-label="설명 닫기" onClick={close}><X/></button></header>
    <div className="finding-scroll" key={label+specimen}>
      <h2>{label}</h2><span>{item.english}</span>
      <h3>위치와 구조</h3><p>{item.location}</p><p>{item.detail}</p>
      <h3>{dyes[stain][0]} · 모의 염색</h3><p>{stainInfo}</p>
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
      {stain!=='H&E'&&stain!=='PAS'?<a href="https://webpath.med.utah.edu/HISTHTML/STAINS/STAINS.html" target="_blank" rel="noreferrer">
        WebPath · 특수염색<ArrowUpRight/></a>:<a href={stain==='PAS'?references.pas:references.slide} target="_blank" rel="noreferrer">
        {stain==='PAS'?'정상 대장 PAS · 그림 1C':'Histology Guide · 정상 대장 H&E'}<ArrowUpRight/>
      </a>}
    </div>
  </aside>
}
