import Missing from '../Missing'
import {usePageBack} from '../usePageBack'
import {useEffect,useRef,useState} from 'react'
import {Box,ChevronLeft,ChevronRight,Columns2,ExternalLink,Grid3X3,Link2,Link2Off,Microscope,PanelLeft,PanelRight,ScanLine,Square,Tags} from 'lucide-react'
import {readLocal,writeLocal} from '../plane'
import {directory,families as mapped} from './directory'
import {cell,id,ledgerKey,partner,readRoute,step,toRoute,update,validate,type Cell,type Mode,type State} from './study'
import {home,type Pose} from './field'
import {Families,Guide,Rail,type Mark} from './Panels'
import Photo from './Photo'
import './blood.css'

import {loadView} from '../loadView'
const Practice=loadView(()=>import('./Practice'))
const CellModel=loadView(()=>import('./CellModel'),<div className="bf-wait">입체 보기 준비 중…</div>)
if(/^#blood\/[^/]+\/(model|section)/.test(location.hash))CellModel.prepare()
type Props={route:string;close:()=>void;go:(s:string)=>void}
const modes=[
  ['field','도말',Square],['pair','나란히',Columns2],['grid','40장',Grid3X3],
  ['model','도말 · 3D',Box],['section','3D · 단면',ScanLine]
] as const
const resetFor=(mode:Mode):Pose=>({...home,zoom:mode==='model'?-1:mode==='field'||mode==='pair'?-2:0})
const unset:Mark={on:false,index:-1}
const dual=(v:Pose):[Pose,Pose]=>[v,v]
const small=(side:string)=>matchMedia(side==='left'?'(max-width: 995px)':'(max-width: 835px)').matches

export default function Blood(props:Props){
  const [,kind,,mode,pair]=props.route.split('/')
  if(kind&&kind!=='practice'&&(!Object.hasOwn(directory,kind)||mode==='vs'&&!Object.hasOwn(directory,pair)))return <Missing list="start/hem" label="혈액·골수 목록"/>
  return <Viewer {...props}/>
}
function Viewer({route,close,go}:Props){
  const modal=useRef<HTMLElement>(null)
  const [s,show]=useState(()=>readRoute(route))
  const {mode,a,b,side,plane}=s
  const c=side===1?b:a,name=directory[c.kind]
  const [poses,orient]=useState(()=>dual(resetFor(mode)))
  const [sync,link]=useState(true),[mark,annotate]=useState<Mark>(unset)
  const [drawer,cover]=useState<'left'|'right'|'none'>('none')
  const [left,tree]=useState(true),[right,guide]=useState(true)
  const [ledger,save]=useState(()=>validate(readLocal(ledgerKey,{})))
  const [temporary,temp]=useState(false)
  const test=mode==='practice',pair=mode==='pair',model=mode==='model',section=mode==='section',grid=mode==='grid'
  const [trained,train]=useState(test)
  const ref=model||section
  const path=toRoute(s)
  useEffect(()=>{
    const el=modal.current!,title=document.title
    el.querySelector('h2')?.focus({preventScroll:true})
    return ()=>{document.title=title}
  },[])
  useEffect(()=>{
    document.title=(test?'분류 연습':pair?directory[a.kind].ko+' · '+directory[b.kind].ko:
      name.ko+(model?' · 3D':section?' · 단면':''))+' · 혈액도말 — Patho Slide'
  },[path])
  useEffect(()=>{
    const replace=()=>{
      if(!/^#blood(?:\/|$)/.test(location.hash)||location.hash==='#'+path)return
      history.replaceState(history.state,'',location.pathname+location.search+'#'+path)
    }
    if(section){
      const t=setTimeout(replace,90)
      return ()=>clearTimeout(t)
    }
    replace()
  },[path])
  function toggle(which:'left'|'right'){
    if(small(which))cover(drawer===which?'none':which)
    else if(which==='left')tree(!left)
    else guide(!right)
  }
  function record(t:Cell,correct?:boolean){
    const next=update(ledger,t,correct)
    temp(!writeLocal(ledgerKey,next));save(next)
  }
  function change(state:State){
    orient(dual(resetFor(state.mode)))
    annotate(unset)
    cover('none')
    if(state.mode==='practice')train(true)
    show(state)
  }
  function open(next:Mode){
    if(mode===next)return
    const first=next==='model'||next==='section'?cell(c.kind):c
    const alt=next==='pair'?partner(first):side===1?a:b
    change({...s,mode:next,side:0,a:first,b:alt})
  }
  function compare(a:Cell,b?:Cell){
    change({...s,mode:b?'pair':'field',side:0,a,b:b??partner(a)})
  }
  function choose(t:Cell,which=side){
    cover('none')
    if(grid){compare(t);return}
    const first=ref?cell(t.kind):t
    if(!pair)orient(dual(resetFor(mode)))
    else if(!sync)orient(v=>which?[v[0],home]:[home,v[1]])
    annotate(unset)
    show(prev=>({...prev,[which?'b':'a']:first,side:which}))
  }
  function select(i:0|1){
    if(!pair||side===i)return
    show(prev=>({...prev,side:i}));annotate(unset)
  }
  function aim(i:0|1,p:Pose){
    orient(old=>pair&&sync?dual(p):i?[old[0],p]:[p,old[1]])
  }
  function tag(index:number,which=side){
    const target=which?b:a
    if(grid)compare(cell(c.kind))
    if(target.i)choose(cell(target.kind),which)
    if(side!==which)select(which)
    const on=index>=0||!!target.i||!mark.on||side!==which
    annotate({on,index})
    if(on){
      const r=resetFor(grid?'field':mode)
      // The platelet size comparison uses a neighbouring red cell.
      if(model&&index===2&&target.kind==='platelet')r.zoom=0
      aim(which,r)
    }
    cover('none')
  }
  function move(d:number){
    if(ref){
      const index=mapped.indexOf(c.kind)
      choose(cell(mapped[(index+d+mapped.length)%mapped.length]))
    }else choose(step(c,d))
  }
  useEffect(()=>{
    if(test)return
    function keys(e:KeyboardEvent){
      if(e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented||/^(INPUT|SELECT|TEXTAREA)$/.test((e.target as HTMLElement).tagName))return
      if(e.key==='['||e.key===']')move(e.key===']'?1:-1)
      else if(e.key==='s'&&!e.repeat)record(c)
      else if(e.key==='g'&&!e.repeat)open(grid?'field':'grid')
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown',keys)
    return ()=>window.removeEventListener('keydown',keys)
  })
  function photo(t:Cell,i:0|1){
    return <Photo key={i} c={t} title={i?'B':'A'} active={i===side} select={()=>select(i)} v={poses[i]} set={v=>aim(i,v)}
      mark={i===side?mark:unset} tag={n=>tag(n,i)} choose={v=>choose(v,i)}
      starred={!!ledger[id(t)]?.star} toggle={()=>record(t)} locked={model} model={model}/>
  }
  usePageBack(()=>{
    if(drawer!=='none')cover('none')
    else if(grid)open('field')
    else close()
  })
  return <main tabIndex={-1} ref={modal} className="bf-reader" aria-label="말초혈액 도말">
    <header className="bf-title">
      <Microscope/><h2 tabIndex={-1}>말초혈액 도말</h2><i/>
      <strong>{test?'분류 연습':pair?directory[a.kind].ko+' · '+directory[b.kind].ko:name.ko}</strong>
      <span>{!test&&!pair&&name.en}</span>
      <div/>
      <span>May–Grünwald–Giemsa　·　PBC</span>
      <button className="mr-blood" onClick={()=>go('marrow')} title="골수 흡인 도말 시야 열기">골수도말</button>
      <a title="자료 출처" href="./specimens/blood.html" target="_blank" rel="noreferrer"><ExternalLink/></a>
      {!test&&<button className="mr-blood" onClick={()=>go('start/topic/'+a.kind)}>세포 자료</button>}
      <button aria-label="도말에서 돌아가기" title="이전 화면 (Esc)" onClick={close}><ChevronLeft/></button>
    </header>
    <nav className="bf-tools" aria-label="도말 보기 도구">
      {!test&&<button className="bf-edge" title="세포 분류" aria-label="세포 분류" onClick={()=>toggle('left')}><PanelLeft/></button>}
      <div className="bf-switch">
        {modes.map(([key,title,Icon])=><button key={key} aria-label={title} title={title} aria-pressed={mode===key}
          onClick={()=>open(key)}><Icon/><span>{title}</span></button>)}
      </div>
      <div className="bf-extra">
        {pair&&<button aria-label="사진 이동 동기화" aria-pressed={sync} title="이동·확대·회전 동기화" onClick={()=>{
          if(!sync)orient(dual(poses[side]))
          link(!sync)
        }}>{sync?<Link2/>:<Link2Off/>}<span>동기화</span></button>}
        {!test&&!grid&&!section&&<button aria-label="대표 사진 윤곽" aria-pressed={mark.on} onClick={()=>tag(-1)} title={c.i?'대표 사진 01에서 윤곽 보기':'세포와 핵 윤곽 표시'}><Tags/><span>{c.i?'01 윤곽':'윤곽'}</span></button>}
        {!test&&!grid&&<><button title="이전 ([)" aria-label="이전 항목" onClick={()=>move(-1)}><ChevronLeft/></button>
          <button title="다음 (])" aria-label="다음 항목" onClick={()=>move(1)}><ChevronRight/></button></>}
      </div>
      {!test&&<button className="bf-edge" title="관찰 가이드" aria-label="관찰 가이드" onClick={()=>toggle('right')}><PanelRight/></button>}
    </nav>
    <div className={'bf-body '+(left?'':'no-left ')+(right?'':'no-right ')+'open-'+drawer}>
      {!test&&<>
        {drawer!=='none'&&<button className="bf-shade" aria-label="패널 닫기" onClick={()=>cover('none')}/>}
        <Families c={c} choose={choose} hide={()=>toggle('left')}/>
        <div className={'bf-work bf-mode-'+mode}>
          {grid?<div className="bf-contact">
            <div className="bf-head"><b>{name.ko}</b><span>40장　·　사진을 선택해 열기</span></div>
            <Rail c={c} grid ledger={ledger} choose={choose}/>
          </div>:<>
            <div className="bf-fields">
              {!section&&photo(a,0)}
              {pair&&photo(b,1)}
              {ref&&<CellModel key={mode+c.kind} kind={c.kind} plane={section?plane:null} adjust={p=>show(prev=>({...prev,plane:p}))}/>}
            </div>
            {!ref&&<Rail c={c} ledger={ledger} choose={choose} expand={()=>open('grid')}/>}
            {ref&&<div className="bf-note">{section?'단면의 한 지점을 눌러 입체에서 확인하세요.':'도말 01에서 본 세포 윤곽을 참고했습니다.'}
              {' '}깊이와 내부 구조는 교육용 재구성입니다.</div>}
          </>}
        </div>
        <Guide c={c} mode={mode} mark={mark} tag={tag} pair={compare} open={open} go={go} hide={()=>toggle('right')}/>
      </>}
      {trained&&<div className="bf-test" hidden={!test}><Practice active={test} ledger={ledger} record={record} open={compare}/></div>}
    </div>
    <footer className="bf-status">
      <span>{test?'분류 연습 · 8개 군':ref?'3D 재구성　·　'+(section?'구조 단면':'도말 01'):'원본　360 × 363 px　·　실제 길이 미보정'}</span>
      <span>{ref?'드래그 회전　Shift + 드래그 이동　휠 확대':'드래그 이동　휠 확대　Shift + 휠 회전'}</span>
      <div/>
      {temporary&&<b role="status">이 브라우저에 기록을 저장하지 못했습니다.</b>}
      <a href={'./specimens/blood.html'+(test?'':'#'+id(c))} target="_blank" rel="noreferrer">Acevedo · CC BY 4.0</a>
    </footer>
  </main>
}
