import Missing from '../Missing'
import {usePageBack} from '../usePageBack'
import {useEffect,useRef,useState} from 'react'
import {ChevronLeft,ChevronRight,Columns3,ExternalLink,Microscope,PanelLeft,PanelRight,Ruler,Scan,SquareDashed} from 'lucide-react'
import {cases} from './cases'
import {featureAt,peripheral} from './atlas'
import {advance,defaults,here,name,pad,parse,pathFor,scope,tracks,type Filter,type Site} from './catalog'
import {fields} from './fields'
import MicroscopeView from './Microscope'
import {Counter,Film,Guide,Ladder,SearchPanel} from './Panels'
import {loadView} from '../loadView'
const Exercise=loadView(()=>import('./Exercise'))
import '../blood/blood.css'
import './marrow.css'

type Props={route:string;close:()=>void;go:(s:string)=>void}
const small=(side:string)=>matchMedia(side==='left'?'(max-width: 995px)':'(max-width: 835px)').matches

export default function Marrow(props:Props){
  const [,id]=props.route.split('/')
  if(id&&id!=='practice'&&!fields.some(f=>f.id===id))return <Missing list="start/hem" label="혈액·골수 목록"/>
  return <Viewer {...props}/>
}
function Viewer({route,close,go}:Props){
  const modal=useRef<HTMLElement>(null)
  const [p,show]=useState(()=>parse(route))
  const {at}=p,{field:f,index,kind}=at,note=cases[f.group]
  const [filter,limit]=useState<Filter>('field')
  const [outlines,overlay]=useState(false),[measure,tool]=useState(false)
  const [series,steps]=useState<number|null>(null)
  const [test,practice]=useState(route==='marrow/practice')
  const [drawer,cover]=useState<'left'|'right'|'none'>('none')
  const [left,tree]=useState(true),[right,guide]=useState(true)
  useEffect(()=>{
    const d=modal.current!,title=document.title
    d.querySelector('h2')?.focus({preventScroll:true})
    function reset(){if(!small('left'))cover('none')}
    window.addEventListener('resize',reset)
    return ()=>{window.removeEventListener('resize',reset);document.title=title}
  },[])
  useEffect(()=>{
    const path=test?'marrow/practice':pathFor(p)
    document.title=(test?'분류 연습':note.abbr+' · '+name(kind))+' · 골수도말 — Patho Slide'
    if(/^#marrow(?:\/|$)/.test(location.hash)&&location.hash!=='#'+path)
      history.replaceState(history.state,'',location.pathname+location.search+'#'+path)
  },[p,test])
  function toggle(which:'left'|'right'){
    if(small(which))cover(drawer===which?'none':which)
    else if(which==='left')tree(!left)
    else guide(!right)
  }
  function visit(i:number){
    cover('none');tool(false);limit('field')
    show(here(defaults[(i+fields.length)%fields.length],'auto'))
  }
  function select(s:Site,next?:Filter,focus=true){
    cover('none');tool(false)
    const value=next??(scope(at,filter).includes(s)?filter:'field')
    limit(value)
    show(here(s,focus?'cell':'keep'))
  }
  function change(next:Filter){
    const options=scope(at,next)
    select(options.includes(at)?at:options[0],next)
  }
  function move(by:number){select(advance(scope(at,filter),at,by))}
  function ladder(){
    if(series!==null){steps(null);return}
    const i=tracks.findIndex(t=>t.members.some(s=>s.kind===at.kind))
    steps(Math.max(0,i))
  }
  useEffect(()=>{
    if(test)return
    function keys(e:KeyboardEvent){
      if(e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||/^(INPUT|SELECT|TEXTAREA)$/.test((e.target as HTMLElement).tagName))return
      if(e.key==='['||e.key===']')move(e.key===']'?1:-1)
      else if(e.key==='PageUp'||e.key==='PageDown')visit(index+(e.key==='PageUp'?-1:1))
      else if(e.key==='m'&&!e.repeat)tool(!measure)
      else if(e.key==='a'&&!e.repeat)overlay(!outlines)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown',keys)
    return ()=>window.removeEventListener('keydown',keys)
  })
  const pbc=peripheral(kind)
  usePageBack(()=>{
    if(drawer!=='none')cover('none')
    else if(measure)tool(false)
    else if(test)practice(false)
    else close()
  })
  return <main tabIndex={-1} ref={modal} className="bf-reader mr-reader" aria-label="골수도말">
    <header className="bf-title">
      <Microscope/><h2 tabIndex={-1}>골수도말</h2><i/>
      <strong>{test?'분류 연습':note.abbr}</strong>
      {!test&&<span>{note.ko}</span>}<div/>
      <span>Pappenheim　·　IDC</span>
      <button className="mr-blood" title="말초혈액 도말" onClick={()=>go('blood'+(!test&&pbc?'/'+pbc+'/1':''))}>말초혈액</button>
      <a title="자료 출처" href="./specimens/marrow.html" target="_blank" rel="noreferrer"><ExternalLink/></a>
      {!test&&<button className="mr-blood" onClick={()=>go('start/topic/HEM-03')}>골수 자료</button>}
      <button aria-label="골수에서 돌아가기" title="이전 화면 (Esc)" onClick={close}><ChevronLeft/></button>
    </header>
    <nav className="bf-tools" aria-label="골수도말 도구">
      {!test&&<button className="bf-edge" aria-label="시야와 분류" title="시야와 분류" onClick={()=>toggle('left')}><PanelLeft/></button>}
      <div className="bf-switch">
        <button aria-label="도말 탐색" title="도말 탐색" aria-pressed={!test&&series===null} onClick={()=>{practice(false);steps(null)}}><Scan/><span>도말 탐색</span></button>
        <button aria-label="성숙 단계" title="성숙 단계 나란히 보기" aria-pressed={!test&&series!==null} onClick={()=>{practice(false);if(!test||series===null)ladder()}}>
          <Columns3/><span>성숙 단계</span></button>
      </div>
      {!test&&<>
        <div className="bf-extra">
          <button title="전체 주석 표시 (A)" aria-pressed={outlines} aria-label="주석 표시" onClick={()=>overlay(!outlines)}>
            <SquareDashed/><span>주석</span></button>
          <button title="거리 측정 (M)" aria-pressed={measure} aria-label="거리 측정" onClick={()=>tool(!measure)}>
            <Ruler/><span>거리</span></button>
          <i/>
          <button title="이전 시야 (Page Up)" aria-label="이전 시야" onClick={()=>visit(index-1)}><ChevronLeft/></button>
          <output title="시야 번호">{pad(index+1)} / {fields.length}</output>
          <button title="다음 시야 (Page Down)" aria-label="다음 시야" onClick={()=>visit(index+1)}><ChevronRight/></button>
        </div>
        <button className="bf-edge" aria-label="세포 소견과 증례" title="세포 소견과 증례" onClick={()=>toggle('right')}><PanelRight/></button>
      </>}
    </nav>
    <div className={'bf-body '+(left?'':'no-left ')+(right?'':'no-right ')+'open-'+drawer}>
      {!test&&<>
        {drawer!=='none'&&<button className="bf-shade" aria-label="패널 닫기" onClick={()=>cover('none')}/>}
        <SearchPanel at={at} filter={filter} select={select} visit={visit} close={()=>toggle('left')} visible={left||drawer==='left'}/>
        <div className="bf-work">
          <div className="mr-view">
            <div className="bf-caption">
              <b>{pad(index+1)}</b><span>{featureAt(f.id)[0]}</span>
              <strong aria-live="polite">{name(kind)}</strong><div/>
              <Counter at={at} filter={filter} move={move} change={change}/>
            </div>
            <MicroscopeView key={f.id} selection={p} choose={(s,focus)=>select(s,undefined,focus)}
              outlines={outlines} highlight={typeof filter==='number'?filter:null}
              tool={measure} exit={()=>tool(false)} blind={false}/>
          </div>
          {series===null?<Film at={at} select={select}/>:
            <Ladder at={at} index={series} set={steps} select={select} close={()=>steps(null)}/>}
        </div>
        <Guide at={at} go={go} visit={visit} select={select} close={()=>toggle('right')} visible={right||drawer==='right'}/>
      </>}
      {test&&<div className="bf-test"><Exercise active={test} inspect={s=>{practice(false);select(s,'field')}}/></div>}
    </div>
    <footer className="bf-status">
      <span>{test?'원자료 분류 대조':(1024*f.cols)+' × '+(1024*f.rows)+' px　·　'+f.step[0].toFixed(4)+' µm/px'}</span>
      <span>{test?'문항당 한 번 선택':'주석 선택 · 두 번 눌러 확대　휠 확대　Shift + 휠 회전'}</span>
      <div/>
      <a href="./specimens/marrow.html" target="_blank" rel="noreferrer">Höfener 외 · CC BY 4.0</a>
    </footer>
  </main>
}
