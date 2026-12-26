import {useEffect,useLayoutEffect,useState} from 'react'
import {Box,ChevronRight,Grid2X2,List,GraduationCap,LibraryBig,Microscope,Star,type LucideIcon} from 'lucide-react'
import {sections,byID,terms,normalize} from '../residentIndex'
import {organs3d} from '../human/atlas'
import {findCase} from '../cases/directory'
import {caseCover,stepKeys,revisit} from '../cases/thumbs'
import {isInvestigation,type Investigation} from '../cases/investigations'
import {changes,scores,scoreKey} from '../cases/score'
import {findStudy} from '../clinical/directory'
import {topics} from '../Library'
import {normalForReading,pairFor,type ScanKey} from '../wsi'
import {fields,kind,scanKeys,scanNumber,scanTopic,slideName} from '../studio/optics'
import {organName,readingFor,matchRows} from '../studio/slideIndex'
import {read,save} from '../studio/marks'
import type {Leave,Selection} from './history'
import {codes,organs,type Mode} from './index'
import {keys as marrowKeys} from '../marrow/dictionary'
import {groups,hints,routes,interpretation,structure,retry,reference,lesions,starred,readPair,compare,modelGroup,organStudy,singleStain,followUp,marrowCase,marrowFeature} from './groups'
import './browse.css'

type Row={key:string;id:string;category:string;type:string;title:string;note:string;poster?:string;paired?:string;group?:string;code?:ScanKey;index:string;path:string;icon:LucideIcon;topic?:string;exam?:Investigation}
const miniature=(key:ScanKey)=>'./specimens/slide-'+key+'.webp'
const slides:Row[]=scanKeys.map(code=>{
  const row=readingFor(code),organ=organName(code)
  const title=slideName(code)
  const note=fields(code).map(x=>x.title).join(' · ')
  return {key:'wsi-'+code,id:'slides',category:'전장 슬라이드',type:kind(code),title,note,code,icon:Microscope,
    path:'slide/'+code,poster:miniature(code),group:kind(code)===reference?reference:lesions,topic:scanTopic(code),
    index:normalize([title,code,organ,kind(code),note,'PS-'+scanNumber(code),row?.key===code?row.title+' '+row.english:''].join(' '))}
})
const dictionary:Row[]=sections.flatMap(s=>s.rows.map(row=>{
  const model=s.id==='models'?byID.get(row.id):undefined
  const id=s.id==='read'||s.id==='cases'?'pairs':s.id
  const lesson=s.id==='cases'?findCase(row.id):undefined
  const exam=lesson&&isInvestigation(lesson.id)?lesson.id:undefined
  const step=lesson?.organ??(s.id==='read'?pairFor(row.id as ScanKey).first:undefined)
  const specimen=s.id==='read'?row.id as ScanKey:undefined
  const peripheral=s.id==='hem'&&row.id.startsWith('pbc-')
  const stain=s.id==='stain'&&findStudy(row.id)
  const paired=specimen?miniature(specimen):undefined
  const poster=model?.poster??(lesson?caseCover(lesson.id):specimen?miniature(normalForReading(specimen)):
    s.id==='stain'?'./specimens/'+(stain?'assay-':'card-')+row.id+'.webp':
    s.id==='hem'?'./specimens/'+(peripheral?'smear-'+row.id.slice(4):'bm-guide-'+row.id)+'.webp':
    s.id==='mol'?'./specimens/pdb-'+row.id+'.webp':undefined)
  const group=model?modelGroup(model.type):specimen?readPair:lesson?(exam?interpretation:compare):
    s.id==='stain'?(stain?organStudy:singleStain):s.id==='hem'?(peripheral?'말초혈액':marrowKeys.includes(row.id)?marrowCase:marrowFeature):structure
  const type=model?.type??(exam?interpretation:id==='mol'?structure:id==='hem'?row.sub.split(' · ')[0]:s.label)
  return {key:s.id+'-'+row.id,id,type,exam,group,paired,category:exam?interpretation:s.label,title:row.title,note:row.sub,icon:s.icon,
    path:model?.path??'atlas/'+s.id+'/'+row.id,poster,topic:model?.topic??step,
    index:(terms.get(row)??'')+(exam?'분자병리검사판독문제':id==='mol'?'분자병리단백질3d신호경로':'')}
}))
const exercises:Row[]=topics.map(t=>({key:'lab-'+t.id,id:'lab',poster:byID.get(t.id)?.poster,type:t.id,category:'기초 실습',
  title:t.name,note:t.structures,index:normalize([t.id,t.name,t.english,t.structures,t.task].join(' ')),path:t.id,icon:LibraryBig}))
const extras:Row[]=[
  {key:'core',id:'stain',group:followUp,poster:'./specimens/tissue-acinus.webp',type:'같은 코어',category:'염색·검사',title:'췌장 · 기증 조직의 염색 3종',note:'H&E · 인슐린 · Ki-67 · 미세 CT',path:'anatomy/tissue/acinus/stains',icon:Microscope,
    index:normalize('췌장 이자 기증 췌도 인슐린 베타세포 pancreas pancreatic islet insulin ki67 Ki-67 H&E 미세CT SRµCT 면역염색 IHC')},
  {key:'panel',id:'stain',group:followUp,poster:'./specimens/lymph-he-thumb.webp',type:'연속 검사',category:'염색·검사',title:'림프종 · 11장 비교',note:'같은 증례의 H&E, 면역염색, EBER ISH',path:'panel',icon:Box,
    index:normalize('DLBCL lymphoma 림프종 11장 비교 H&E 면역염색 EBV EBER ISH BCL2 CD20 BCL6 Ki67 MUM1 TP53')},
  {key:'practice',id:'practice',type:'자가 학습',category:'판독 연습',title:'표본명 가리고 풀기',note:'관찰 근거와 감별을 기록하고 복습합니다.',path:'slide/practice',icon:GraduationCap,
    index:normalize('복습 판독 연습 퀴즈 표본명 가리고 풀기 문제')}
]
const all=[...slides,...dictionary,...extras,...exercises]
function searchRows(query:string){
  const q=normalize(query)
  if(!q)return []
  const alias=matchRows('','',query,[])
  const words=query.trim().split(/\s+/).map(normalize)
  const results:{row:Row;rank:number}[]=[]
  for(const row of all){
    const title=normalize(row.title),code=row.code
    const rank=title===q||row.id==='lab'&&normalize(row.type)===q?0:
      title.startsWith(q)?1:title.includes(q)?2:normalize(row.note).includes(q)?3:
      row.index.includes(q)||code&&alias.includes(code)?4:words.every(w=>row.index.includes(w))?5:99
    if(rank<99)results.push({row,rank})
  }
  return results.sort((a,b)=>a.rank-b.rank).map(x=>x.row)
}
const anatomical=organs3d.map(m=>({key:m.id,name:m.name,model:m.topic}))
const compared=organs.filter(o=>dictionary.some(r=>r.id==='pairs'&&r.topic===o.key))
const selectors={slides:'전체 분류',pairs:'전체 비교',models:'전체 모형과 도해',hem:'전체 혈액·골수',stain:'전체 검사',mol:'전체 분자병리',practice:'판독 연습'}
type Props={mode?:Mode;query:string;group:string;filter:string;go:Leave;initial:Selection;ready:()=>void;preserve:(state:Selection)=>void}
export default function Browse({mode,query,group,filter,go:leave,initial,preserve,ready}:Props){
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
  const choices=isSlide?organs:mode==='pairs'?compared:mode==='models'?anatomical:[]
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
  const list=mode?all.filter(r=>{
    if(r.id!==mode&&!(molecular&&r.exam))return false
    if(!term)return true
    if(r.code)return pairFor(r.code).first===organ
    if(mode==='models')return r.type==='장기 해부'?r.key==='models-gross-'+organ:r.topic===term.model
    return r.topic===organ
  }):searchRows(query)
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
      {mode==='hem'&&<button onClick={()=>go('blood/neutrophil/model')}>혈액도말 3D</button>}
      {mode==='stain'&&<div className="sh-shortcuts"><button onClick={()=>go('panel')}>림프종 11장 비교</button><button onClick={()=>go('start/mol/lab')}>분자검사 판독<ChevronRight/></button></div>}
      <div className="sh-layout" role="group" aria-label="보기 방식">
        <button aria-pressed={!grid} aria-label="목록으로 보기" title="목록으로 보기" onClick={()=>arrange(false)}><List/></button>
        <button aria-pressed={grid} aria-label="사진으로 보기" title="사진으로 보기" onClick={()=>arrange(true)}><Grid2X2/></button>
      </div>
    </div>
    {issue&&<p role="status">이 브라우저에서는 즐겨찾기를 저장할 수 없습니다.</p>}
    {total===0&&<div className="sh-nothing">
      <strong>{selected||term?'이 조건에 맞는 자료가 없습니다.':'일치하는 학습 자료가 없습니다.'}</strong>
      {selected||term?<button onClick={()=>change('','')}>필터 초기화</button>:<p>장기명이나 검사명으로 검색하세요. 예를 들어 사구체, 과립구, EGFR로 찾아볼 수 있습니다.</p>}
    </div>}
    <div className={'sh-results'+(grid?' sh-gallery':'')} data-mode={mode}>
    {rows.slice(0,limit).map(r=>{
      const Icon=r.icon,code=r.code
      const results=r.exam&&log[r.exam],passed=results?.filter(s=>s==='passed').length??0
      const target=r.exam&&results?.length===stepKeys[r.exam].length&&selected===retry?revisit(r.exam,results.indexOf('review')):r.path
      const category=r.id==='pairs'&&r.paired?readPair:r.id==='hem'||r.id==='stain'?r.group:mode||r.id==='models'?r.type:r.category
      return <div key={r.key} className="sh-item" data-id={r.key} data-type={r.type}>
        <button className="sh-open" onClick={()=>go(target)} title={r.title+' · '+r.note}>
          <span className={'sh-thumb'+(r.id==='models'||r.id==='lab'||r.id==='mol'?' sh-mini-model':'')+(r.paired?' sh-half':'')}>
            {r.poster?<img src={r.poster} alt="" loading="lazy" decoding="async"/>:<Icon/>}
            {r.paired&&<img src={r.paired} alt="" loading="lazy" decoding="async"/>}
          </span>
          <strong>{r.title}</strong><span className="sh-kind">{category}{code?' · PS-'+scanNumber(code):''}
            {results&&<span className="sh-scores">{passed===results.length?'모두 맞힘':passed+' / '+results.length+' 맞힘'}{needsReview(r)?' · 복습':''}</span>}</span>
          <span className="sh-note">{r.note}</span><ChevronRight/>
        </button>
        {code&&<button className="sh-star" aria-label={slideName(code)+' 즐겨찾기'} aria-pressed={stars.includes(code)} onClick={()=>favorite(code)}>
          <Star fill={stars.includes(code)?'currentColor':'none'}/>
        </button>}
      </div>
    })}
    </div>
    {total>limit&&<button className="sh-expand" onClick={()=>show(n=>n+32)}>더 보기　{limit} / {total}</button>}
  </section>
}
