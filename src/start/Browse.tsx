import {useEffect,useLayoutEffect,useState} from 'react'
import {ChevronRight,Grid2X2,List,GraduationCap,LibraryBig,Star} from 'lucide-react'
import {stepKeys,revisit} from '../cases/thumbs'
import {changes,scores,scoreKey} from '../cases/score'
import type {ScanKey} from '../wsi'
import {read,save} from '../studio/storage'
import type {Leave,Selection} from './history'
import {codes,organs,type Mode} from './index'
import subjectKeys from '../../PLAN.md?subjects-lookup'
import {groups,hints,routes,retry,starred,readPair} from './groups'
import type {Menu,Row} from './menu'
import {searchRows} from './search'
import './browse.css'

const selectors={slides:'전체 분류',pairs:'전체 비교',models:'전체 모형과 도해',hem:'전체 혈액·골수',stain:'전체 검사',mol:'전체 분자병리',practice:'판독 연습'}
export type Props={mode?:Mode;query:string;group:string;filter:string;go:Leave;initial:Selection;ready:()=>void;preserve:(state:Selection)=>void}
export default function Browse({menu,mode,query,group,filter,go:leave,initial,preserve,ready}:Props&{menu:Menu}){
  const {rows:all,anatomical}=menu
  const isSlide=mode==='slides',molecular=mode==='mol'
  const [log,refresh]=useState(scores)
  useEffect(()=>{
    function sync(e:Event){
      if(e.type!=='storage'||!(e instanceof StorageEvent)||!e.key||e.key===scoreKey)refresh(scores())
    }
    window.addEventListener(changes,sync)
    window.addEventListener('storage',sync)
    return ()=>{window.removeEventListener(changes,sync);window.removeEventListener('storage',sync)}
  },[])
  const choices=isSlide?organs:mode==='pairs'?organs.filter(o=>all.some(r=>r.topic===o.key)):mode==='models'?anatomical:[]
  const found=organs.find(o=>o.key===group)
  const [organ,pick]=useState(initial.organ??(mode==='models'&&found?.gross?found.gross:choices.some(c=>c.key===group)?group:''))
  const tag=mode&&routes[mode]?.[filter||group]
  const [scope,choose]=useState(initial.scope??(typeof tag==='string'?tag:''))
  const [grid,arrange]=useState(initial.grid??(mode==='models'||mode==='pairs'))
  const [subset,select]=useState(initial.subset??'')
  const [limit,show]=useState(initial.limit??32)
  const filters={organ,subset,scope,grid,limit}
  const go=(path:string)=>leave(path,filters)
  useLayoutEffect(()=>{
    if(mode)preserve(filters)
    else ready()
  },[mode,organ,subset,scope,grid,limit])
  const [stars,set]=useState(()=>read('stars',[],codes))
  const [issue,warn]=useState(false)
  const term=choices.find(o=>o.key===organ)
  const subject=term?.model&&subjectKeys[term.model]
  const list=mode?all.filter(r=>{
    if(!term)return true
    if(mode==='models')return r.type==='장기 해부'?r.key==='models-gross-'+organ:r.topic===term.model
    return r.topic===organ
  }):searchRows(all,query)
  const needsReview=(r:Row)=>!!r.exam&&log[r.exam]?.includes('review')
  const inGroup=(r:Row,k:string)=>!k||(k===retry?needsReview(r):k===starred?stars.includes(r.code!):r.group===k)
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
  const hint=hints[selected]??(molecular?'사진 판독과 분자 3D를 선택하세요. 풀이 기록은 이 브라우저에 저장됩니다.':
    mode==='pairs'?'사진을 선택하면 두 시야를 확대하고 근거를 대조할 수 있습니다.':
    isSlide?'목록의 사진은 첫 관찰점입니다. 표본을 열면 전장과 고배율을 오갈 수 있습니다.':'')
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
  return <section className="sh-browse" aria-label="학습 자료 목록">
    {mode&&tabs.length>0&&<div className="sh-groups" role="group" aria-label={molecular?'분자병리 자료':selectors[mode]+' 분류'}>
      {[{label:'',n:list.length},...tabs].map(({label,n})=><button key={label} aria-pressed={selected===label} onClick={()=>change(label)}>
        {label||'전체'}<span>{n}</span>
      </button>)}
    </div>}
    <div className="sh-filters">
      {choices.length>0&&<select value={organ} aria-label="장기 선택" onChange={e=>change('',e.target.value)}>
        <option value="">모든 장기</option>
        {choices.map(o=><option key={o.key} value={o.key}>{o.name}</option>)}
      </select>}
      {fine&&<select value={type} aria-label="자료 종류" onChange={e=>{select(e.target.value);show(32)}}>
        <option value="">{mode?'세부 분류 전체':'전체 자료'}</option>
        {options.map(s=><option key={s}>{s}</option>)}
      </select>}
      <output aria-live="polite">{total}개 항목</output>
      {hint&&<span className="sh-hint">{hint}</span>}
      {mode==='models'&&(!term||term.model)&&<button title="3D 모형과 절편을 나란히 열기" onClick={()=>go('cut/'+(term?.model||'GI-01'))}>3D 조직 절단<ChevronRight/></button>}
      {mode==='hem'&&<button onClick={()=>go('blood/neutrophil/model')}>혈액도말 3D</button>}
      {mode==='stain'&&<div className="sh-shortcuts"><button onClick={()=>go('panel')}>림프종 11장 비교</button><button onClick={()=>go('start/mol/lab')}>분자검사 판독<ChevronRight/></button></div>}
      <div className="sh-layout" role="group" aria-label="보기 방식">
        <button aria-pressed={!grid} aria-label="목록으로 보기" title="목록으로 보기" onClick={()=>arrange(false)}><List/></button>
        <button aria-pressed={grid} aria-label="사진으로 보기" title="사진으로 보기" onClick={()=>arrange(true)}><Grid2X2/></button>
      </div>
    </div>
    {subject&&<div className="su-cross"><button onClick={()=>go('start/topic/'+subject)}>{term.name} 관련 자료 모아보기<ChevronRight/></button></div>}
    {issue&&<p role="status">이 브라우저에서는 즐겨찾기를 저장할 수 없습니다.</p>}
    {total===0&&<div className="sh-nothing">
      <strong>{selected||term?'이 조건에 맞는 자료가 없습니다.':'일치하는 학습 자료가 없습니다.'}</strong>
      {selected||term?<button onClick={()=>change('','')}>필터 초기화</button>:<p>장기명이나 검사명으로 검색하세요. 예를 들어 사구체, 과립구, EGFR로 찾아볼 수 있습니다.</p>}
    </div>}
    <div className={'sh-results'+(grid?' sh-gallery':'')} data-mode={mode}>
    {rows.slice(0,limit).map(r=>{
      const code=r.code
      const results=r.exam&&log[r.exam],passed=results?.filter(s=>s==='passed').length??0
      const target=r.exam&&results?.length===stepKeys[r.exam].length&&selected===retry?revisit(r.exam,results.indexOf('review')):r.path
      const category=r.id==='pairs'&&r.paired?readPair:r.id==='hem'||r.id==='stain'?r.group:mode||r.id==='models'?r.type:r.category
      return <div key={r.key} className="sh-item" data-id={r.key} data-type={r.type}>
        <button className="sh-open" onClick={()=>go(target)} title={r.title+' · '+r.note}>
          <span className={'sh-thumb'+(r.id==='models'||r.id==='lab'||r.id==='mol'?' sh-mini-model':'')+(r.paired?' sh-half':'')}>
            {r.poster?<img src={r.poster} alt="" loading="lazy" decoding="async"/>:r.id==='practice'?<GraduationCap/>:<LibraryBig/>}
            {r.paired&&<img src={r.paired} alt="" loading="lazy" decoding="async"/>}
          </span>
          <strong>{r.title}</strong><span className="sh-kind">{category}{code?' · PS-'+r.number:''}
            {results&&<span className="sh-scores">{passed===results.length?'모두 맞힘':passed+' / '+results.length+' 맞힘'}{needsReview(r)?' · 복습':''}</span>}</span>
          <span className="sh-note">{r.note}</span><ChevronRight/>
        </button>
        {code&&<button className="sh-star" aria-label={r.title+' 즐겨찾기'} aria-pressed={stars.includes(code)} onClick={()=>favorite(code)}>
          <Star fill={stars.includes(code)?'currentColor':'none'}/>
        </button>}
      </div>
    })}
    </div>
    {total>limit&&<button className="sh-expand" onClick={()=>show(n=>n+32)}>더 보기　{limit} / {total}</button>}
  </section>
}
