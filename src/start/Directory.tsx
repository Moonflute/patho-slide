import {ArrowRight,BookOpenText,ChevronRight,Layers3,ListTree} from 'lucide-react'
import outline from '../../PLAN.md?subjects-outline'
import {chapterPath,entryPath,type Chapter,type Division,type Unit} from './outline'
import type {Leave} from './history'
import {blood} from './bloodCells'
import {sampleCount} from './index'

const systems=outline.find(p=>p.key==='systems')!
const homeOrder=['systems','general','cell','tissue','technique'].map(k=>outline.find(p=>p.key===k)!)
const total=outline.reduce((n,p)=>n+p.count,0)
const resources=[
  ['slides','전장 슬라이드','H&E 원본 '+sampleCount+'장','slide-kidney'],
  ['cuts','3D 조직 절단','모형과 단면을 함께 보기','colon-normal-cutaway'],
  ['pairs','소견·증례 비교','정상과 병변, 감별과 검사','slide-mucosa','slide-adenoma'],
  ['stain','염색·검사','특수염색과 면역염색','assay-membrane'],
  ['hem','혈액·골수','말초혈액과 골수도말','card-neutrophil'],
  ['mol','분자병리','분자 구조와 검사 소견','pdb-1LM8']
]
export function CellLinks({go}:{go:Leave}){
  return <div className="ix-cell-links">
    {Object.entries(blood).map(([id,[name]])=><button key={id} onClick={()=>go('start/topic/'+id)}>{name}</button>)}
  </div>
}

export function Directory({active,go}:{active?:string;go:Leave}){
  const part=outline.find(p=>p.key===active)??systems
  return <div className="ix-home">
    <section className="ix-main" aria-label="분야별 찾기">
      <div className="ix-types" role="group" aria-label="병리 분류">
        {homeOrder.map(p=><button key={p.key} aria-pressed={part===p} onClick={()=>go(p===systems?'start':'start/explore/'+p.key)}>{p.short}</button>)}
      </div>
      <div className="ix-sections" data-division={part.key}>
        {part.chapters.map(ch=><section className="ix-system" key={ch.key}>
          <h2><button onClick={()=>go(chapterPath(part,ch))}>{ch.title}<ChevronRight/></button></h2>
          <div>{ch.units.map(u=><button key={u.key} onClick={()=>go(entryPath(u))} data-key={u.key}>{u.name}</button>)}</div>
        </section>)}
        {part.key==='cell'&&<section className="ix-system"><h2>혈액도말 세포</h2><CellLinks go={go}/></section>}
      </div>
      <div className="ix-bottom"><BookOpenText/><button onClick={()=>go('atlas')}>병리 사전 전체 목차 <span>{total}개 주제</span><ArrowRight/></button></div>
    </section>
    <section className="ix-media" aria-label="자료별 바로가기" id="ix-media">
      <h2>자료별 바로가기</h2>
      {resources.map(([id,name,detail,...pictures])=><button key={id} className={'sh-task ix-link ix-'+id} onClick={()=>go('start/'+id)}>
        <span className="ix-image">{pictures.map(s=><img key={s} src={'./specimens/'+s+'.webp'} alt="" decoding="async"/>)}</span>
        <span><strong>{name}</strong><small>{detail}</small></span><ChevronRight/>
      </button>)}
    </section>
  </div>
}

export function Trail({steps,go}:{steps:[string,string?][];go:Leave}){
  return <nav className="ix-trail" aria-label="현재 위치">
    {steps.map(([title,path],i)=><span key={i}>{i>0&&<ChevronRight/>}
      {path?<button onClick={()=>go(path)}>{title}</button>:<b aria-current="page">{title}</b>}</span>)}
  </nav>
}
type Navigation={go:Leave;part?:Division;chapter?:Chapter;unit?:Unit}
export function ChapterList({go,part,chapter,unit}:Navigation){
  if(!part||!chapter)return null
  return <aside className="ix-rail" aria-label="같은 분야의 주제">
    <button className="ix-up" onClick={()=>go('atlas')}><ListTree/>전체 목차</button>
    <h2><button onClick={()=>go(chapterPath(part,chapter))}>{chapter.title}<ChevronRight/></button></h2>
    {chapter.units.map(u=><button key={u.key} aria-current={u===unit?'page':undefined} onClick={()=>go(entryPath(u))}>{u.name}</button>)}
    <div className="ix-rail-end"><button onClick={()=>go(chapterPath(part))}>{part.title} 전체<ArrowRight/></button></div>
  </aside>
}

function Sources(){
  return <details className="ix-sources"><summary>분류 기준과 참고 교재</summary>
    <p>총론과 장기별 병리는 Robbins 11판의 장 순서를 기준으로 묶고, 정상 조직은 Wheater, 검체와 장기별 구분은 Rosai 등을 참고했습니다. 장 번호는 주제를 찾아보기 위한 안내입니다. 교재의 모든 질환을 수록하지는 않습니다.</p>
    <div>
      <a href="https://www.us.elsevierhealth.com/robbins-cotran-kumar-pathologic-basis-of-disease-9780443264528.html" target="_blank" rel="noreferrer">Robbins, Cotran &amp; Kumar 11판</a>
      <a href="https://www.mea.elsevierhealth.com/wheaters-functional-histology-9780702083372.html" target="_blank" rel="noreferrer">Wheater 조직학 7판</a>
      <a href="https://www.us.elsevierhealth.com/wheaters-pathology-a-text-atlas-and-review-of-histopathology-9780702075599.html" target="_blank" rel="noreferrer">Wheater 병리학 6판</a>
      <a href="https://www.us.elsevierhealth.com/rosai-and-ackermans-surgical-pathology-2-volume-set-9780323263399.html" target="_blank" rel="noreferrer">Rosai 수술병리학 11판</a>
      <a href="https://www.us.elsevierhealth.com/diagnostic-pathology-normal-histology-9780323834148.html" target="_blank" rel="noreferrer">Diagnostic Pathology 정상 조직학 3판</a>
    </div>
  </details>
}

function BookChapter({go,part,chapter,only}:{go:Leave;part:Division;chapter:Chapter;only:boolean}){
  const details=chapter.units.some(u=>u.entries.length>1)
  return <section className="ix-chapter" data-chapter={chapter.key}>
    <h3>{only?chapter.title:<button onClick={()=>go(chapterPath(part,chapter))}>{chapter.title}<ChevronRight/></button>}<small>{chapter.source}</small></h3>
    <div className={details?'ix-entry-list':'ix-entry-grid'}>{chapter.units.map(unit=>{
      const first=unit.entries[0],name=first.name===unit.name||unit.entries.length>1?unit.name:unit.name+' · '+first.name
      return <div className="ix-entry" key={unit.key}>
        <button data-key={unit.key} onClick={()=>go(entryPath(unit))}>{name}<ChevronRight/></button>
        {unit.entries.length>1&&<div>{unit.entries.map(e=><button key={e.id} data-topic={e.id} onClick={()=>go(entryPath(unit,e))}>{e.name}</button>)}</div>}
      </div>
    })}</div>
    {chapter.key==='L'&&<div className="ix-blood"><b>혈액도말 세포</b><CellLinks go={go}/></div>}
  </section>
}
export function Book({go,volume,chapter}:{go:Leave;volume?:string;chapter?:string}){
  const selected=outline.find(p=>p.key===volume)
  const section=selected?.chapters.find(c=>c.key===chapter)
  const parts=selected?[selected]:outline
  return <>
    <div className="ix-book">
      <aside className="ix-parts" aria-label="사전 분류">
        <button aria-current={!selected?'page':undefined} onClick={()=>go('atlas')}><ListTree/>전체 목차<small>{total}</small></button>
        {outline.map((part,i)=><button key={part.key} aria-current={selected===part?'page':undefined} onClick={()=>go(chapterPath(part))}>
          <span>{i+1}</span>{part.title}<small>{part.count}</small>
        </button>)}
        <div className="ix-also">
          <button onClick={()=>go('start/pairs')}>소견·증례 비교<ChevronRight/></button>
          <button onClick={()=>go('start/stain')}>염색·검사<ChevronRight/></button>
          <button onClick={()=>go('start/hem')}>혈액·골수<ChevronRight/></button>
          <button onClick={()=>go('start/mol')}>분자병리<ChevronRight/></button>
        </div>
      </aside>
      <div className="ix-chapters">
        <Sources/>
        {section&&selected&&<Trail go={go} steps={[['전체 목차','atlas'],[selected.title,chapterPath(selected)],[section.title]]}/>}
        {selected&&!section&&selected.chapters.length>=4&&<div className="ix-jump">
          {selected.chapters.map(c=><button key={c.key} onClick={()=>go(chapterPath(selected,c))}>{c.title}</button>)}
        </div>}
        {parts.map(part=><section key={part.key} className="ix-part">
          {!section&&<h2><button onClick={()=>go(chapterPath(part))}>{part.title}<small>{part.count}개 주제</small>{!selected&&<ChevronRight/>}</button></h2>}
          {(section?[section]:part.chapters).map(ch=><BookChapter key={ch.key} part={part} chapter={ch} only={!!section} go={go}/>)}
        </section>)}
      </div>
    </div>
  </>
}

export function Cuts({go}:{go:Leave}){
  return <div className="ix-cuts">
    {systems.chapters.map(chapter=><section className="ix-chapter" key={chapter.key}>
      <h3><button onClick={()=>go(chapterPath(systems,chapter))}>{chapter.title}<ChevronRight/></button></h3>
      <div className="ix-entry-grid">{chapter.units.flatMap(unit=>unit.entries.filter(e=>e.id!=='GI-02').map(e=>
        <div key={e.id} className="ix-entry"><button data-topic={e.id} onClick={()=>go('cut/'+e.id)}>{e.id==='GI-01'?'대장 · 정상과 병변':e.name}<ChevronRight/></button></div>))}</div>
    </section>)}
    <button className="ix-more" onClick={()=>go('start/models')}><Layers3/>다른 3D 모형과 조직 도해<ChevronRight/></button>
  </div>
}
