import {useLayoutEffect,useMemo,useState} from 'react'
import {ChevronRight,Columns2,Grid2X2,List,LibraryBig,Star} from 'lucide-react'
import type {ScanKey} from '../wsi'
import {read,save} from '../studio/storage'
import type {Leave,Selection} from './history'
import {codes,organs,type Mode} from './index'
import subjectKeys from '../../PLAN.md?subjects-lookup'
import {groups,hints,routes,starred,readPair} from './groups'
import type {Menu,Row} from './menu'
import {modelList} from './modelList'
import outline from '../../PLAN.md?subjects-outline'
import {ComparisonTable,Criteria} from './Comparisons'
import {useThumbnails} from '../useThumbnails'
import {searchRows} from './search'
import './browse.css'

const bookOrder=outline.flatMap(p=>p.chapters.flatMap(c=>c.units.map(u=>u.key)))
const sites=[...organs].sort((a,b)=>bookOrder.indexOf(a.key)-bookOrder.indexOf(b.key))
const selectors={slides:'전체 분류',pairs:'전체 비교',models:'전체 모형과 도해',hem:'전체 혈액·골수',stain:'전체 검사',mol:'전체 분자병리'}
export type Props={mode?:Mode;query:string;group:string;filter:string;go:Leave;initial:Selection;ready:()=>void;restore:()=>void;preserve:(state:Selection)=>void}
export default function Browse({menu,suggested,mode,query,group,filter,go:leave,initial,preserve,ready,restore}:Props&{menu:Menu;suggested?:boolean}){
  const thumbs=useThumbnails()
  const models=useMemo(()=>mode==='models'?modelList(outline,menu.rows):undefined,[mode,menu])
  const all=models?.all??menu.rows
  const isSlide=mode==='slides',comparing=mode==='pairs',molecular=mode==='mol'
  const choices=isSlide?sites:comparing?sites.filter(o=>all.some(r=>r.topic===o.key)):models?.choices??[]
  const [organ,pick]=useState(()=>{
    if(initial.organ!==undefined)return initial.organ
    if(choices.some(c=>c.key===group))return group
    if(!models||!group)return ''
    // Older links use the gross specimen ID or a specific chapter code.
    const id=all.find(r=>r.path==='anatomy/'+group)?.topic??group
    return Object.hasOwn(subjectKeys,id)?subjectKeys[id]:''
  })
  const tag=mode&&routes[mode]?.[filter||group]
  const [scope,choose]=useState(initial.scope??(typeof tag==='string'?tag:''))
  const [grid,arrange]=useState(initial.grid??(mode==='models'))
  const [subset,select]=useState(initial.subset??'')
  const [limit,show]=useState(initial.limit??32)
  const filters={organ,subset,scope,grid,limit}
  const go=(path:string)=>leave(path,filters)
  useLayoutEffect(restore,[])
  useLayoutEffect(()=>{
    preserve(filters)
    if(!mode)ready()
  },[mode,organ,subset,scope,grid,limit])
  const [stars,set]=useState(()=>read('stars',[],codes))
  const [issue,warn]=useState(false)
  const term=choices.find(o=>o.key===organ)
  const subject=term?.model&&subjectKeys[term.model]
  const list=!mode?searchRows(all,query):!term?all:models?.byKey.get(organ)??all.filter(r=>r.topic===organ)
  const inGroup=(r:Row,k:string)=>!k||(k===starred?stars.includes(r.code!):r.group===k)
  const tabs=(mode?groups[mode]:[]).map(label=>({label,n:list.filter(r=>inGroup(r,label)).length}))
    .filter(t=>t.n||t.label===starred)
  const selected=tabs.some(t=>t.label===scope)?scope:''
  const filtered=selected?list.filter(r=>inGroup(r,selected)):list
  const kindOf=(r:Row)=>mode?r.type:r.category
  const options=[...new Set(filtered.map(kindOf))]
  const fine=options.length>1&&(!mode||((isSlide||mode==='models')&&!!selected))
  const type=fine&&options.includes(subset)?subset:''
  const rows=type?filtered.filter(row=>kindOf(row)===type):filtered
  const total=rows.length
  const counts=new Map<string,number>()
  if(comparing)for(const row of all){
    if(row.topic&&(!selected||inGroup(row,selected)))counts.set(row.topic,(counts.get(row.topic)??0)+1)
  }
  const table=comparing&&!term&&!selected&&!grid
  const displayed=comparing?rows:rows.slice(0,limit)
  const hint=hints[selected]??(molecular?'검사 소견이나 단백질의 입체 구조를 선택하세요.':
    isSlide?'표본명으로 전장을 열거나 모형 대조로 실제 사진과 모의 절편을 나란히 봅니다.':'')
  function change(next:string,choice=organ){
    choose(next);pick(choice);select('');show(32)
    if(!mode)return
    const segment=Object.entries(routes[mode]??{}).find(([,v])=>v===next)?.[0]
    // Share the public collection and organ only, never a search term,
    // saved position, attempt history or notes.
    const path=['#start',mode,choice,segment].filter(Boolean).join('/')
    if(location.hash!==path)history.replaceState(history.state,'',location.pathname+location.search+path)
  }
  function favorite(k:ScanKey){
    const next=stars.includes(k)?stars.filter(v=>v!==k):[...stars,k]
    set(next)
    warn(!save('stars',next))
  }
  if(suggested&&!total)return null
  return <section className="sh-browse" aria-label="자료 목록">
    {comparing&&<Criteria rows={all}/>}
    {mode&&tabs.length>0&&<div className="sh-groups" role="group" aria-label={molecular?'분자병리 자료':selectors[mode]+' 분류'}>
      {[{label:'',n:list.length},...tabs].map(({label,n})=><button key={label} aria-pressed={selected===label} onClick={()=>change(label)}>
        {label||'전체'}<span>{n}</span>
      </button>)}
    </div>}
    <div className="sh-filters">
      {choices.length>0&&<select value={organ} aria-label={models?'모델 주제 선택':'장기 선택'} onChange={e=>change(scope,e.target.value)}>
        <option value="">{models?'모든 주제 ('+choices.length+')':comparing?'모든 장기 ('+choices.length+')':'모든 장기'}</option>
        {models?models.groups.map(g=><optgroup key={g.title} label={g.title}>
          {g.choices.map(o=><option key={o.key} value={o.key}>{o.name} ({o.count})</option>)}
        </optgroup>):choices.map(o=>{
          const visible=counts.get(o.key)??0
          return <option key={o.key} value={o.key} disabled={comparing&&!visible}>{o.name}{comparing?' ('+visible+')':''}</option>
        })}
      </select>}
      {fine&&<select value={type} aria-label="자료 종류" onChange={e=>{select(e.target.value);show(32)}}>
        <option value="">{mode?'세부 분류 전체':'전체 자료'}</option>
        {options.map(s=><option key={s}>{s}</option>)}
      </select>}
      <output aria-live="polite">{total}개 항목</output>
      {hint&&<span className="sh-hint">{hint}</span>}
      {models&&(!term||'cut' in term&&term.cut)&&<button title="3D 모형과 절편을 나란히 열기" onClick={()=>go(term?.model?'cut/'+term.model:'start/cuts')}>3D 조직 절단<ChevronRight/></button>}
      {mode==='hem'&&<button onClick={()=>go('start/models/blood')}>혈액도말 3D 목록</button>}
      {mode==='stain'&&<div className="sh-shortcuts"><button onClick={()=>go('panel')}>림프종 11장 비교</button><button onClick={()=>go('start/mol/lab')}>분자검사 판독<ChevronRight/></button></div>}
      <div className="sh-layout" role="group" aria-label="보기 방식">
        <button aria-pressed={!grid} aria-label="목록으로 보기" title="목록으로 보기" onClick={()=>arrange(false)}><List/></button>
        <button aria-pressed={grid} aria-label="사진으로 보기" title="사진으로 보기" onClick={()=>arrange(true)}><Grid2X2/></button>
      </div>
    </div>
    {subject&&<div className="su-cross"><button onClick={()=>go('start/topic/'+subject)}>{term.name} 관련 자료 모아보기<ChevronRight/></button></div>}
    {issue&&<p role="status">이 브라우저에서는 즐겨찾기를 저장할 수 없습니다.</p>}
    {total===0&&<div className="sh-nothing">
      <strong>{selected||term?'이 조건에 맞는 자료가 없습니다.':'일치하는 자료가 없습니다.'}</strong>
      {selected||term?<button onClick={()=>change('','')}>필터 초기화</button>:<p>장기명이나 검사명으로 검색하세요. 예를 들어 사구체, 과립구, EGFR로 찾아볼 수 있습니다.</p>}
    </div>}
    {table?<ComparisonTable sites={choices} rows={rows} go={go}/>:<div ref={thumbs} className={'sh-results'+(grid?' sh-gallery':'')} data-mode={mode}>
    {displayed.map(r=>{
      const code=r.code
      const category=r.id==='pairs'&&r.paired?readPair:r.id==='hem'||r.id==='stain'?r.group:mode||r.id==='models'?r.type:r.category
      return <div key={r.key} className="sh-item" data-id={r.key} data-type={r.type}>
        <button className="sh-open" onClick={()=>go(r.path)} title={r.title+' · '+r.note}>
          <span className={'sh-thumb'+(r.id==='models'||r.id==='lab'||r.id==='mol'?' sh-mini-model':'')+(r.paired?' sh-half':'')}>
            {r.poster?<img data-src={r.poster} alt="" decoding="async"/>:<LibraryBig/>}
            {r.paired&&<img data-src={r.paired} alt="" decoding="async"/>}
          </span>
          <strong>{r.title}</strong><span className="sh-kind">{category}{code?' · PS-'+r.number:''}</span>
          <span className="sh-note">{r.note}</span><ChevronRight/>
        </button>
        {isSlide&&code&&<button className="sh-pair" onClick={()=>go('wsi/'+code)} aria-label={r.title+' 모형 대조'}
          title="실제 사진과 모의 절편을 나란히 보기"><Columns2/>모형 대조</button>}
        {code&&<button className="sh-star" aria-label={r.title+' 즐겨찾기'} aria-pressed={stars.includes(code)} onClick={()=>favorite(code)}>
          <Star fill={stars.includes(code)?'currentColor':'none'}/>
        </button>}
      </div>
    })}
    </div>}
    {!comparing&&total>limit&&<button className="sh-expand" onClick={()=>show(n=>n+32)}>더 보기　{limit} / {total}</button>}
  </section>
}
