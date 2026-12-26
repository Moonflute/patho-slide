import {useState} from 'react'
import {Box,ChevronRight,GraduationCap,LibraryBig,Microscope,Star,type LucideIcon} from 'lucide-react'
import {sections,byID,terms,normalize} from '../residentIndex'
import {organs3d} from '../human/atlas'
import {findCase} from '../cases/directory'
import {findStudy} from '../clinical/directory'
import {topics} from '../Library'
import {pairFor,type ScanKey} from '../wsi'
import {fields,kind,scanKeys,scanNumber,scanTopic,slideName} from '../studio/optics'
import {organName,readingFor,matchRows} from '../studio/slideIndex'
import {read,save} from '../studio/marks'
import type {Leave,Selection} from './history'
import {codes,organs,type Mode} from './index'

type Row={key:string;id:string;category:string;type:string;title:string;note:string;poster?:string;code?:ScanKey;index:string;path:string;icon:LucideIcon;topic?:string}
const slides:Row[]=scanKeys.map(code=>{
  const row=readingFor(code),organ=organName(code)
  const title=slideName(code)
  const note=fields(code).map(x=>x.title).join(' · ')
  return {key:'wsi-'+code,id:'slides',category:'전장 슬라이드',type:kind(code),title,note,code,icon:Microscope,
    path:'slide/'+code,poster:'./wsi/'+code+'/0/0/0.webp',topic:scanTopic(code),
    index:normalize([title,code,organ,kind(code),note,'PS-'+scanNumber(code),row?.key===code?row.title+' '+row.english:''].join(' '))}
})
const dictionary:Row[]=sections.flatMap(s=>s.rows.map(row=>{
  const model=s.id==='models'?byID.get(row.id):undefined
  const id=s.id==='read'||s.id==='cases'?'pairs':s.id
  const step=s.id==='cases'?findCase(row.id)?.organ:s.id==='read'?pairFor(row.id as ScanKey).first:undefined
  const poster=model?.poster??(s.id==='stain'?'./specimens/'+(findStudy(row.id)?'assay-':'card-')+row.id+'.webp':
    s.id==='hem'&&row.id.startsWith('pbc-')?'./specimens/smear-'+row.id.slice(4)+'.webp':undefined)
  const type=model?.type??(id==='hem'?row.sub.split(' · ')[0]:s.label)
  return {key:s.id+'-'+row.id,id,type,category:s.label,title:row.title,note:row.sub,icon:s.icon,
    path:model?.path??'atlas/'+s.id+'/'+row.id,poster,topic:model?.topic??step,
    index:terms.get(row)??''}
}))
const exercises:Row[]=topics.map(t=>({key:'lab-'+t.id,id:'lab',type:t.id,category:'기초 실습',
  title:t.name,note:t.structures,index:normalize([t.id,t.name,t.english,t.structures,t.task].join(' ')),path:t.id,icon:LibraryBig}))
const extras:Row[]=[
  {key:'core',id:'stain',type:'같은 코어',category:'염색·검사',title:'췌장 · 기증 조직의 염색 3종',note:'H&E · 인슐린 · Ki-67 · 미세 CT',path:'anatomy/tissue/acinus/stains',icon:Microscope,
    index:normalize('췌장 이자 기증 췌도 인슐린 베타세포 pancreas pancreatic islet insulin ki67 Ki-67 H&E 미세CT SRµCT 면역염색 IHC')},
  {key:'panel',id:'stain',type:'연속 검사',category:'염색·검사',title:'림프종 · 11장 비교',note:'같은 증례의 H&E, 면역염색, EBER ISH',path:'panel',icon:Box,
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
const selectors={slides:'전체 분류',pairs:'전체 비교',models:'전체 모형과 도해',hem:'전체 혈액·골수',stain:'전체 검사',mol:'전체 분자기전',practice:'판독 연습'}
type Props={mode?:Mode;query:string;group:string;filter:string;go:Leave;initial:Selection}
export default function Browse({mode,query,group,filter,go:leave,initial}:Props){
  const isSlide=mode==='slides'
  const choices=isSlide?organs:mode==='pairs'?compared:mode==='models'?anatomical:[]
  const found=organs.find(o=>o.key===group)
  const [organ,pick]=useState(initial.organ??(mode==='models'&&found?.gross?found.gross:choices.some(c=>c.key===group)?group:''))
  const [subset,select]=useState(initial.subset??(mode==='slides'&&filter==='lesion'?'병변 전체':''))
  const [limit,show]=useState(initial.limit??32)
  const go=(path:string)=>leave(path,{organ,subset,limit})
  const [stars,set]=useState(()=>read('stars',[],codes))
  const [issue,warn]=useState(false)
  const term=choices.find(o=>o.key===organ)
  const list=mode?all.filter(r=>{
    if(r.id!==mode)return false
    if(!term)return true
    if(r.code)return pairFor(r.code).first===organ
    if(mode==='models')return r.type==='장기 해부'?r.key==='models-gross-'+organ:r.topic===term.model
    return r.topic===organ
  }):searchRows(query)
  const kindOf=(r:Row)=>mode?r.type:r.category
  const options=[...new Set(list.map(kindOf))]
  if(isSlide)options.push('병변 전체','즐겨찾기')
  const selected=options.includes(subset)?subset:''
  const rows=selected?list.filter(row=>{
    if(isSlide&&selected==='병변 전체')return row.type!=='정상 참고'
    if(isSlide&&selected==='즐겨찾기')return stars.includes(row.code!)
    return kindOf(row)===selected
  }):list
  const total=rows.length
  function favorite(k:ScanKey){
    const next=stars.includes(k)?stars.filter(v=>v!==k):[...stars,k]
    set(next)
    warn(!save('stars',next))
  }
  return <section className="sh-browse" aria-label="학습 자료 목록">
    <div className="sh-filters">
      {choices.length>0&&<select value={organ} aria-label="장기 선택" onChange={e=>{pick(e.target.value);select('');show(32)}}>
        <option value="">모든 장기</option>
        {choices.map(o=><option key={o.key} value={o.key}>{o.name}</option>)}
      </select>}
      {options.length>1&&<select value={selected} aria-label="자료 종류" onChange={e=>{select(e.target.value);show(32)}}>
        <option value="">{mode?selectors[mode]:'전체 자료'}</option>
        {options.map(s=><option key={s}>{s}</option>)}
      </select>}
      <output aria-live="polite">{total}개 항목</output>
      {mode==='models'&&<button onClick={()=>go('atlas/models')}><Box/>그림으로 보기</button>}
      {mode==='pairs'&&<span>소견 비교는 정상과 병변을, 증례 비교는 사례별 판독 근거를 다룹니다.</span>}
      {mode==='hem'&&<button onClick={()=>go('blood/neutrophil/model')}>혈액도말 3D</button>}
      {mode==='stain'&&<button onClick={()=>go('panel')}>림프종 11장 비교</button>}
    </div>
    {issue&&<p role="status">이 브라우저에서는 즐겨찾기를 저장할 수 없습니다.</p>}
    {total===0&&<div className="sh-nothing">
      <strong>{selected||term?'이 조건에 맞는 자료가 없습니다.':'일치하는 학습 자료가 없습니다.'}</strong>
      {selected||term?<button onClick={()=>{pick('');select('')}}>필터 초기화</button>:<p>장기명이나 검사명으로 검색하세요. 예를 들어 사구체, 과립구, EGFR로 찾아볼 수 있습니다.</p>}
    </div>}
    {rows.slice(0,limit).map(r=>{
      const Icon=r.icon,code=r.code
      const category=mode||r.id==='models'?r.type:r.category
      return <div key={r.key} className="sh-item" data-id={r.key}>
        <button className="sh-open" onClick={()=>go(r.path)} title={r.title+' · '+r.note}>
          <span className={'sh-thumb'+(r.id==='models'?' sh-mini-model':'')}>
            {r.poster?<img src={r.poster} alt="" loading="lazy" decoding="async"/>:<Icon/>}
          </span>
          <strong>{r.title}</strong><span className="sh-kind">{category}{code?' · PS-'+scanNumber(code):''}</span>
          <span className="sh-note">{r.note}</span><ChevronRight/>
        </button>
        {code&&<button className="sh-star" aria-label={slideName(code)+' 즐겨찾기'} aria-pressed={stars.includes(code)} onClick={()=>favorite(code)}>
          <Star fill={stars.includes(code)?'currentColor':'none'}/>
        </button>}
      </div>
    })}
    {total>limit&&<button className="sh-expand" onClick={()=>show(n=>n+32)}>더 보기　{limit} / {total}</button>}
  </section>
}
