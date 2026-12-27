import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {BookOpenText,Box,ChevronDown,ChevronLeft,ChevronRight,CircleHelp,ClipboardList,Columns2,Cpu,Dna,Droplet,ExternalLink,FlaskConical,FolderOpen,GraduationCap,History,House,Layers3,LibraryBig,ListOrdered,MapPin,Microscope,Moon,Search,Star,Sun,X} from 'lucide-react'
import {loadView} from '../loadView'
import type {Props as BrowseProps} from './Browse'
import type {Menu} from './menu'
import type {Target} from '../recall/records'
import {hasPersonalData} from '../studio/storageKeys'
import {tissuePath} from '../sections/directory'
import {caseCount,isMode,modules,organs,readingCount,sampleCount,sectionFor} from './index'
import {previous,remember,type Leave,type Selection} from './history'
import './start.css'
import {SubjectNav,SubjectView,Suggestions,subjectFor} from './SubjectNav'

type Props={section:string;dark:boolean;toggle:()=>void;go:(path:string)=>void;library:()=>void;covered:boolean;launch:(target:Target)=>void}
type Go=Leave
const Digital=loadView(()=>import('./Digital'),<p role="status" className="sh-busy">개념 소개를 여는 중…</p>)
const Board=loadView(()=>import('../recall/ReviewBoard'),<p role="status" className="sh-busy">학습 기록을 여는 중…</p>)
const Tours=loadView(()=>import('../tour/Tours'),<p role="status" className="sh-busy">실습 안내를 여는 중…</p>)
// Fetch the renderer and the requested list in parallel. Do not bring a
// model catalogue, slide geometry or full-text search into other lists.
function collection(load:()=>Promise<{default:Menu}>){
  return loadView<BrowseProps>(async()=>{
    const [{default:List},{default:menu}]=await Promise.all([import('./Browse'),load()])
    return {default:props=><List {...props} menu={menu}/>}
  },<p role="status" className="sh-busy">학습 목록을 불러오는 중…</p>)
}
const lists={
  slides:collection(()=>import('../../PLAN.md?menu-slides')),
  pairs:collection(()=>import('../../PLAN.md?menu-pairs')),
  stain:collection(()=>import('../../PLAN.md?menu-stain')),
  hem:collection(()=>import('../../PLAN.md?menu-hem')),
  mol:collection(()=>import('../../PLAN.md?menu-mol')),
  models:collection(()=>import('../../PLAN.md?menu-models')),
  practice:collection(()=>import('../../PLAN.md?menu-practice')),
  all:collection(()=>import('../../PLAN.md?menu-all')),
}
if(location.hash.startsWith('#start/')){
  const key=location.hash.split('/')[1]
  if(key==='digital')Digital.prepare()
  else if(key==='guide')Tours.prepare()
  else if(key==='review')Board.prepare()
  else if(isMode(key))lists[key].prepare()
}
export const icons={slides:Microscope,pairs:Columns2,models:Box,stain:FlaskConical,hem:Droplet,mol:Dna,practice:GraduationCap}
const special=[
  ['stain','특수염색·IHC 대조'],
  ['hem','도말 세포 구분'],
  ['mol','검사 판독과 분자 3D'],
  ['practice','표본명 가리고 풀기']
] as const
const primary=[
  ['cut','대장으로 조작 익히기',['colon-normal-cutaway']],
  ['slides','실제 전장 '+sampleCount+'장',['home-kidney']],
  ['pairs','소견 '+readingCount+'종 · 증례 '+caseCount+'개',['home-mucosa','home-adenoma']],
  ['models','장기 48종 · 조직 · 세포',['human-heart']]
] as const

type Personal=ReturnType<(typeof import('./personal'))['saved']>
let personal:typeof import('./personal')|undefined
function readPersonal():Personal{
  return personal?.saved()??{lists:[[],[],[]],due:0}
}
function usePersonal(visible:boolean){
  const [data,refresh]=useState(readPersonal)
  const [failed,fail]=useState(false)
  useEffect(()=>{
    if(!visible)return
    let live=true
    async function update(){
      if(!personal&&!hasPersonalData())return
      try{
        const source=personal??await import('./personal')
        personal=source
        if(live){refresh(source.saved());fail(false)}
      }catch{if(live)fail(true)}
    }
    update()
    window.addEventListener('storage',update)
    return ()=>{live=false;window.removeEventListener('storage',update)}
  },[visible])
  return {data,failed}
}
function Launch({go,counts}:{go:Go;counts:number}){
  return <section aria-label="실습 선택" className="sh-launch">
    <div className="sh-primary">
      {primary.map(([id,number,pics])=>{
        const [title,detail]=id==='cut'?['3D 조직 절단','모형을 자르며 같은 위치의 슬라이드를 봅니다.']:modules[id]
        return <button key={id} className={'sh-task sh-'+id} onClick={()=>go(id==='cut'?'cut/GI-01/guide':sectionFor(id))}>
          <span className="sh-photo" aria-hidden>{pics.map(s=><img src={'./specimens/'+s+'.webp'} key={s} alt="" decoding="async" draggable="false"/>)}</span>
          <span className="sh-caption"><strong>{title}</strong><span>{detail}</span><small>{number}</small></span>
          <ChevronRight/>
        </button>
      })}
    </div>
    <div className="sh-other">
      {special.map(([id,sub])=>{
        const Icon=icons[id]
        return <button key={id} onClick={()=>go(sectionFor(id))} title={modules[id][1]}>
          <Icon/><span><strong>{modules[id][0]}</strong><small>{id==='practice'&&counts?'복습할 표본 '+counts+'장':sub}</small></span><ChevronRight/>
        </button>
      })}
    </div>
  </section>
}

function Organs({go:leave,initial}:{go:Go;initial:Selection}){
  const [expanded,expand]=useState(initial.expanded??'')
  const go=(path:string)=>leave(path,{expanded})
  return <div className="sh-organs">
    <div className="sh-organ sh-columns" aria-hidden><span>장기 · 표본 수</span><span>전장 표본</span><span>정상과 병변 비교</span><span>3D 모형과 절단</span><span>관련 실습</span></div>
    {organs.map(o=><div className="sh-organ" key={o.key} role="group" aria-label={o.name} data-expanded={expanded===o.key}>
      <button className="sh-disclose" aria-expanded={expanded===o.key} onClick={()=>expand(expanded===o.key?'':o.key)}>
        <strong>{o.name}</strong><small>{o.list.length}장</small>
        <span>{o.examples.join(' · ')||'정상 참고'}</span><ChevronDown/>
      </button>
      <button className="sh-name" title={o.name+' 관련 자료'} onClick={()=>go('start/topic/'+o.key)}>
        <span>{o.name}<small>{o.list.length}장</small></span><b>관련 자료</b><ChevronRight/>
      </button>
      <div className="sh-stack">
        <button onClick={()=>go('slide/'+o.normal)} title={o.normalTitle+' 열기'}><Microscope/>정상 참고</button>
        {o.second&&<button title={o.examples.join(' · ')} onClick={()=>go('start/slides/'+o.key+'/lesion')}>병변 {o.examples.length}장</button>}
      </div>
      <div className="sh-stack sh-comparison">
        {o.read?<button onClick={()=>go('atlas/read/'+o.read)} title={o.name+' 정상 참고와 병변 비교'}><Columns2/>{o.diagnosis}<b>비교</b></button>:<small>정상 참고만 제공</small>}
      </div>
      <div className="sh-stack sh-anatomy">
        {o.gross&&<button onClick={()=>go('anatomy/'+o.gross)} title={o.name+' 3D 해부'}><Box/>3D 해부</button>}
        {o.key==='colon'&&<button className="sh-real" title="사람 대장샘 회전 영상과 광학 단면 · 샘염·샘농양" onClick={()=>go('anatomy/crypt/straight')}>대장샘 3D</button>}
        {o.key==='colon'&&<button className="sh-real" title="근층간신경총 · 선천성 거대결장증" onClick={()=>go('anatomy/plexus/donor')}>신경총 3D</button>}
        {o.tissue&&<button className="sh-real" title={o.name+' 실측 조직의 단면과 3D'} onClick={()=>go(tissuePath(o.tissue!))}>실제 조직 3D</button>}
        <button className="sh-cut-link" onClick={()=>go('cut/'+o.model)} title={o.name+' 3D 모형과 모의 절편을 나란히 보기'}>3D 절단</button>
      </div>
      <div className="sh-stack sh-more">
        {o.task&&<button onClick={()=>go('atlas/cases/'+o.caseId)} title={o.task}>{o.task}</button>}
        {o.stain&&<button onClick={()=>go('atlas/stain/'+o.stain)} title={o.stainTitle}><FlaskConical/>{o.task?'염색':o.stainTitle}</button>}
        {!o.task&&!o.stain&&<button onClick={()=>go('start/models/'+o.key)}><Layers3/>관련 모형</button>}
      </div>
    </div>)}
  </div>
}

const views=['장기별 표본표','열어본 표본','즐겨찾기','저장한 시야'] as const
function Shelf({go,initial,personal:local}:{go:Go;initial:Selection;personal:Personal}){
  const [mode,setMode]=useState(initial.tab??0)
  const options=[organs,...local.lists]
  const list=local.lists[mode-1]??[]
  return <section className="sh-shelf" aria-label="장기와 내 표본">
    <div className="sh-select" role="group" aria-label="목록 선택">
      {views.map((name,i)=>{
        const Icon=[Layers3,History,Star,MapPin][i]
        return <button key={name} aria-pressed={mode===i} onClick={()=>setMode(i)}>
          <Icon/>{name}<span>{options[i].length}</span>
        </button>
      })}
    </div>
    {mode===0?<Organs go={go} initial={initial}/>:list.length?<div className="sh-list">
      {list.map(({route,label,caption,number},i)=><button key={i} onClick={()=>go('slide/'+route,{tab:mode})}>
        <small>PS-{number}</small><strong>{label}</strong>
            <span>{caption}</span><ChevronRight/>
      </button>)}
    </div>:<div className="sh-nothing">
      <strong>{['','열어본 표본이 없습니다.','별표를 표시한 표본이 없습니다.','저장한 시야가 없습니다.'][mode]}</strong>
      <p>{['','전장 슬라이드를 열면 이 기기의 표본 탭이 여기에 표시됩니다.','슬라이드 목록에서 표본 옆의 별을 눌러 추가하세요.','전장 슬라이드에서 원하는 곳을 확대하고 도구 막대의 관찰점 저장을 누르세요.'][mode]}</p>
      <button onClick={()=>go('start/slides')}><FolderOpen/>전장 표본 고르기</button>
    </div>}
  </section>
}

function Guide({close,go}:{close:()=>void;go:Go}){
  const el=useRef<HTMLDialogElement>(null)
  useEffect(()=>{const node=el.current!;node.showModal();return ()=>node.close()},[])
  const steps=[
    ['정상 구조 익히기','대장 점막을 열어 휠이나 두 손가락으로 확대합니다. 드래그해 샘을 따라가고 눈금으로 크기를 확인하세요.','정상 슬라이드 열기','slide/mucosa'],
    ['병변과 나란히 보기','두 표본에서 샘의 모양과 세포의 배열을 비교한 뒤 판독 근거를 확인하세요.','관융모샘종 비교','atlas/read/adenoma'],
    ['절단 방향 바꾸기','3D 모형을 돌려 보고 절단면을 옮겨 같은 샘이 다른 방향에서 어떻게 보이는지 확인하세요.','3D 조직 절단 따라 하기','cut/GI-01/guide'],
    ['스스로 판독하기','이름을 가리고 표본에서 근거를 찾은 뒤 답을 고릅니다. 복습 기록은 이 브라우저에 남습니다.','판독 연습 열기','slide/practice']
  ]
  return <dialog ref={el} className="sh-guide" aria-label="처음 사용하는 분께" onCancel={close}>
    <div><h2>처음 사용하는 분께</h2><button onClick={close} aria-label="안내 닫기"><X/></button></div>
    <button className="sh-walk" onClick={()=>{close();go('start/guide')}}><ListOrdered/>실습 따라 하기<ChevronRight/></button>
    <ol>{steps.map(([title,detail,label,path])=><li key={title}><strong>{title}</strong><p>{detail}</p>
      <button onClick={()=>{close();go(path)}}>{label}<ChevronRight/></button></li>)}</ol>
    <p>학습 기록에서 틀린 문항과 복습할 표본을 다시 열 수 있습니다.</p>
    <p>홈에서 장기·세포·조직·병리 항목을 고르면 관련 자료가 모입니다. 뷰어 왼쪽 위 로고는 홈으로, 주제 이름은 자료 목록으로 돌아갑니다. 사전과 아틀라스는 닫기 또는 Esc로 이전 화면을 불러옵니다.</p>
  </dialog>
}

// Keep the originating list mounted under a dialog. The browser Back action
// and explicit close both return to the same organ, query and scroll position.
export default function Start({section,dark,toggle,go,library,covered,launch}:Props){
  const [mode,group,filter]=section.split('/')
  const subject=mode==='topic'?subjectFor(group):undefined
  const touring=mode==='guide',reviewing=mode==='review',digital=mode==='digital'
  const page=isMode(mode)?mode:undefined
  const sub=page?modules[page]:undefined
  const [initial]=useState(previous)
  const [query,search]=useState(initial.query)
  const top=useRef(initial.top)
  const choices=useRef<Selection>(initial.query?{}:initial)
  const request=useRef('')
  const [guide,show]=useState(false)
  const input=useRef<HTMLInputElement>(null)
  const body=useRef<HTMLDivElement>(null)
  const finding=!!query.trim()
  const Browse=lists[!finding&&page?page:'all']
  const directory=!finding&&!page&&!touring&&!reviewing&&!digital
  const {data,failed}=usePersonal(directory&&!subject&&!covered)
  const title=digital?'디지털병리·AI':finding?'통합 검색':reviewing?'학습 기록':touring?'실습 따라 하기':sub?.[0]??'병리 자료 탐색'
  const home=()=>{
    show(false);search('')
    if(section)go('start')
    else if(body.current)body.current.scrollTop=0
  }
  useEffect(()=>{
    if(covered)return
    if(!digital||group!=='theory')document.title=(subject&&directory?subject.name+' · 전체 자료':title)+' — Patho Slide'
    const key=(e:KeyboardEvent)=>{
      if(guide||digital)return
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'||e.key==='/'&&e.target!==input.current){
        e.preventDefault();input.current?.focus();input.current?.select()
      }else if(e.key==='Escape'&&query&&!e.isComposing){search('');input.current?.focus()}
      else if(query&&!e.isComposing&&(e.key==='ArrowDown'||e.key==='ArrowUp')&&!e.altKey&&!e.ctrlKey&&!e.metaKey){
        const rows=Array.from(body.current?.querySelectorAll<HTMLButtonElement>('.sh-open')??[])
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
  },[title,guide,covered,query,digital,subject,directory])
  function restore(){
    if(body.current)body.current.scrollTop=initial.top
  }
  useLayoutEffect(()=>{
    if(body.current)body.current.scrollTop=top.current
    top.current=0
  },[section,query])
  function open(path:string,selection?:Selection){
    remember({...selection,query,top:body.current?.scrollTop??0})
    go(path)
    if(subject&&directory&&/^(?:cases\/|cut\/|slide\/|volume\/|model\/|[A-Z]+-\d+)/.test(path)){
      try{history.replaceState({...history.state,psSubject:{name:subject.name,key:subject.key}},'')}catch{ /* History may be restricted. */ }
    }
  }
  function submit(){
    if(!finding||covered||input.current!==document.activeElement)return
    const first=body.current?.querySelector<HTMLButtonElement>('.su-matches [data-exact=true],.sh-open')
    // A fast Enter on first search can precede the lazy search index.
    request.current=!first&&body.current?.querySelector('.sh-busy')?query:''
    first?.click()
  }
  function ready(){
    if(request.current&&query===request.current)submit()
    request.current=''
  }
  return <div className="sh-home">
    <header className="sh-header">
      <button className="sh-logo" onClick={home} aria-label="Patho Slide 홈"><img src="./mark.svg" alt="" width="24" height="24"/>Patho Slide</button>
      <nav aria-label="학습 공간">
        <button aria-current={directory?'page':undefined} onClick={home}><House/>홈</button>
        <button onClick={()=>open('atlas')}><BookOpenText/>병리 사전</button>
        <button onClick={()=>open('anatomy/list')}><Box/>해부 아틀라스</button>
        <button className="sh-computing" aria-current={digital?'page':undefined} onClick={()=>{if(!digital)open('start/digital');else if(body.current)body.current.scrollTop=0}}><Cpu/>디지털병리·AI</button>
        <button onClick={library} aria-label="전체 학습 목록"><LibraryBig/><span>전체 학습 목록</span><span className="sh-short">전체 목록</span></button>
      </nav>
      <div>
        <button className="sh-records" aria-label="학습 기록" title="학습 기록과 다시 풀기"
          aria-current={reviewing&&!finding?'page':undefined} onClick={()=>{search('');if(!reviewing)open('start/review')}}>
          <ClipboardList/><span>학습 기록</span>
        </button>
        <button onClick={()=>show(true)} aria-label="사용 안내"><CircleHelp/><span>사용 안내</span></button>
        <button aria-label={dark?'라이트 모드':'다크 모드'} onClick={toggle}>{dark?<Sun/>:<Moon/>}</button></div>
    </header>
    <div className="sh-scroll" ref={body}>
      <main className={'sh-frame'+(directory?' su-frame':'')}>
        {digital?<Digital home={home} lab={group} chapter={filter} go={go}/>:<>
        <section className="sh-head" aria-label="학습 자료 검색">
          <div>
            {(page||finding||touring||reviewing)&&<button className="sh-back" onClick={home}><ChevronLeft/>홈</button>}
            <div className="sh-title"><h1>{title}</h1>
              {!page&&!finding&&!touring&&!reviewing&&<button className="sh-walk" onClick={()=>open('start/guide')}>
                <ListOrdered/>실습 따라 하기<ChevronRight/>
              </button>}
            </div>
            {!finding&&<p>{reviewing?'틀린 문항과 복습할 표본을 모아 주제별로 다시 풀 수 있습니다.':touring?'주제를 고르고 원하는 단계부터 시작하세요. 각 화면에서 관찰한 내용을 한 문제로 확인합니다.':page==='pairs'?'나란히 놓인 사진은 왼쪽이 정상 참고, 오른쪽이 병변입니다.':sub?.[1]??'장기나 세포를 고르면 관련 슬라이드, 3D 모형과 검사 자료가 한곳에 모입니다.'}</p>}
          </div>
          <div className="sh-search" role="search">
            <Search/>
            <input ref={input} type="search" aria-label="통합 검색" placeholder="장기, 세포, 질환, 염색, 유전자 검색" autoComplete="off" spellCheck={false}
              value={query} maxLength={92} onFocus={lists.all.prepare}
              onChange={e=>{request.current='';search(e.target.value)}} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();submit()}}}/>
            {query?<button aria-label="검색어 지우기" onClick={()=>{search('');input.current?.focus()}}><X/></button>:<kbd>Ctrl K</kbd>}
          </div>
        </section>
        {finding&&<Suggestions query={query} go={open}/>}
        {reviewing&&!finding?<Board go={open} launch={launch} covered={covered}/>:
        touring&&!finding?<Tours key={group} id={group} go={open}/>:finding||page?<Browse key={finding?'query/'+query.trim():section} mode={finding?undefined:page} group={group} filter={filter} query={query.trim()} initial={finding?(query===initial.query?initial:{}):choices.current}
          preserve={state=>{choices.current=state}} ready={ready} go={open}/>:
          <>
            <div className="su-workspace">
              <SubjectNav active={subject} go={open}/>
              {subject?<SubjectView subject={subject} go={open} initial={initial} restore={restore}/>:
                <div className="su-tools"><h2>자료별 바로가기</h2><Launch go={open} counts={data.due}/></div>}
            </div>
            {!subject&&<>{failed&&<p role="status">저장한 기록을 열 수 없습니다. 새로고침 후 다시 확인하세요.</p>}<Shelf go={open} initial={initial} personal={data}/></>}
          </>}
        </>}
      </main>
    </div>
    <footer className="sh-foot"><span>전공의 학습용 · 전문의 검토 전 · 진단에 사용할 수 없습니다.</span>
      <a href="./sources.html" target="_blank" rel="noreferrer">자료 출처<ExternalLink/></a>
    </footer>
    {guide&&<Guide close={()=>show(false)} go={open}/>}
  </div>
}
