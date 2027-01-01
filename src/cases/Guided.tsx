import {ChevronLeft,ChevronRight,ExternalLink} from 'lucide-react'
import type {Workup} from './workups'
import type {Pair} from './studies'
import {imageInfo} from './media'
import {isReference} from './observations'
import './guided.css'

type LoadStep=(pair:Pair)=>void
export function StepBar({exam,stage,show}:{exam:Workup;stage:number;show:LoadStep}){
  return <nav className="ig-nav" aria-label="검사 판독 순서">
    <div className="ig-mobile">
      <button aria-label="앞 단계" disabled={stage<=0} onClick={()=>show(exam.steps[stage-1].pair)}><ChevronLeft/></button>
      <select aria-label="판독 단계" value={stage} onChange={e=>show(exam.steps[Number(e.target.value)].pair)}>
        {stage<0&&<option value={-1} disabled>자유 비교</option>}
        {exam.steps.map((s,i)=><option key={i} value={i}>{i+1} / {exam.steps.length}　{s.label}</option>)}
      </select>
      <button aria-label="뒤 단계" disabled={stage>=exam.steps.length-1} onClick={()=>show(exam.steps[stage+1].pair)}><ChevronRight/></button>
    </div>
    {exam.steps.map((s,i)=><button key={i} aria-current={i===stage?'step':undefined} onClick={()=>show(s.pair)}>
      <b>{i+1}</b>{s.label}
    </button>)}
  </nav>
}

// The findings stay visible with the images. No stored progress is needed
// to read a report or inspect any of the specimen pairs.
export function Report({exam}:{exam:Workup}){
  const first=exam.fields[0]
  const source=isReference(first)?null:imageInfo[first]
  return <section className="ig-report" aria-label="검사 결과와 해석">
    <dl className="rb-notes">
      <div><dt>원문 보고</dt><dd>{exam.why}</dd></div>
      <div><dt>대조와 품질</dt><dd>{exam.control}</dd></div>
      <div><dt>해석 한계</dt><dd>{exam.limit}</dd></div>
    </dl>
    <div className="rb-links">
      {source&&<a target="_blank" rel="noreferrer" href={'https://pmc.ncbi.nlm.nih.gov/articles/PMC'+source[2]+'/'}>{source[3]} 외 · 원문<ExternalLink/></a>}
      <a href={'https://doi.org/'+exam.ref[1]} target="_blank" rel="noreferrer">{exam.ref[0]}<ExternalLink/></a>
    </div>
  </section>
}
