import Missing from '../Missing'
import {Activity,useEffect,useLayoutEffect,useState} from 'react'
import {BookOpenText,ChevronRight,SlidersHorizontal} from 'lucide-react'
import {loadView} from '../loadView'
import {labs,sections} from '../digital/guide'
import {Diagram} from './DigitalFigures'
import contents from '../../PLAN.md?digital-index'
import './digital.css'

const Workbench=loadView(()=>import('../digital/Workbench'),<p role="status">시뮬레이션을 여는 중…</p>)
const Reader=loadView(()=>import('../digital/book/Reader'),<p role="status">이론을 여는 중…</p>)
const Basics=loadView(()=>import('./DigitalBasics'),<p role="status">원리를 여는 중…</p>)
const root='start/digital'

function Directory(){
  return <div className="dp-catalog">
    {sections.map((section,i)=><section className="dp-group" key={section}>
      <h2><span>{String(i+1).padStart(2,'0')}</span>{section}</h2>
      <div className="dp-label"><span><BookOpenText/>이론</span><span><SlidersHorizontal/>시뮬레이션</span></div>
      {contents.slice(i*4,i*4+4).map(({id,name,lab,title},k)=><div key={id} className="dp-row">
        <a href={'#'+root+'/theory/'+id}><small>{String(4*i+k+1).padStart(2,'0')}</small><span><b>{name}</b><span>{title}</span></span></a>
        <a href={'#'+root+'/'+id}>{lab}<ChevronRight/></a>
      </div>)}
    </section>)}
  </div>
}

export default function Digital({lab,chapter,go}:{lab?:string;chapter?:string;go:(path:string)=>void}){
  const basics=lab==='basics',theory=lab==='theory'
  const index=labs.findIndex(([id])=>id===(theory?chapter:lab))
  const entry=contents[index]
  const [tried,keep]=useState('')
  const visit=(i:number)=>go(i<0?root:root+'/'+labs[i][0])
  // Returning to a specimen from its theory page restores the settings.
  // Activity disconnects effects and timers while the experiment is hidden.
  useEffect(()=>{if(entry&&!theory)keep(entry.id)},[entry,theory])
  useLayoutEffect(()=>{
    document.title=(entry?(theory?entry.name:entry.lab)+' · ':basics?'기본 원리 · ':'')+'디지털병리·AI — Patho Slide'
  },[entry,theory,basics])
  if(lab&&!basics&&!entry&&!(theory&&!chapter))return <Missing list={root} label="디지털병리·AI 목차"/>
  return <article className="dp-intro" aria-label="디지털병리와 AI">
    <div className="dp-title"><h1>디지털병리·AI</h1>
      <nav className="dp-switch" aria-label="디지털병리 목차">
        <a href={'#'+root} aria-current={!entry&&!basics?'page':undefined}><BookOpenText/>전체 목차</a>
        <a href={'#'+root+'/basics'} aria-current={basics?'page':undefined}>기본 원리</a>
      </nav>
    </div>
    {basics?<Basics/>:!entry?<>
      <a className="dp-overview" href={'#'+root+'/basics'}>
        <div><Diagram i={0}/><Diagram i={2}/><Diagram i={4}/></div>
        <span><strong>유리 슬라이드에서 AI 판정까지</strong><small>초점, 타일, 합성곱과 판정 기준을 7개 예시에서 직접 조절해 보세요.</small></span>
        <b>기본 원리 보기<ChevronRight/></b>
      </a>
      <Directory/>
    </>:<>
      <nav className="dp-current" aria-label="주제와 보기 방식">
        <select value={entry.id} aria-label="디지털병리 주제 선택" onChange={e=>go(root+(theory?'/theory/':'/')+e.target.value)}>
          {sections.map((section,i)=><optgroup label={section} key={section}>
            {contents.slice(i*4,i*4+4).map(c=><option key={c.id} value={c.id}>{String(c.index+1).padStart(2,'0')}　{c.name}</option>)}
          </optgroup>)}
        </select>
        <a href={'#'+root+'/theory/'+entry.id} aria-current={theory?'page':undefined}><BookOpenText/>이론</a>
        <a href={'#'+root+'/'+entry.id} aria-current={!theory?'page':undefined}><SlidersHorizontal/>시뮬레이션</a>
      </nav>
      {theory&&<Reader chapter={entry.id}/>}
      {(!theory||tried===entry.id)&&<Activity mode={theory?'hidden':'visible'}>
        <Workbench key={index} index={index} visit={visit}/>
      </Activity>}
    </>}
  </article>
}
