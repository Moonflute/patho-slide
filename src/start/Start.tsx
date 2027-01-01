import Missing from '../Missing'
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {ArrowDown,ChevronRight,ExternalLink,Search,X} from 'lucide-react'
import {loadView} from '../loadView'
import type {Props as BrowseProps} from './Browse'
import type {Menu} from './menu'
import type {Target} from '../recall/records'
import {isMode,modules} from './index'
import {previous,track,type Leave,type Selection} from './history'
import './start.css'
import {pageFor,subjectFor} from './subjectPage'
import {Book,Cuts,Directory} from './Directory'
import outline from '../../PLAN.md?subjects-outline'
import {locate} from './outline'
import './directory.css'

type Props={section:string;go:(path:string)=>void;launch:(target:Target)=>void}
const Saved=loadView(()=>import('./Saved'),<p role="status" className="sh-busy">내 자료를 여는 중…</p>)
const Digital=loadView(()=>import('./Digital'),<p role="status" className="sh-busy">개념 소개를 여는 중…</p>)
const Board=loadView(()=>import('../recall/ReviewBoard'),<p role="status" className="sh-busy">학습 기록을 여는 중…</p>)
const Tours=loadView(()=>import('../tour/Tours'),<p role="status" className="sh-busy">실습 안내를 여는 중…</p>)
// Fetch the renderer and the requested list in parallel. Do not bring a
// model catalogue, slide geometry or full-text search into other lists.
function collection(load:()=>Promise<{default:Menu}>){
  return loadView<BrowseProps>(async()=>{
    const [{default:List},{default:menu}]=await Promise.all([import('./Browse'),load()])
    return {default:props=><List {...props} menu={menu}/>}
  },<p role="status" className="sh-busy">목록을 불러오는 중…</p>)
}
const lists={
  slides:collection(()=>import('../../PLAN.md?menu-slides')),
  pairs:collection(()=>import('../../PLAN.md?menu-pairs')),
  stain:collection(()=>import('../../PLAN.md?menu-stain')),
  hem:collection(()=>import('../../PLAN.md?menu-hem')),
  mol:collection(()=>import('../../PLAN.md?menu-mol')),
  models:collection(()=>import('../../PLAN.md?menu-models')),
  all:loadView<BrowseProps>(()=>import('./SubjectNav'),<p role="status" className="sh-busy">검색하는 중…</p>),
}
if(location.hash.startsWith('#start/')){
  const key=location.hash.split('/')[1]
  if(key==='topic')pageFor(subjectFor(location.hash.split('/')[2])).prepare()
  else if(key==='saved')Saved.prepare()
  else if(key==='digital')Digital.prepare()
  else if(key==='guide')Tours.prepare()
  else if(key==='review')Board.prepare()
  else if(isMode(key))lists[key].prepare()
}

const help=[
  ['구조에서 찾기','홈에서 신장을 고르면 전체 자료가 열립니다. 사구체, 세뇨관, 종양 중 하나를 선택해 그 주제의 단면과 검사만 볼 수 있습니다.','신장 자료','start/topic/kidney'],
  ['교과서 순서로 찾기','병리 사전에서 분야와 장을 선택합니다. 한글·영문 이름이나 유전자명은 통합 검색에서 찾을 수 있습니다.','병리 사전','atlas'],
  ['슬라이드 관찰','전장 표본을 드래그해 이동하고 휠이나 두 손가락으로 확대합니다. 관찰점을 저장하면 내 자료에서 그 시야를 다시 열 수 있습니다.','대장 점막','slide/mucosa'],
  ['정상과 병변 비교','같은 장기의 정상 참고 표본과 병변을 좌우에 놓고 같은 폭에서 관찰합니다. 두 표본은 서로 다른 검체입니다.','관융모샘종 비교','atlas/read/adenoma'],
  ['조직 절단','모형에서 절단면의 깊이와 각도를 바꾸면 옆의 모의 절편이 달라집니다. 해부 아틀라스에서는 장기별 구조와 조직 도해도 볼 수 있습니다.','대장 절단','cut/GI-01'],
  ['디지털병리·AI','슬라이드 스캔과 영상 처리, 모델 추론의 원리를 읽고 설정을 바꿔 결과가 어떻게 달라지는지 확인합니다.','디지털병리·AI','start/digital']
]
function Help({go}:{go:Leave}){
  return <div className="ix-help">{help.map(([label,detail,action,path])=><section key={path}>
    <h2>{label}</h2><p>{detail}</p><button onClick={()=>go(path)}>{action}<ChevronRight/></button>
  </section>)}</div>
}

export default function Start({section,go,launch}:Props){
  const [mode,group,filter]=section.split('/')
  const subject=mode==='topic'?subjectFor(group):undefined
  const SubjectView=pageFor(subject)
  const item=subject&&filter?locate(outline,subject.key)?.unit.entries.find(t=>t.id===filter):undefined
  const touring=mode==='guide',reviewing=mode==='review',digital=mode==='digital'
  const page=isMode(mode)?mode:undefined
  const sub=page?modules[page]:undefined
  const initial=useMemo(previous,[section])
  const [query,search]=useState(initial.query)
  const position=useRef({...initial})
  const restored=useRef(!initial.top)
  const lastQuery=useRef(query)
  const request=useRef('')
  const input=useRef<HTMLInputElement>(null)
  const body=useRef<HTMLDivElement>(null)
  const finding=!!query.trim()
  const Browse=lists[!finding&&page?page:'all']
  const meta:Record<string,string[]>={
    dictionary:['병리 사전','세포와 조직부터 병리 총론, 장기별 병리까지 교과서 순서로 찾습니다.'],
    cuts:['3D 조직 절단','구조를 골라 모형을 회전하고 절단 방향과 깊이에 따른 모의 절편을 확인합니다.'],
    help:['사용 안내','상단 메뉴는 모든 화면에서 같습니다. Ctrl K로 어디서든 검색할 수 있습니다.'],
    saved:['내 자료','이 브라우저에 저장된 표본, 소견과 관찰점입니다.'],
    search:['통합 검색','장기, 세포, 질환, 염색법, 유전자명으로 찾을 수 있습니다.'],
    topic:[item?.name??subject?.name??'주제를 찾을 수 없습니다.',subject?'':'병리 사전의 전체 목차에서 다시 선택하세요.'],
    digital:['디지털병리·AI'],guide:['실습 안내'],review:['이전 기록']
  }
  const [title,detail]=finding?['통합 검색','']:sub??meta[mode]??['병리 자료 탐색','장기나 세포별로 슬라이드, 3D 모형과 검사 소견을 봅니다.']
  const topic=!!subject&&!finding
  useEffect(()=>{
    if(!digital)document.title=title+' — Patho Slide'
    if(mode==='search'&&!initial.query)input.current?.focus()
  },[mode,title])
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(digital||e.defaultPrevented||document.querySelector('dialog[open]'))return
      if(e.key==='/'&&!e.isComposing&&!(e.target as Element)?.closest('input,textarea,select,[contenteditable]')){
        e.preventDefault();input.current?.focus();input.current?.select()
      }else if(e.key==='Escape'&&query&&!e.isComposing){search('');input.current?.focus()}
      else if(query&&!e.isComposing&&(e.key==='ArrowDown'||e.key==='ArrowUp')&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
        const rows=Array.from(body.current?.querySelectorAll<HTMLButtonElement>('.su-matches button,.sh-open')??[])
        const at=e.target===input.current?-1:rows.indexOf(e.target as HTMLButtonElement)
        if(!rows.length||at<0&&e.target!==input.current)return
        const next=at+(e.key==='ArrowDown'?1:-1)
        if(next<0&&at<0)return
        e.preventDefault()
        if(next<0)input.current?.focus()
        else if(rows[next])rows[next].focus()
        else body.current?.querySelector<HTMLButtonElement>('.sh-expand')?.focus()
      }
    }
    document.addEventListener('keydown',key)
    return ()=>document.removeEventListener('keydown',key)
  },[query,digital])
  function preserve(state:Selection){
    if(finding)position.current.results=state
    else position.current.list=state
  }
  function restore(){
    if(restored.current||!body.current)return
    body.current.scrollTop=initial.top
    restored.current=true
  }
  useLayoutEffect(()=>{
    const el=body.current
    if(digital&&el){
      // The theory and experiment share a mounted workbench. Each history
      // entry still owns its own vertical position. Capture scrolling before
      // React hides a tall chapter and the shorter layout clamps scrollTop.
      const place={...initial}
      position.current=place
      track(place)
      const save=()=>{place.top=el.scrollTop}
      el.scrollTop=initial.top
      let resize:ResizeObserver|undefined
      if(initial.top>el.scrollTop+1&&el.firstElementChild&&'ResizeObserver' in window){
        resize=new ResizeObserver(()=>{
          el.scrollTop=initial.top
          if(el.scrollTop+1>=initial.top||!el.querySelector('[role=status]'))resize?.disconnect()
        })
        resize.observe(el.firstElementChild)
      }
      el.addEventListener('scroll',save)
      return ()=>{resize?.disconnect();el.removeEventListener('scroll',save)}
    }
    track(position.current)
    return ()=>{if(el)position.current.top=el.scrollTop}
  },[initial,digital])
  useLayoutEffect(()=>{
    if(digital)return
    const el=body.current
    if(lastQuery.current!==query){
      restored.current=true
      position.current.results={}
      lastQuery.current=query
      if(el)el.scrollTop=0
    }else if(!el?.querySelector('.sh-busy'))restore()
    position.current.query=query
  },[section,query])
  function open(path:string,selection?:Selection){
    if(selection)preserve(selection)
    go(path)
    const fromSubject=topic&&!path.startsWith('start/')&&path!=='atlas'&&!path.startsWith('atlas/index/')
    if(finding||fromSubject){
      const origin=finding?{psSearch:true}:{psSubject:{name:title,key:subject!.key}}
      try{history.replaceState({...history.state,...origin},'')}catch{ /* Restricted history. */ }
    }
  }
  function submit(){
    if(!finding||input.current!==document.activeElement)return
    const first=body.current?.querySelector<HTMLButtonElement>('.su-matches [data-exact=true],.sh-open')??body.current?.querySelector<HTMLButtonElement>('.su-matches button')
    // A fast Enter on first search can precede the lazy search index.
    request.current=!first&&body.current?.querySelector('.sh-busy')?query:''
    first?.click()
  }
  function ready(){
    if(request.current&&query===request.current)submit()
    request.current=''
  }
  if(mode==='topic'&&(!subject||filter&&!item)||mode==='dictionary'&&group&&!outline.some(p=>p.key===group&&(!filter||p.chapters.some(c=>c.key===filter))))return <Missing/>
  if(mode&&!page&&mode!=='explore'&&!Object.hasOwn(meta,mode))return <Missing/>
  return <div className="sh-home">
    <div className="sh-scroll" ref={body}>
      <main className={'sh-frame'+(topic?' su-frame':'')}>
        {digital?<Digital lab={group} chapter={filter} go={open}/>:<>
        <section className="sh-head" aria-label="자료 검색">
          <div>
            <div className="sh-heading">
              <h1>{topic?'병리 사전':title}</h1>
              {!finding&&(!mode||mode==='explore'||mode==='search')&&<button className="ix-skip" onClick={()=>{
                const target=document.querySelector<HTMLButtonElement>('.ix-media button')
                target?.focus({preventScroll:true})
                target?.closest('section')?.scrollIntoView({block:'start'})
              }}>자료별 바로가기<ArrowDown/></button>}
            </div>
            {detail&&<p>{detail}</p>}
          </div>
          <div className="sh-search" role="search">
            <Search/>
            <input ref={input} type="search" aria-label="통합 검색" placeholder="장기, 세포, 질환, 염색, 유전자 검색" autoComplete="off" spellCheck={false}
              value={query} maxLength={92} onFocus={lists.all.prepare}
              onChange={e=>{request.current='';search(e.target.value)}} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();submit()}}}/>
            {query?<button aria-label="검색어 지우기" onClick={()=>{search('');input.current?.focus()}}><X/></button>:<kbd>Ctrl K</kbd>}
          </div>
        </section>
        {reviewing&&!finding?<Board go={open} launch={launch} covered={false}/>:
        touring&&!finding?<Tours key={group} id={group} go={open}/>:finding||page?<Browse key={finding?'query/'+query.trim():section} mode={finding?undefined:page} group={group} filter={filter} query={query.trim()} initial={finding?(query===lastQuery.current?position.current.results:{}):position.current.list}
          preserve={preserve} ready={ready} restore={restore} go={open}/>:
          topic?<SubjectView subject={subject} topic={filter} go={open} initial={position.current.list} preserve={preserve} restore={restore}/>:
          mode==='saved'?<Saved go={open} initial={position.current.list} preserve={preserve} restore={restore}/>:
          mode==='help'?<Help go={open}/>:mode==='cuts'?<Cuts go={open}/>:
          mode==='dictionary'?<Book go={open} volume={group} chapter={filter}/>:
          <Directory active={mode==='explore'?group:undefined} go={open}/>}
        </>}
      </main>
    </div>
    <footer className="sh-foot"><span>교육용 자료 · 진단에 사용할 수 없습니다.</span>
      <a href="./sources.html" target="_blank" rel="noreferrer">자료 출처<ExternalLink/></a>
    </footer>
  </div>
}
