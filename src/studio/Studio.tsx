import Missing from '../Missing'
import {createRef,useEffect,useLayoutEffect,useMemo,useRef,useState,type CSSProperties} from 'react'
import {Crosshair,Expand,FileImage,GraduationCap,Link2,Link2Off,Map as MapIcon,Plus,Star,X} from 'lucide-react'
import {pairFor,type ScanKey} from '../wsi'
import {clamp} from '../anatomy'
import {alternative,begin,constrain,fields,fit,hashPose,isScan,linked,panBy,poseHash,powerText,powers,scanNumber,slideName,stainFor,type Position,type SlidePose} from './optics'
import {center,change,colors,download,empty,inkTypes,isMarks,validViews,type SavedView,read,redo,save,toCSV,toolName,undo,type History,type Mark,type Tool} from './marks'
import Stage,{original,peer,type Adjustment,type Pane,type StageRef} from './Stage'
import {pairedTopic} from './pairing'
import Dock,{organName,readingFor,type DockTab} from './Dock'
import {Display,Files,Guide,Help} from './Panels'
import Toolbar,{menuIcons as I,Menubar,toolItems,type Menu} from './Toolbar'
import type {Card,Trial,Track} from './review'
import {loadView} from '../loadView'
import './studio.css'

// Old practice links are still usable, but opening a normal slide should
// not download the grading rules or read the old review ledger.
const ArchiveViewer=loadView<Props>(async()=>{
  const legacy=await import('./Review')
  return {default:props=><Viewer {...props} legacy={legacy}/>}
})
if(location.hash==='#slide/practice')ArchiveViewer.prepare()

type Props={route:{view:string;recall?:ScanKey|'fresh'};dark:boolean;toggle:()=>void;go:(s:string)=>void;book:(s:string)=>void;covered:boolean}
type State={views:SlidePose[];active:Pane;lock:boolean}
const initial=(route:string):State=>{
  const [a,b]=route.split('~')
  const head=hashPose(a)
  const views=[head]
  if(b&&isScan(b.split('/')[0])){
    const other=hashPose(b)
    if(head.key!==other.key)views.push(other)
  }
  return {views,active:0,lock:views.length===1||Math.abs(views[0].k-views[1].k)<.00001}
}
const compact=()=>matchMedia('(max-width: 800px)').matches
const isCodes=(x:unknown):x is ScanKey[]=>Array.isArray(x)&&x.every(isScan)&&new Set(x).size===x.length
const remember=(keys:ScanKey[],key:ScanKey)=>keys.includes(key)?keys:[...keys.slice(-11),key]
const hints:Record<Tool,string>={
  pan:'드래그로 이동  ·  휠로 확대  ·  Shift + 휠로 회전',select:'주석 선택 후 드래그로 이동  ·  Delete로 삭제',
  zoom:'클릭으로 확대  ·  Shift + 클릭으로 축소',rotate:'좌우로 드래그해 회전',
  ruler:'두 점 사이를 드래그해 길이 측정',box:'대각선으로 드래그해 면적 측정',polygon:'꼭짓점을 찍고 시작점 또는 Enter로 완료',
  pen:'드래그로 자유선 그리기',point:'지점을 찍고 주석 패널에 설명 입력',count:'세포를 클릭해 계수  ·  Ctrl + Z로 취소'
}
const toShare=(views:SlidePose[])=>location.origin+location.pathname+location.search+'#slide/'+views.map(poseHash).join('~')

// Dragging a splitter or editing text shouldn't serialize the entire collection
// on every input event. Only flush dirty data, including on a last-frame exit.
function useDeferredSave(key:string,value:unknown,failed:()=>void){
  const current=useRef({value,dirty:false})
  useLayoutEffect(()=>{
    const entry=current.current
    if(entry.value===value)return
    entry.value=value
    entry.dirty=true
    const t=window.setTimeout(()=>{
      if(!entry.dirty)return
      entry.dirty=!save(key,entry.value)
      if(entry.dirty)failed()
    },140)
    return ()=>clearTimeout(t)
  },[key,value])
  useLayoutEffect(()=>{
    const flush=()=>{
      const entry=current.current
      if(entry.dirty)entry.dirty=!save(key,entry.value)
    }
    const hide=()=>{if(document.visibilityState==='hidden')flush()}
    window.addEventListener('pagehide',flush)
    document.addEventListener('visibilitychange',hide)
    return ()=>{window.removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',hide);flush()}
  },[key])
}

export default function Studio(props:Props){
  const {view}=props.route
  if(view==='practice')return <ArchiveViewer {...props}/>
  if(!view.split('~').every(part=>isScan(part.split('/')[0])))return <Missing list="start/slides" label="표본 목록"/>
  return <Viewer {...props}/>
}
function Viewer({route,dark,toggle,go,book,covered,legacy}:Props & {legacy?:typeof import('./Review')}){
  const Review=legacy?.default
  const [log,archive]=useState<Card[]>(()=>legacy?read(legacy.reviewKey,[],legacy.isLog):[])
  const [temporary,volatile]=useState(false)
  const [trial,ask]=useState(()=>legacy?.recalled(log,route.recall))
  const [{views,active,lock},set]=useState<State>(()=>trial&&legacy?{views:[legacy.opening(trial)],active:0,lock:true}:initial(route.view))
  const [size,setSize]=useState(()=>read('width',281,(v):v is number=>typeof v==='number'&&v>=240&&v<=430))
  const [target,setTarget]=useState(trial?.point??0)
  const [sidebar,side]=useState(!trial&&!compact()),[inspector,inspect]=useState(!!trial&&!compact())
  const [tab,choose]=useState<DockTab>('슬라이드')
  const [modal,show]=useState<'files'|'help'|'display'|'review'|null>()
  const [map,overview]=useState(true),[bar,legend]=useState(true),[visible,labels]=useState(true)
  const [masked,mask]=useState(!!trial),[full,fullscreen]=useState(false)
  const [tool,setTool]=useState<Tool>('pan'),[ink,setInk]=useState(colors[0])
  const [adjust,filter]=useState<Adjustment>(original)
  const [stars,fav]=useState(()=>read('stars',[],isCodes))
  const [tabs,openTabs]=useState(()=>views.reduce((prev,v)=>remember(prev,v.key),read('tabs',[],isCodes)))
  const [saved,pin]=useState(()=>read('positions',[],validViews))
  const [history,record]=useState<History>(()=>empty(read('marks',[],isMarks)))
  const [selected,select]=useState('')
  const [message,notify]=useState('')
  const [typing,editId]=useState('')
  const [linkText,showLink]=useState('')
  const coords=useRef<HTMLSpanElement>(null),importer=useRef<HTMLInputElement>(null),strip=useRef<HTMLDivElement>(null)
  const memory=useRef(new Map<ScanKey,SlidePose>()),prevView=useRef(views)
  const stages=useMemo(()=>[createRef<StageRef>(),createRef<StageRef>()],[])
  const view=views[active],key=view.key,other=views[peer(active)]?.key,dual=!!other
  const marks=history.list
  const count=useMemo(()=>marks.filter(m=>m.key===key&&m.type==='count').length,[marks,key])
  const fileProps={current:key,other,stars,masked,open,toggleStar:(k:ScanKey)=>fav(old=>old.includes(k)?old.filter(x=>x!==k):[...old,k])}
  const initialRoute=useRef(route)
  useLayoutEffect(()=>{
    if(initialRoute.current===route)return
    initialRoute.current=route
    if(legacy){practice('auto');return}
    show(null)
    const n=initial(route.view);set(n);mask(false);inspect(false)
    openTabs(old=>n.views.reduce((prev,v)=>remember(prev,v.key),old))
  },[route])
  useEffect(()=>{
    for(const v of prevView.current)memory.current.set(v.key,v)
    prevView.current=views
    if(masked||covered)return
    const origin=location.hash
    const timer=window.setTimeout(()=>{
      // A newer hash is visible before its hashchange event is dispatched.
      // A delayed pan or zoom must never replace the incoming slide link.
      if(location.hash!==origin||origin&&!origin.startsWith('#slide/'))return
      const next='#slide/'+views.map(poseHash).join('~')
      if(origin!==next)historyReplace(next)
    },350)
    return ()=>clearTimeout(timer)
  },[views,masked,covered])
  function historyReplace(hash:string){window.history.replaceState(window.history.state,'',location.pathname+location.search+hash)}
  useEffect(()=>{
    document.title=(masked?'판독 연습':slideName(key)+' · '+stainFor(key))+' — Patho Slide'
    select('');editId('');pointer(null)
    strip.current?.querySelector('[aria-current=true]')?.scrollIntoView({inline:'nearest',block:'nearest'})
  },[key,masked])
  useEffect(()=>{
    const sync=()=>fullscreen(!!document.fullscreenElement)
    sync();document.addEventListener('fullscreenchange',sync)
    return ()=>document.removeEventListener('fullscreenchange',sync)
  },[])
  useEffect(()=>{
    const change=()=>{if(compact()){side(false);inspect(false)}}
    const mq=matchMedia('(max-width: 800px)')
    mq.addEventListener('change',change)
    return ()=>mq.removeEventListener('change',change)
  },[])
  useEffect(()=>{if(message){const t=setTimeout(()=>notify(''),3400);return ()=>clearTimeout(t)}},[message])
  function failed(){notify('브라우저 저장 공간이 부족합니다. 파일 메뉴에서 내보내세요.')}
  useEffect(()=>{if(!save('tabs',tabs))failed()},[tabs])
  useEffect(()=>{if(!save('stars',stars))failed()},[stars])
  useDeferredSave('width',size,failed)
  useDeferredSave('positions',saved,failed)
  useDeferredSave('marks',marks,failed)
  function pointer(p:Position|null){
    if(coords.current)coords.current.textContent=p?'X  '+p.x.toFixed(1)+'    Y  '+p.y.toFixed(1)+' µm':'X  —     Y  — µm'
  }
  function changeView(idx:Pane,next:SlidePose){
    set(old=>{
      const before=old.views[idx]
      if(!before||before.key!==next.key)return old
      return {...old,active:idx,views:old.views.map((v,n)=>idx===n?constrain(next):old.lock?linked(before,next,v):v)}
    })
  }
  function activate(idx:Pane){
    if(active!==idx)set(old=>old.views[idx]?{...old,active:idx}:old)
    if(modal==='display')show(null)
  }
  function setK(k:number){changeView(active,{...view,k})}
  function rotate(angle:number){changeView(active,{...view,angle})}
  function fitScan(){
    const box=stages[active].current?.size()
    if(!box)return
    set(old=>({...old,views:old.views.map((v,i)=>old.lock||i===active?fit(v,stages[i].current?.size()??box):v)}))
    if(dual&&lock){
      set(old=>{
        const k=Math.max(...old.views.map(v=>v.k))
        return {...old,views:old.views.map(v=>({...v,k}))}
      })
    }
  }
  function reset(){
    set(old=>({...old,views:old.views.map(v=>({...begin(v.key),k:begin(key).k}))}))
    filter(original);setTool('pan');select('');overview(true);legend(true);labels(true)
  }
  function close(){show(null)}
  function showFiles(){mask(false);show('files')}
  function open(id:ScanKey,split=false,spot?:SlidePose){
    close();mask(false);setTool('pan')
    if(compact())side(false)
    openTabs(old=>remember(old,id))
    const target=spot?constrain(spot):memory.current.get(id)??begin(id)
    if(split){
      if(id===key)return
      const k=view.k
      set({views:[{...view,k},lock?{...target,k}:target],active:0,lock})
      return
    }
    const exists=views.findIndex(v=>v.key===id)
    if(exists>=0){
      if(spot)changeView(exists as Pane,target)
      else activate(exists as Pane)
      return
    }
    set(old=>({...old,views:old.views.map((v,i)=>i!==old.active?v:old.lock&&dual?{...target,k:view.k}:target)}))
  }
  function single(idx:Pane){set(old=>({views:[old.views[idx]??old.views[0]],active:0,lock:old.lock}))}
  function closeTab(id:ScanKey){
    if(tabs.length<=1)return
    const left=tabs.filter(k=>k!==id)
    if(id===key||other===id){
      if(dual)single(id===key?peer(active):active)
      else open(left[Math.max(0,tabs.indexOf(id)-1)])
    }
    openTabs(left)
  }
  function compare(){
    if(dual){single(active);return}
    if(masked){blocked();return}
    const a=alternative(key)
    if(a)open(a,true)
    else showFiles()
  }
  function sync(){
    if(!dual)return
    set(old=>({...old,lock:!old.lock,views:old.lock?old.views:old.views.map(v=>({...v,k:view.k}))}))
  }
  function swap(){
    if(dual)set(old=>({...old,views:[old.views[1],old.views[0]],active:peer(old.active)}))
  }
  function visit(n:number){
    setTarget(n)
    set(old=>({...old,views:old.views.map((v,i)=>old.lock||i===old.active?constrain({...v,...fields(v.key)[n]}):v)}))
    if(compact()){side(false);if(masked)inspect(false)}
  }
  function revealDock(d:DockTab){
    if(masked){inspect(true);return}
    choose(d);side(true);if(compact())inspect(false)
  }
  function showGuide(){
    if(compact())side(false)
    inspect(!inspector)
  }
  function ledger(){
    mask(false);show('review')
  }
  function updateLog(rows:Card[]){
    archive(rows)
    if(legacy)volatile(!save(legacy.reviewKey,rows))
  }
  function launch(next:Trial){
    if(!legacy)return
    ask(next);setTarget(next.point);select('');showLink('');notify('')
    mask(true);inspect(!compact());side(false);setTool('pan');show(null)
    set({views:[legacy.opening(next)],active:0,lock:true})
    openTabs(old=>remember(old,next.key))
    historyReplace('#slide/practice')
  }
  function practice(track:Track,skip=true){
    if(!legacy)return
    const item=legacy.chooseTrial(log,skip?key:undefined,track)
    if(item)launch(item)
    else ledger()
  }
  function blocked(){
    notify('표본명과 해설을 확인한 뒤 사용할 수 있습니다.')
  }
  function markTool(v:Tool){
    if(masked&&!['pan','zoom','rotate'].includes(v)){blocked();return}
    if(v!==tool)stages[active].current?.cancel()
    setTool(v)
    if(inkTypes.some(t=>v===t))labels(true)
    if(compact())side(false)
  }
  function commit(m:Mark){
    const update=marks.some(x=>x.id===m.id)
    if(!update&&marks.length>=4000){notify('주석이 4,000개입니다. 먼저 내보내고 정리하세요.');return}
    record(old=>change(old,update?old.list.map(p=>p.id===m.id?m:p):[...old.list,m]))
    select(m.id);editId('')
    if(m.type==='point'&&!update)revealDock('주석')
  }
  function edit(id:string,text:string){
    record(old=>{
      const list=old.list.map(m=>m.id===id?{...m,label:text}:m)
      return typing===id?{...old,list,future:[]}:change(old,list)
    })
    editId(id)
  }
  function remove(id:string){
    if(!id||!marks.some(m=>m.id===id))return
    record(old=>change(old,old.list.filter(m=>m.id!==id)))
    select('');editId('')
  }
  function back(){if(masked)return;record(undo);select('');editId('')}
  function forward(){if(masked)return;record(redo);select('');editId('')}
  function locate(m:Mark){
    labels(true);select(m.id);markTool('select')
    changeView(active,{key:m.key,k:m.k,angle:m.angle,...center(m)})
  }
  function spot(){
    if(masked){blocked();return}
    if(saved.length>=500){notify('관찰점을 500개까지 저장할 수 있습니다.');return}
    pin(old=>[{...constrain(view),id:String(Date.now()),label:(slideName(key)+' '+(old.filter(x=>x.key===key).length+1)).slice(0,80)},...old])
    revealDock('관찰점');notify('현재 위치와 배율, 회전각을 저장했습니다.')
  }
  async function share(){
    if(masked){blocked();return}
    const text=toShare(views)
    try{await navigator.clipboard.writeText(text);notify('시야 링크를 복사했습니다. 개인 주석은 포함되지 않습니다.')}
    catch{showLink(text)}
  }
  async function screen(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else if(document.fullscreenEnabled)await document.documentElement.requestFullscreen()
      else{fullscreen(!full);side(false)}
    }catch{notify('이 환경에서는 전체 화면을 지원하지 않습니다.')}
  }
  async function restore(file?:File){
    if(!file)return
    if(file.size>12000000){notify('12 MB 이하의 주석 파일을 열어 주세요.');return}
    try{
      const x=JSON.parse(await file.text())
      if(x.format!=='patho-slide-1'||!isMarks(x.marks)||!validViews(x.spots))throw new Error()
      const known=new Set(marks.map(m=>m.id)),positions=new Set(saved.map(s=>s.id))
      const fresh=x.marks.filter((m:Mark)=>!known.has(m.id))
      const extra=x.spots.filter((s:SavedView)=>!positions.has(s.id))
      if(extra.length+saved.length>500||fresh.length+marks.length>4000)throw new Error()
      if(fresh.length)record(old=>change(old,[...old.list,...fresh]))
      if(extra.length)pin([...extra,...saved])
      notify('주석 '+fresh.length+'개와 관찰점 '+extra.length+'개를 추가했습니다.')
      revealDock(fresh.length?'주석':'관찰점')
    }catch{notify('지원하는 Patho Slide 주석 파일인지 확인하세요.')}
    finally{if(importer.current)importer.current.value=''}
  }
  const topic=pairedTopic(key)
  const files=()=>showFiles(),lab=()=>masked?blocked():go('cut/'+topic),help=()=>show('help'),display=()=>show(modal==='display'?null:'display')
  const capture=()=>masked?blocked():stages[active].current?.export(),toggleDock=()=>sidebar?side(false):revealDock(tab)
  const labelsToggle=()=>labels(!visible)
  const menus:Menu[]=[
    ['파일',[
      ['전장 슬라이드 열기',files,I.FolderOpen,'O'],['관찰점 저장',spot,I.Bookmark,'G'],['시야 링크 복사',share,I.Share2],null,
      ['시야 이미지 저장',capture,I.Camera,'PNG'],
      ['주석 표 내보내기',()=>download(new Blob([toCSV(marks)],{type:'text/csv;charset=utf-8'}),'patho-slide.csv'),I.Download,'CSV',undefined,!marks.length],
      ['주석·관찰점 백업',()=>download(new Blob([JSON.stringify({format:'patho-slide-1',marks,spots:saved})],{type:'application/json'}),'patho-slide.json'),I.FileDown,'JSON'],
      ['백업 불러오기',()=>importer.current?.click(),I.FileUp,'JSON'],null,
      ['홈으로',()=>go('start'),I.BookOpenText]
    ]],
    ['보기',[
      ['슬라이드 맞춤',fitScan,I.Scan,'0'],['처음 시야로',reset,I.RotateCcw],['영상 설정',display,I.Contrast],null,
      ['비교 보기',compare,I.Columns2,'B',dual],['배율·이동 연동',sync,I.Link2,'L',dual&&lock,!dual],['좌우 교환',swap,I.SwitchCamera,'',undefined,!dual],null,
      ['탐색 패널',toggleDock,I.PanelLeft,'',sidebar],['탐색도',()=>overview(!map),I.Map,'M',map],['눈금과 해상도',()=>legend(!bar),I.Ruler,'',bar],
      ['어두운 테마',toggle,I.Monitor,'',dark],['전체 화면',screen,I.Fullscreen,'F',full]
    ]],
    ['주석',[
      ['주석 목록',()=>revealDock('주석'),I.PanelLeft],['관찰점 목록',()=>revealDock('관찰점'),I.Crosshair],['주석 표시',labelsToggle,I.Eye,'H',visible],null,
      ...toolItems.slice(4).map(([t,icon,hotkey])=>[toolName[t],()=>markTool(t),icon,hotkey,tool===t] as Menu[1][number]),null,
      ['실행 취소',back,I.Undo2,'Ctrl Z',undefined,!history.past.length],['다시 실행',forward,I.Redo2,'Ctrl Y',undefined,!history.future.length],['선택 주석 삭제',()=>remove(selected),I.Trash2,'Del',undefined,!selected]
    ]],
    ['관련 자료',[
      ['현재 장기 자료',()=>masked?blocked():go('start/topic/'+pairFor(key).first),I.BookOpenText],
      ['판독 가이드',showGuide,I.PanelRight,'',inspector],['병리 사전',()=>book(''),I.BookOpenText,'D'],null,
      ['3D 조직 절단',lab,I.Box],readingFor(key)?['소견·증례 비교',()=>go('start/pairs/'+pairFor(key).first),I.Microscope]:null,
      ['염색·검사',()=>go('start/stain'),I.FlaskConical],['분자병리',()=>go('start/mol'),I.Dna]
    ]],
    ['도움말',[
      ['사용 가이드',help,I.CircleHelp,'?'],['현재 표본 출처',()=>window.open(pairFor(key).link,'_blank','noopener,noreferrer'),I.ArrowUpRight],
      ['이미지 출처와 이용 조건',()=>window.open('./sources.html','_blank','noopener,noreferrer'),I.ArrowUpRight]
    ]]
  ]
  useEffect(()=>{
    function keypress(e:KeyboardEvent){
      if(e.defaultPrevented||covered||e.altKey||document.querySelector('dialog[open]')||/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement)?.tagName))return
      const k=e.key.toLowerCase()
      if(e.ctrlKey||e.metaKey){
        if(k==='z'||k==='y'){e.preventDefault();if(k==='y'||e.shiftKey)forward();else back()}
        return
      }
      const use=toolItems.find(t=>t[2]&&t[2].toLowerCase()===k)
      if(use){markTool(use[0]);e.preventDefault();return}
      if(k==='escape'){
        if(modal)close()
        else if(!stages[active].current?.cancel()){markTool('pan');select('');showLink('');if(compact()){side(false);inspect(false)}}
        return
      }
      if(k==='enter'&&tool==='polygon'&&stages[active].current?.finish()){e.preventDefault();return}
      if(k==='delete'&&selected)remove(selected)
      else if(k==='o')files()
      else if(k==='g')spot()
      else if(k==='d')book('')
      else if(k==='b')compare()
      else if(k==='l')sync()
      else if(k==='m')overview(!map)
      else if(k==='h')labelsToggle()
      else if(k==='?')help()
      else if(k==='f')screen()
      else if(k==='0')fitScan()
      else if(k==='='||k==='+')setK(view.k/Math.SQRT2)
      else if(k==='-')setK(view.k*Math.SQRT2)
      else if(/^[1-6]$/.test(k))setK(10/powers[+k-1])
      else if(k.startsWith('arrow')){
        const box=stages[active].current?.size()
        if(!box)return
        changeView(active,panBy(view,k==='arrowright'?box.w*.1:k==='arrowleft'?-box.w*.1:0,k==='arrowdown'?box.h*.1:k==='arrowup'?-box.h*.1:0))
      }else return
      e.preventDefault()
    }
    window.addEventListener('keydown',keypress)
    return ()=>window.removeEventListener('keydown',keypress)
  })
  const dockProps={...fileProps,tab,choose,hide:()=>side(false),reveal:()=>mask(false),files,marks,spots:saved,selected,showLabels:visible,labels:labelsToggle,spot,
    edit,remove,locate,visit,recall:(v:SlidePose)=>open(v.key,false,v),
    rename:(id:string,label:string)=>pin(old=>old.map(s=>s.id===id?{...s,label}:s)),discard:(id:string)=>pin(old=>old.filter(s=>s.id!==id)),
    go,book,anatomy:(id:string)=>go('anatomy/'+id)}
  const currentTabs=masked?[key]:tabs
  return <div className={'ps-desktop'+(dark?' dark':'')+(full?' ps-full':'')+(sidebar?' ps-sidebar':'')+(inspector?' ps-guide-open':'')} style={{'--desk-rail':size+'px'} as CSSProperties}>
    <Menubar items={menus} screen={screen} full={full} files={files} lab={lab} blood={()=>go('blood')} help={help}/>
    <Toolbar pan={sidebar} toggle={toggleDock} view={view} tool={tool} set={markTool} ink={ink}
      color={s=>{setInk(s);const m=marks.find(m=>m.id===selected);if(m&&tool==='select')commit({...m,stroke:s})}} marks={visible} labels={labelsToggle}
      undo={!masked&&history.past.length?back:undefined} redo={!masked&&history.future.length?forward:undefined}
      compare={compare} dual={dual} lock={lock} link={sync} swap={swap} fit={fitScan} zoom={setK} rotate={rotate}
      inspector={inspector} guide={showGuide} adjust={modal==='display'||adjust!==original} display={display} capture={capture} save={spot} files={files}/>
    <div className="ps-center">
      {sidebar&&<>
        <Dock {...dockProps}/>
        <div className="ps-handle" role="separator" aria-orientation="vertical" aria-label="탐색 패널 너비" tabIndex={0}
          aria-valuenow={size} aria-valuemin={240} aria-valuemax={430} onKeyDown={e=>{
            if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.stopPropagation();setSize(clamp(size+(e.key==='ArrowLeft'?-10:10),240,430))}
          }}
          onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId)}}
          onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))setSize(clamp(e.clientX,240,430))}}
          onDoubleClick={()=>setSize(281)}/>
      </>}
      {(sidebar||inspector)&&<button aria-label="패널 닫기" className="ps-curtain" onClick={()=>{side(false);inspect(false)}}/>}
      <div className="ps-desk">
        <div className="ps-tabs">
          {route.recall&&<button className="ps-return" onClick={()=>go('start/review')} aria-label="학습 기록으로" title="학습 기록으로">
            <I.BookOpenText/><span>학습 기록</span>
          </button>}
          <div ref={strip} className="ps-tab-list" onWheel={e=>{if(e.deltaY)e.currentTarget.scrollLeft+=e.deltaY}}>
            {currentTabs.map(k=><div key={k} data-tab={k} className={'ps-tab'+(key===k?' active':k===other?' partner':'')}>
              <button onClick={()=>{if(!masked)open(k)}} aria-current={key===k}>
                <span className="ps-tab-icon"/>{!masked&&stars.includes(k)&&<Star fill="#c89422"/>}
                <span>{masked?'판독 연습':slideName(k)}</span>
                <small>{stainFor(k)}</small>
              </button>
              {currentTabs.length>1&&<button title={slideName(k)+' 탭 닫기'} onClick={()=>closeTab(k)}><X/></button>}
            </div>)}
          </div>
          {masked?!inspector&&<div className="ps-trial-tools">
            {[0,1].map(n=><button key={n} onClick={()=>visit(n)} aria-pressed={target===n}>관찰점 {n+1}</button>)}
            <button onClick={()=>inspect(true)}>분류 선택</button>
          </div>:<>
          <button title="다른 표본 열기" aria-label="다른 표본 열기" onClick={files}><Plus/></button>
          <div className="ps-tab-extra">
            {dual?<><button title="배율과 상대 이동 거리 연동" aria-label="시야 연동" onClick={sync} aria-pressed={lock}>
              {lock?<Link2/>:<Link2Off/>}{lock?'연동':'독립'}</button>
              <button title="선택한 표본만 보기" onClick={()=>single(active)}><Expand/>단일 보기</button>
            </>:<button title="탐색도 (M)" onClick={()=>overview(!map)} aria-pressed={map}><MapIcon/>탐색도</button>}
            <button title="시야 링크 복사" onClick={share}><I.Share2/></button>
          </div></>}
        </div>
        <div className={'ps-stack'+(dual?' paired':'')}>
          {views.map((v,i)=>{
            const idx=i as Pane
            return <Stage key={v.key} ref={stages[i]} view={v} idx={idx} active={active===i} dual={dual} masked={masked} lock={lock&&dual} map={map} bar={bar}
              activate={()=>activate(idx)} update={next=>changeView(idx,next)} onClose={()=>single(peer(idx))}
              tool={tool} ink={ink} marks={marks} selected={selected} visible={visible&&!masked}
              commit={commit} select={m=>{select(m?.id??'');if(m)revealDock('주석')}} report={notify} pointer={pointer} adjust={adjust}/>
          })}
        </div>
        {modal==='display'&&<Display value={adjust} set={filter} close={close}/>}
        {linkText&&<div className="ps-link"><span>시야 링크</span><input aria-label="시야 링크" readOnly value={linkText} onFocus={e=>e.currentTarget.select()} autoFocus/><button title="닫기" onClick={()=>showLink('')}><X/></button></div>}
        {message&&<div className="ps-notice" role="status">{message}</div>}
      </div>
      {Review&&masked&&trial?<Review key={key} trial={trial} view={view} log={log} temporary={temporary} update={updateLog} hidden={!inspector}
        focus={target} visit={visit} close={()=>inspect(false)} ledger={ledger} next={()=>practice(trial.track)} reveal={()=>{mask(false);openTabs(old=>remember(old,key))}}/>:
        inspector&&<Guide key={key} id={key} close={()=>inspect(false)} book={book}/>}
    </div>
    <div className="ps-status">
      <span className="ps-id"><FileImage/>{masked?'판독 연습':'PS-'+scanNumber(key)+'　'+organName(key)+' / '+stainFor(key)}</span>
      <span className="ps-coords"><Crosshair/><span ref={coords}>X  —     Y  — µm</span></span>
      <span>{powerText(view)}　{Number(view.k.toFixed(3))} µm/화면 px</span>
      {!masked&&!!count&&<span>계수 {count}</span>}
      <span className="ps-hint">{dual&&lock?'같은 배율 · 상대 이동 연동 · 비정합 영상':hints[tool]}</span>
      <span><GraduationCap/>교육용 · 진단 사용 불가</span>
    </div>
    {modal==='files'&&<Files {...fileProps} close={close}/>}
    {Review&&modal==='review'&&<Review log={log} update={updateLog} temporary={temporary} close={close}
      study={track=>practice(track,false)} open={v=>{
        close();mask(false);setTool('pan');inspect(false)
        if(compact())side(false)
        openTabs(old=>remember(old,v.key))
        set({views:[constrain(v)],active:0,lock:true})
      }}
      repeat={prior=>launch({key:prior.view.key,point:1-prior.point,prior,track:'auto'})}/>}
    {modal==='help'&&<Help close={close}/>}
    <input type="file" ref={importer} hidden accept="application/json,.json" onChange={e=>restore(e.target.files?.[0])}/>
  </div>
}
