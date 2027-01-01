import {useLayoutEffect,useEffect,useState} from 'react'
import {ArrowUpRight,Microscope,Search} from 'lucide-react'
import shelves from '../../PLAN.md?subjects-anatomy'
import {previous,track} from '../start/history'
import {useThumbnails} from '../useThumbnails'
import {usePageBack} from '../usePageBack'
import {series as studies} from '../sections/directory'
import {normalizeAnatomy} from './terms'
import AtlasNav from './AtlasNav'

const names={list:'장기 해부',units:'조직 도해',cells:'세포 전자현미경'}
const placeholders={list:'장기, 구조명, UBERON 검색',units:'조직, 세포명, CL 검색',cells:'세포주, 소기관, 구조 검색'}
type Props={path:string;link:(id:string)=>void;go:(path:string)=>void;close:()=>void}
export default function AtlasShelf({path,link,go,close}:Props){
  const kind=path.split('/')[0] as keyof typeof shelves
  const [initial]=useState(previous)
  const [query,search]=useState(initial.query)
  const [section,group]=useState(initial.list.scope??'')
  const grid=useThumbnails()
  const entries=shelves[kind],name=names[kind]
  useEffect(()=>{document.title=name+' · 해부 아틀라스 — Patho Slide'},[name])
  useLayoutEffect(()=>{
    const el=grid.current
    if(el)el.scrollTop=initial.top
    track(initial)
    return ()=>{if(el)initial.top=el.scrollTop}
  },[])
  useLayoutEffect(()=>{
    if(initial.query!==query||(initial.list.scope??'')!==section)grid.current?.scrollTo(0,0)
    initial.query=query
    initial.list={scope:section}
  },[query,section])
  const q=normalizeAnatomy(query)
  const items=entries.filter(o=>(!section||o.group===section)&&o.index.includes(q))
  const groups=[...new Set(entries.map(o=>o.group))]
  usePageBack(close)
  return <main tabIndex={-1} className="ha-atlas" aria-label={name+' 목록'}>
    <AtlasNav {...{path,link,go}} title="해부 아틀라스" shelf back={close}/>
    <div className="ha-shelf">
      <div className="ha-catalog-head">
        <label><Search/><input type="search" value={query} onChange={e=>search(e.target.value)} placeholder={placeholders[kind]} aria-label="장기와 구조 검색"/></label>
        <select value={section} onChange={e=>group(e.target.value)} aria-label={kind==='cells'?'세포주 필터':'계통 필터'}>
          <option value="">{kind==='cells'?'모든 세포주':'전체 계통'}</option>
          {groups.map(g=><option key={g}>{g}</option>)}
        </select>
        <span role="status">{name}　{items.length} / {entries.length}</span>
      </div>
      {kind==='list'&&!section&&!q&&<nav className="ha-specimens" aria-label="인체 조직 3D 바로가기">
        <b>실제 조직 3D</b>
        <button onClick={()=>link('crypt/straight')} title="대장샘 · 논문 회전 영상과 광학 단면"><Microscope/>대장샘</button>
        <button onClick={()=>link('plexus/donor')} title="소아 결장 · 근층간신경총과 히르슈스프룽병"><Microscope/>신경총</button>
        {studies.map(s=><button key={s.id} onClick={()=>link('tissue/'+s.id)} title={s.name+' · '+s.method}>
          <Microscope/>{s.short}<span> · {s.method}</span>
        </button>)}
      </nav>}
      <div ref={grid} className={'ha-grid'+(kind==='units'?' hu-grid':'')}>
        {items.map(o=><button key={o.id} onClick={()=>link(o.id)}>
          <img decoding="async" data-src={o.image} alt=""/><b>{o.name}</b><span>{o.english}</span><span>{o.source}</span>
        </button>)}
        {!items.length&&<p>일치하는 자료가 없습니다. <button onClick={()=>{search('');group('')}}>검색 초기화</button></p>}
      </div>
    </div>
    <div className="ha-source">
      <span>{kind==='cells'?'배양 세포주 · 실제 전자현미경 단면과 주석에서 재구성한 표면':'교육용 해부 자료 · 구조 이름으로 검색할 수 있습니다.'}</span>
      <a href={kind==='cells'?'./specimens/em.html':'./specimens/human.html'} target="_blank" rel="noreferrer">출처 · CC BY 4.0<ArrowUpRight/></a>
    </div>
  </main>
}
