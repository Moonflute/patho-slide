import Missing from './Missing'
import {useTour} from './tour/context'
import { startTransition, lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {readLocal,writeLocal} from './plane'
import {Star,PanelsTopLeft, ArrowUpRight, Bookmark, Box, Check, CircleHelp, History, Lightbulb,
  Link2, Link2Off, Microscope, Maximize, Minimize, GraduationCap, Pause, Play, RotateCcw, Trash2, X} from 'lucide-react'
import {dyes} from './stainLab'
import { goblet, intersection, startView, type Specimen, type Cut, type Stain, type View } from './anatomy'
import { home, specimens, type Camera } from './anatomy'
import {pathFor,valid,read as readSection,type State as CutState} from './cut/session'
import { cellLessons, lessons } from './lessons'
import {hasVolume} from './practical'
import {isStudy,studyStart,choices,type Study} from './foundations'
import {deckStart,organs,fields,organIndex,type Deck} from './caseCatalog'
import { Finding, topics } from './Library'
import { measureText, type Measurement, type Tool } from './Navigation'
import { cellStrip, type CellSite } from './cells'
import { cases, sourceFor } from './pathology'
import { CaseBar, Comparison, ComparePresets } from './Cases'
import { initialLayers, type Layers } from './layers'
import { LayersPanel, CutControls, FocusControl, Toolbar } from './Controls'
import { AtlasSidebar,OrganBar,sourceKey,topicInfo } from './Atlas'
import { defaultAngle,isOrgan } from './atlasCatalog'
import type { OrganView } from './slide'
import { hasPreview,warmOrgan,type FirstView } from './useSlide'
import { SlideViewer } from './Viewers'
import './labSurface.css'
import './lab.css'
import './study.css'
import './atlas.css'
import './work.css'
import {pairedTopic} from './studio/pairing'
import {stains} from './stainGallery'
import {scanNumber,slideName} from './studio/optics'
import { Images} from 'lucide-react'
import { followModel, followScan, landmark, pairFor,scans,type ScanKey, type Reference } from './wsi'

const StudyLab=lazy(()=>import('./StudyLab'))
const CaseLab=lazy(()=>import('./CaseLab'))
const ReferenceSlide=lazy(()=>import('./ReferenceSlide'))

const ModelViewer = lazy(()=>import('./ModelViewer'))
const CellViewer = lazy(()=>import('./CellViewer').then(m=>({default:m.CellViewer})))

type Experiment = {
  initialPose?:Pick<CutState,'camera'|'open'>
  study?:Study
  deck?:Deck
  organ?:OrganView
  reference?: Reference | null
  layers?:Layers|null
  mark: Measurement | null
  lesson: number; camera: Camera; cut: Cut; frozen: Cut | null; view: View
  specimen: Specimen; compare:boolean; cell:number|null
  selected: number | null; focus: number; stain: Stain; moving: boolean; labels: boolean
}
function preset(index: number): Experiment {
  const item = lessons[index]
  return {
    mark:null, lesson: index, camera: home, cut: { angle: item.angle, position: 50 }, frozen: null,
    view: { ...startView, zoom: item.zoom, u: item.zoom === 400 ? .5 : 0 },
    specimen:'normal', compare:item.id==='GI-02', cell:cellLessons.includes(item.id)?0:null,
    selected: null, focus: 0, stain: item.stain,
    moving:false, labels: false,
  }
}
function fromTopic(id:string,paired=false):Experiment {
  if(id.startsWith('diagram/')){
    const code=id.slice(8)
    if(isStudy(code))return {...preset(0),study:{...studyStart(code),mode:undefined}}
  }
  if(id.startsWith('wsi/')&&Object.hasOwn(scans,id.slice(4))){
    const key=id.slice(4) as ScanKey
    const topic=pairedTopic(key)
    return {...fromTopic(topic),reference:landmark(false,200,key==='colon'?undefined:key)}
  }
  if(id.startsWith('stain/')){
    const stainIndex=stains.findIndex(row=>row[0]===id.slice(6))
    if(stainIndex>=0){
      const [,,,,topic,left]=stains[stainIndex]
      return {...preset(0),study:{...studyStart(topic),mode:'photo',left,stainIndex}}
    }
  }
  const volume=id.startsWith('volume/')?id.slice(7):''
  if(isStudy(volume)&&hasVolume(volume))return {...preset(0),study:{...studyStart(volume),mode:'volume'}}
  if(isStudy(id))return {...preset(0),study:studyStart(id)}
  if(id.startsWith('cases/'))return {...preset(0),deck:deckStart(organIndex(id.slice(6)))}
  if(!isOrgan(id))return preset(Math.max(0,lessons.findIndex(l=>l.id===id)))
  const key=sourceKey(id)
  return {...preset(0),organ:{topic:id,mask:0,altered:false},cut:{angle:defaultAngle(id),position:50},
    reference:paired&&key?landmark(false,200,key):null}
}
type Note = { time: number; memo: string; state: Experiment }
const storageKey = 'patho-slide:records:v1'
function getRecords(): Note[] {
  try { return JSON.parse(localStorage.getItem(storageKey) || '[]') }
  catch { return [] }
}
type Modal = 'tabs' | 'guide' | 'history' | 'save'
const titles = { tabs:'슬라이드 탭과 즐겨찾기',guide: '사용 가이드', history: '관찰 기록', save: '관찰 저장' }

function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog ref={ref} aria-label={title} onCancel={e => { e.preventDefault(); close() }}
    onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div className="dialog-inner">
      <header><h2>{title}</h2><button className="icon-button" aria-label="닫기" onClick={close}><X/></button></header>
      {children}
    </div>
  </dialog>
}

function tip(state: Experiment) {
  const { lesson, cut, stain, frozen, selected } = state
  if (frozen) return '슬라이드가 ' + frozen.angle + '°, 위치 ' + frozen.position + '%에 고정되어 있습니다. 3D 모델의 고정 버튼을 누르면 현재 절단면으로 돌아갑니다.'
  if (state.compare) return '네 모형은 같은 위치와 배율을 공유합니다. 샘 기저부와 표면 부근을 번갈아 보며 톱니 모양이 이어지는 깊이를 비교하세요.'
  if (selected !== null && !intersection(selected,cut,state.specimen)) return '선택한 샘이 절편에 포함되지 않았습니다. 절단 위치나 각도를 바꿔 선택한 샘을 찾아보세요.'
  if (state.specimen !== 'normal') return cases[state.specimen].hint
  if (state.cell!==null && lesson===0) return '청록색으로 표시된 세포가 3D 세포 모형 가운데에 있습니다. 양쪽에서 이웃 세포를 눌러 같은 번호가 선택되는지 확인하세요.'
  if (lesson !== 0) return lessons[lesson].description
  if(stain!=='H&E'&&stain!=='PAS')return dyes[stain].join(' · ')
  if (stain === 'PAS') return lessons[2].description
  if (cut.angle === 0 && cut.position < 15) return '점막의 깊은 쪽입니다. 절단 위치를 올려 샘의 막힌 바닥에서 내강이 나타나는 지점을 찾아보세요.'
  if (cut.angle === 0) return '대장샘을 가로로 자르면 둥근 고리 모양이 보입니다. 절단 각도를 바꿔 같은 샘이 어떻게 달라지는지 살펴보세요.'
  if (cut.angle === 90) return lessons[1].description
  return '샘을 비스듬히 자르면 단면이 길쭉해집니다. 각도를 90°에 가깝게 바꾸며 내강이 길어지는 모습을 살펴보세요.'
}

type SlideTab={id:string;title:string;state:Experiment;star:boolean}
const tabKey='patho-slide:tabs:v1'
const slideKey=(s:Experiment)=>s.deck?'cases/'+organs[s.deck.index][0]:s.study?.id??
  (s.organ?.topic??(s.compare?'GI-02':lessons[s.lesson].id)+'/'+s.specimen)+
  (s.reference?'/'+(s.reference.organ??'colon'):'')
function modelLink(){
  const topic=location.hash.startsWith('#model/')?location.hash.slice(7):''
  return isOrgan(topic)||topic==='GI-01'?topic:null
}
export type LabRoute={code:string; dye?:Stain; field?:{point:number;um:number}; restore?:boolean}
function experiment(route:LabRoute){
  const {code,dye,field}=route
  // The navigation entry keeps its "reload" flag for the entire document.
  // A later hash change must start the requested lesson, even if a previous
  // delayed save raced the URL update in an older release.
  if(route.restore&&!code.startsWith('model/')&&(performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming)?.type==='reload'){
    const saved=readLocal<{hash:string;state:Experiment}|null>(tabKey+':last',null)
    if(saved?.state&&saved.hash==='#'+code){
      const ref=saved.state.reference
      if(!code.startsWith('wsi/')||(ref&&(ref.organ??'colon')===code.slice(4)))return saved.state
    }
  }
  if(code.startsWith('lab/')){
    const {topic,variant,view,cut,stain,camera,open}=readSection(code.slice(4))
    const base={...preset(0),view,cut,stain,camera,initialPose:{camera,open}}
    return topic==='GI-01'?{...base,specimen:specimens[variant]}:
      {...base,organ:{topic,altered:!!variant,mask:0}}
  }
  const next=fromTopic(code.startsWith('model/')?code.slice(6):code)
  if(field&&next.reference){
    next.reference={...landmark(!!field.point,field.um===800?100:400,next.reference.organ),linked:false}
  }
  return dye?{...next,stain:dye}:next
}
type Props={route:LabRoute;onSection:(path?:string)=>void;covered:boolean;showAtlas:(s:string)=>void}
function available(code:string){
  const [group,id,extra]=code.split('/')
  if(group==='lab')return valid(id)||id==='GI-02'
  if(extra)return false
  if(group==='wsi')return Object.hasOwn(scans,id)
  if(group==='stain')return stains.some(s=>s[0]===id)
  if(group==='cases')return organIndex(id)>=0
  if(group==='diagram')return isStudy(id)
  if(group==='volume')return isStudy(id)&&hasVolume(id)
  const topic=group==='model'?id:code
  return isStudy(topic)||isOrgan(topic)||lessons.some(l=>l.id===topic)
}
export default function Laboratory(props:Props){
  if(!available(props.route.code))return props.route.code.startsWith('wsi/')?<Missing list="start/slides" label="표본 목록"/>:<Missing/>
  return <Viewer {...props}/>
}
function Viewer({route,covered,showAtlas,onSection}:Props){
  const {ticket}=useTour()
  const [state, set] = useState<Experiment>(()=>experiment(route))
  const [cutaway,expose]=useState(state.initialPose?.open??(ticket?.id==='colon'&&ticket.at===1))
  const { study,deck,organ,reference, layers, mark, lesson, camera, cut, frozen, view, selected, focus, stain, moving, labels, specimen, compare, cell } = state
  const pairKey=reference?(reference.organ??'colon'):undefined
  useEffect(()=>{
    // Keep direct links and the selected site section in sync when opening,
    // closing or changing a WSI inside the same mounted microscope.
    onSection(pairKey?'start/slides':'atlas')
    if(pairKey||location.hash.startsWith('#wsi/')){
      const code=pairKey?'wsi/'+pairKey:organ?.topic??lessons[lesson].id
      if(location.hash!=='#'+code)history.replaceState(history.state,'',location.pathname+location.search+'#'+code)
    }
    return ()=>onSection(undefined)
  },[pairKey,organ?.topic,lesson,onSection])
  const [showMap,toggleMap] = useState(true)
  const [tool,setTool] = useState<Tool>('pan')
  const coordinates = useRef<HTMLSpanElement>(null)
  const base = lessons[lesson]
  const item = study?{...base,...topics.find(t=>t.id===study.id)!}:
    deck?{...base,id:organs[deck.index][0],name:organs[deck.index][1]+' 병변 비교',english:'Histopathology'}:organ ? {...base,...topicInfo(organ.topic)} : compare ? lessons[5] : specimen==='normal' ? base : {...cases[specimen], id:'GI-02',url:sourceFor(specimen)}
  useEffect(()=>{
    if(!organ&&!compare&&location.hash==='#GI-02')history.replaceState(history.state,'',location.pathname+location.search+'#GI-01')
  },[organ,compare])
  const [sites, setSites] = useState<CellSite[]|null>(null)
  const strip = useMemo(()=>cell===null||!sites?[]:cellStrip(sites,cell,specimen,
    base.id==='L-01'?false:['L-02','C-03'].includes(base.id)?true:undefined),[cell,sites,specimen,base])
  const activeCell = strip[0] ?? null
  const patch = (change: Partial<Experiment>) => set(prev => {
    const next={...prev,...change}
    if (change.view && prev.reference?.linked && change.reference===undefined)
      next.reference=followModel(prev.reference,prev.view,change.view)
    return next
  })
  const [expanded, expand] = useState<'model' | 'slide' | null>(()=>modelLink()?'model':null)
  useEffect(()=>{
    const topic=modelLink()
    if(topic&&!expanded)history.replaceState(history.state,'',location.pathname+location.search+'#'+topic)
  },[expanded])
  const [modal, show] = useState<Modal | null>(null)
  const [label, setLabel] = useState('')
  const [findingSpecimen, setFinding] = useState<Specimen>('normal')
  function updateOrgan(values:Partial<OrganView>){
    if(organ)patch({organ:{...organ,...values},...(values.altered!==undefined?{mark:null}:{})})
  }
  function highlight(mask:number){updateOrgan({mask:organ?.mask===mask?0:mask})}
  const changeAtlas=useCallback((values:Partial<OrganView>)=>{
    set(prev=>prev.organ?{...prev,organ:{...prev.organ,...values},mark:values.altered===undefined?prev.mark:null}:prev)
  },[])
  const cutAtlas=useCallback((cut:Cut)=>set(prev=>({...prev,cut,view:{...prev.view,u:0,v:0},mark:null,
    reference:prev.reference?.linked?followModel(prev.reference,prev.view,{...prev.view,u:0,v:0}):prev.reference})),[])
  const expandAtlas=useCallback(()=>expand(old=>old?null:'model'),[])
  const pendingTab=useRef(0)
  const sourceCell=useRef<Experiment|null>(null)
  const changeLab=useCallback((next:Experiment,saveRoute=true)=>{
    cancelAnimationFrame(pendingTab.current)
    if(!next.study?.id.startsWith('C-'))sourceCell.current=null
    const code=next.study?.mode==='volume'?'volume/'+next.study.id:next.reference?'wsi/'+(next.reference.organ??'colon'):next.deck?'cases/'+organs[next.deck.index][0]:next.study?.id??next.organ?.topic??(next.compare?'GI-02':lessons[next.lesson].id)
    const path=location.pathname+location.search+(code?'#'+code:'')
    if(saveRoute && location.hash.slice(1)!==code)history.pushState(history.state,'',path)
    if(next.initialPose)expose(next.initialPose.open)
    setTool('pan');set(next);setLabel('');show(null);expand(null)
    document.getElementById('ps-page')?.scrollTo(0,0)
  },[])
  const paired=!!reference
  const firstView=useRef<FirstView|null>(null)
  const pose=useRef<Camera|undefined>(undefined)
  const trackCamera=useCallback((camera:Camera)=>{pose.current=camera},[])
  const go=useCallback((code:string)=>{
    // Carry the microscope centre, stain and tissue variant both ways. The
    // separate WSI, disease and comparative workspaces have their own grids.
    if(code.startsWith('cut/')){
      const s=latest.current?.state
      if(s&&!s.study&&!s.deck&&!s.compare&&!s.organ?.disease){
        const current=s.organ
        const path=pathFor({topic:current?.topic??'GI-01',variant:current?+current.altered:specimens.indexOf(s.specimen),
          cut:s.frozen??s.cut,view:s.view,stain:s.stain,camera:current?pose.current??s.camera:s.camera,open:true,mark:true})
        showAtlas(path)
      }else showAtlas(code)
      return
    }
    if(/^(?:start|anatomy|panel|marrow|blood|atlas|slide)(?:\/|$)/.test(code)){showAtlas(code);return}
    const preview=warmOrgan(code)
    const next=fromTopic(code,paired)
    // Give the decoded image priority over mounting the 3D inspector.
    // Only reuse a mounted atlas canvas, never a scan or a comparison.
    if(next.organ&&firstView.current&&(preview?.naturalWidth||hasPreview(code))&&!paired){
      cancelAnimationFrame(pendingTab.current)
      firstView.current({...next.organ,...next.cut,...next.view,focus:0,stain:next.stain,specimen:next.specimen})
      pendingTab.current=requestAnimationFrame(()=>startTransition(()=>changeLab(next)))
    }else changeLab(next)
  },[changeLab,paired,showAtlas])
  const request=useRef(route)
  useEffect(()=>{
    if(route===request.current)return
    request.current=route
    changeLab(experiment(route),false)
    if(route.code.startsWith('model/'))expand('model')
  },[route,changeLab])
  useEffect(()=>()=>cancelAnimationFrame(pendingTab.current),[])
  function inspect(name:string,kind=specimen) { setLabel(name);setFinding(kind) }
  function pickCell(id:number) {
    patch({cell:id, selected:null})
    inspect(goblet(id,specimen)?'술잔세포':specimen==='adenoma'?'선종 상피세포':'흡수상피세포')
  }
  function choose(kind:Specimen) {
    setTool('pan');expand(null)
    patch({mark:null,specimen:kind,compare:false,lesson:0,cell:null,selected:null,frozen:null,cut:frozen??cut})
    setLabel('')
  }
  function toggleCompare() {
    setTool('pan')
    patch({reference:null,mark:null,compare:!compare,lesson:0,cell:null,selected:null,cut:frozen??cut,frozen:null})
    setLabel('')
  }
  const togglePair=useCallback(()=>{
    setLabel('');setTool('pan')
    set(prev=>{
      const {reference,frozen,cut,view,organ}=prev
      return {...prev,compare:false,reference:reference?null:landmark(!organ&&(frozen??cut).angle>=60,view.zoom,organ&&sourceKey(organ.topic))}
    })
  },[])
  function moveScan(next:Reference) {
    if(reference&&next.organ!==reference.organ){
      const topic=pairedTopic(next.organ??'colon')
      if(isOrgan(topic)&&topic!==organ?.topic){
        changeLab({...fromTopic(topic),reference:next},false)
        return
      }
    }
    if(reference?.linked && next.linked){
      patch({reference:next,view:followScan(view,reference,next,frozen??cut),cell:cell===null?null:0})
    } else patch({reference:next})
  }
  function jump(long:boolean) {
    if(reference?.organ&&pairFor(reference.organ).extra){
      patch({reference:{...landmark(long,reference.zoom||view.zoom,reference.organ),linked:reference.linked}})
      return
    }
    if(organ){
      patch({reference:landmark(long,view.zoom,reference?.organ??sourceKey(organ.topic))})
      return
    }
    patch({reference:landmark(long),cut:{angle:long?90:0,position:50},frozen:null,view:startView,
      mark:null,selected:null,cell:null,stain:'H&E',focus:0})
    setLabel(''); setTool('pan')
  }
  function reset() {
    if(mark)writeLocal(markKey,null)
    setTool('pan')
    set(study?fromTopic(study.id):deck?fromTopic('cases/'+item.id):organ?fromTopic(organ.topic):{...preset(compare ? 5 : lesson),specimen})
    setLabel('')
    notify('관찰 설정을 초기화했습니다.')
  }
  const [notes, setNotes] = useState(getRecords)
  const [memo, setMemo] = useState('')
  const [error, setError] = useState(false)
  const [toast, notify] = useState('')
  const [tabs,setTabs]=useState<SlideTab[]>(()=>readLocal(tabKey,[]))
  const tabId=slideKey(state)
  const latest=useRef<SlideTab>(null)
  const star=!!tabs.find(t=>t.id===tabId)?.star
  const heading=pairKey?slideName(pairKey):item.name
  const title=pairKey?heading+' · 모형 대조':heading
  const current:SlideTab={id:tabId,title:pairKey?heading+' · 참고 모형 '+item.name:item.name,state:{...state,moving:false},star}
  const recent=[current,...tabs.filter(t=>t.id!==tabId)]
  useEffect(()=>{
    const old=latest.current
    if(old&&old.id!==tabId)setTabs(items=>[old,...items.filter(t=>t.id!==old.id)].filter((t,i)=>i<11||t.star))
    latest.current=current
  },[state,tabId,star])
  useEffect(()=>{
    if(covered)return
    // Writes are deferred during panning. Flush the most recent state on reload.
    const hash=location.hash
    const save=()=>{
      if(hash!==location.hash||request.current!==route)return
      const ok=writeLocal(tabKey,recent)&&writeLocal(tabKey+':last',{hash,state:current.state})
      if(!ok)notify('슬라이드 탭을 이 기기에 저장하지 못했습니다.')
    }
    const timer=setTimeout(save,280)
    window.addEventListener('pagehide',save)
    return ()=>{clearTimeout(timer);window.removeEventListener('pagehide',save)}
  },[state,tabs,covered,route])
  useEffect(() => {
    if(!covered)document.title = title + ' · Patho Slide'
  }, [title,covered])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => notify(''), 2300)
    return () => clearTimeout(timer)
  }, [toast])
  useEffect(() => {
    function key(e: KeyboardEvent) { if (!modal && !covered && e.key === 'Escape') { if(label) setLabel(''); else if (tool!=='pan') setTool('pan'); else expand(null) } }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [modal,covered,label,tool])
  const close = () => { show(null); setError(false) }
  function write(records: Note[]) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(records))
      setNotes(records)
      return true
    } catch { setError(true); return false }
  }
  function save() {
    if (!write([{ time: Date.now(), memo: memo.trim(), state:{...state,cell:activeCell ?? cell} }, ...notes])) return
    close()
    notify('관찰 기록에 저장했습니다.')
  }
  function select(id: number | null) {
    const chosen = id === selected ? null : id
    const point = chosen !== null ? intersection(chosen, frozen ?? cut,specimen) : null
    inspect(chosen!==null?'대장샘':'')
    patch({selected: chosen, cell:null, view: point ? { ...view, u: point.u, v: point.v } : view})
  }
  const locked = Boolean(frozen)
  const syncTitle = locked ? '절단면 다시 연동' : '슬라이드 고정'
  function zoomTo(zoom:number) {
    const site = sites?.find(s=>s.id===activeCell)
    const scale = 820/view.zoom
    const el = document.querySelector('.slide canvas')
    const aspect = el ? el.clientHeight/el.clientWidth : 1
    patch({cell:activeCell??cell,view:site ?
      {zoom,u:view.u+(site.x-.5)*scale,v:view.v+(site.y-.5)*scale*aspect} : {...view,zoom}})
  }
  const modelTitle = cell===null ? '3D 조직 모델' : '3D 세포 모델'
  const fullModel = modelTitle+(expanded==='model'?' 축소':' 전체 화면')
  const plane = frozen ?? cut
  const markKey=['patho-slide:measure',organ?.topic??specimen,!!organ?.altered,plane.angle,plane.azimuth??0,plane.position].join('/')
  useEffect(()=>{
    if(!compare&&!study&&!deck){
      const saved=readLocal<Measurement|null>(markKey,null)
      if(saved)set(prev=>prev.mark?prev:{...prev,mark:saved})
    }
  },[markKey,compare,!!study,!!deck])
  function setMeasure(value:Measurement|null){
    if(!writeLocal(markKey,value))notify('측정값을 이 기기에 저장하지 못했습니다.')
    patch({mark:value});setTool('pan')
  }
  const slide=
          <SlideViewer key={organ?'atlas':'colon'} firstView={organ?firstView:undefined} caption={item.name} organ={organ}
            specimen={specimen} cell={activeCell} pickCell={organ?highlight:pickCell} onSites={cell===null?undefined:setSites}
            cut={plane} selected={selected} select={organ?()=>highlight(0):select} stain={stain} focus={focus} view={view}
            tool={tool} mark={mark} measure={setMeasure} coordinates={coordinates} showMap={showMap}
            change={view=>{patch({view,cell:cell===null?null:0});if(cell!==null)setLabel('')}} labels={labels}
            pickLabel={(s,id)=>{if(organ)return highlight(id??0);if(id) patch({cell:id,selected:null});inspect(s)}}/>
  return <>
    <header className="topbar">
      <div className="title">
        <span className="code">{pairKey?'PS-'+scanNumber(pairKey):item.id}</span>
        <h1 title={title}>{heading}</h1>
        {pairKey?<span className="english">참고 모형 · {item.name}</span>:<span className="english" lang="en">{item.english}</span>}
      </div>
      <nav aria-label="메인">
        <button aria-label="전장 표본" title="슬라이드 목록에서 실물 표본 또는 모형 대조 열기" onClick={()=>go('start/slides')}><Images/><span>전장 표본 {Object.keys(scans).length}</span></button>
        <button aria-label="슬라이드 탭" title="슬라이드 탭과 즐겨찾기" onClick={()=>show('tabs')}><PanelsTopLeft/></button>
        <button aria-label="관찰 기록" title="관찰 기록" onClick={()=>show('history')}><History/><span>관찰 기록</span></button>
        <button aria-label="사용 가이드" title="사용 가이드" onClick={()=>show('guide')}><CircleHelp/></button>
        <i className="divider"/>
        <button aria-label="초기화" title="초기화" onClick={reset}><RotateCcw/></button>
        <button className="primary" aria-label="관찰 저장" title="관찰 저장" onClick={()=>{setMemo('');show('save')}}><Bookmark/><span>관찰 저장</span></button>
      </nav>
    </header>
    <OrganBar slide={pairKey} subject={item.id} active={study||deck?item.id:organ?.topic??(compare?'GI-02':'GI-01')} go={go} deck={!!deck} paired={!!reference} togglePair={togglePair}/>
    {study||deck?<Suspense fallback={<main className="work-loading">자료를 여는 중…</main>}>
      {study?<StudyLab value={study} back={sourceCell.current?()=>{if(sourceCell.current)changeLab(sourceCell.current)}:undefined} set={study=>patch({study})} go={go}/>:
        <CaseLab deck={deck!} set={deck=>patch({deck})} view={view} move={view=>patch({view})} go={go}/>}
    </Suspense>:<main>
      {organ?<AtlasSidebar organ={organ} initialPose={state.initialPose} trackCamera={trackCamera} change={changeAtlas} cut={cut} onCut={cutAtlas}
        stain={stain} expanded={expanded==='model'} expand={expandAtlas}/>:
      <aside className={cellLessons.includes(item.id)?'sidebar cell-lesson':'sidebar'} aria-label="슬라이드와 절단 설정">
        <CaseBar active={specimen} compare={compare} choose={choose} toggle={toggleCompare} paired={!!reference} togglePair={togglePair}/>
        <section className={'dock'+(expanded==='model'?' expanded':'')} aria-label={compare?'공통 관찰 설정':modelTitle}>
          {compare ? <>
            <header className="section-head"><h2><Link2/>공통 관찰 설정</h2></header>
            <ComparePresets change={patch}/>
          </> : <>
            <header className="section-head">
              <h2><Box/>{modelTitle}</h2>
              {cell===null&&!layers&&<button className="lab-open-cut"
                aria-pressed={cutaway} aria-label="모형의 절단면 표시"
                title={cutaway?'조직 외형 보기':'절단면까지 조직을 걷어내기'}
                onClick={()=>expose(!cutaway)}>단면</button>}
              <button className="sync" onClick={()=>{
                patch({cell:cell===null?null:0,frozen:locked?null:cut,view:locked?{...view,v:0}:view,mark:locked?null:mark})
                notify(locked?'절단면과 슬라이드를 연동했습니다.':'현재 절편을 고정했습니다.')
              }} title={syncTitle} aria-label={syncTitle} aria-pressed={!locked}>
                {locked?<Link2Off/>:<Link2/>}{locked?'고정':'연동'}
              </button>
              <button className="icon-button" title={fullModel} aria-label={fullModel} onClick={()=>expand(expanded?null:'model')}>
                {expanded?<Minimize/>:<Maximize/>}</button>
            </header>
            <div className="model-stage">
              <div className="mode-switch" role="group" aria-label="모형 수준">
                <button aria-pressed={cell===null&&!layers} onClick={()=>{patch({cell:null,layers:null});setLabel('')}}>조직</button>
                <button aria-pressed={cell===null&&!!layers} onClick={()=>{patch({cell:null,layers:layers??initialLayers});setLabel('')}}>내부</button>
                <button aria-pressed={cell!==null} onClick={()=>{
                  patch({cell:0,selected:null,view:{...view,zoom:Math.max(400,view.zoom)}})
                  setLabel('')
                }}>세포</button>
              </div>
              <button role="switch" className="motion" title="미세 움직임" aria-label="미세 움직임" aria-checked={moving} onClick={()=>patch({moving:!moving})}>
                {moving?<Pause/>:<Play/>}
              </button>
              <Suspense fallback={<span className="model-loading">모델 불러오는 중…</span>}>
                {cell===null?<ModelViewer cutaway={cutaway} layers={layers??null} stain={stain} specimen={specimen} cut={cut} selected={selected} select={select} moving={moving} camera={camera} change={camera=>patch({camera})}/> :
                <CellViewer ids={strip} pending={!sites} moving={moving} pick={pickCell} specimen={specimen} stain={stain}/>}
              </Suspense>
            </div>
          </>}
          {cell!==null&&!compare&&<div className="organelle-links">
            <strong>세포소기관 <small>· 확대 모형</small></strong>
            {['소포체','골지체','미토콘드리아','리소좀'].map((name,i)=>
              <button key={name} onClick={()=>{
                sourceCell.current={...state,cell:activeCell??cell}
                changeLab(fromTopic('volume/C-0'+(i+4)))
              }}>{name}</button>)}
          </div>}
          {layers && cell===null && !compare && <LayersPanel state={layers} set={layers=>patch({layers})}/>}
          <CutControls stain={stain} specimen={specimen} cut={cut} onCut={next=>{
            const point = selected!==null && !frozen ? intersection(selected,next,specimen) : null
            if(!frozen && cell!==null) setLabel('')
            patch({cut:next,mark:frozen?mark:null,cell:frozen||cell===null?cell:0,
              view:frozen?view:{...view,u:point?.u??view.u,v:point?.v??0}})
          }}/>
        </section>
        <section className="tip">
          <h2><Lightbulb/>관찰 포인트</h2>
          <p>{tip(state)}</p>
          {compare ? <small>각 소견을 누르면 설명과 원문이 열립니다.</small> :
          specimen!=='normal' ? <button onClick={()=>inspect('대장샘',specimen)}>소견과 원문<ArrowUpRight/></button> :
          <a href={item.url} target="_blank" rel="noreferrer">{item.url.includes('histologyguide')?'실제 표본 보기':'참고 자료 보기'}<ArrowUpRight/></a>}
        </section>
      </aside>}
      <section className={'viewer'+(expanded==='slide'?' expanded':'')} aria-label="2D 슬라이드">
        <Toolbar tool={tool} setTool={setTool} clear={()=>setMeasure(null)} hasMark={!!mark}
          center={()=>patch({view:{...view,u:0,v:0},cell:cell===null?null:0})} compare={compare}
          stain={stain} zoom={view.zoom} onStain={stain=>patch({stain})} onZoom={zoomTo}
          labels={labels} toggleLabels={()=>{patch({labels:!labels});setTool('pan')}} showMap={showMap} toggleMap={()=>toggleMap(!showMap)}
          expanded={expanded==='slide'} expand={()=>expand(expanded?null:'slide')}/>
        {compare ? <Comparison settings={{view,cut,stain,focus}} change={patch} open={choose} info={kind=>inspect('대장샘',kind)}/> :
          reference ? <div className="paired">
            <div className="simulated">
              <header className="pair-head"><strong>모의 절편</strong><span>{organ?item.name:cases[specimen].short} · {stain}</span>
                <small>{reference.linked?'시야 폭 연동':'독립 이동'}</small></header>
              {slide}
              <div className="scan-info">서로 다른 조직입니다. 연동하면 시야 폭과 이동 거리를 맞춥니다.</div>
            </div>
            <Suspense fallback={<div className="scan-info">실제 표본 여는 중…</div>}>
              <ReferenceSlide key={reference.organ??'colon'} value={reference} update={moveScan} modelZoom={view.zoom} jump={jump} close={togglePair}/>
            </Suspense>
          </div> : slide}
        <div className="statusbar">
          <span className="lab-power" title="모의 절편의 모형 기준 배율"><Microscope/>모의<span className="magnification">{view.zoom}×</span></span>
          {!compare && <span className="coordinates" ref={coordinates}>X —   Y — µm</span>}
          <span className="slice-value">{locked&&<Link2Off/>}{plane.angle}°{plane.azimuth ? ' · 방위 '+plane.azimuth+'°':''} · 위치 {plane.position}%</span>
          <FocusControl value={focus} change={focus=>patch({focus})}/>
        </div>
      </section>
    </main>}
    <footer><span><GraduationCap/>교육용 시뮬레이션 · 실제 표본과 차이가 있으며 진단에 사용할 수 없습니다.</span>
      <span className="hint">{study||deck?'확대 후 드래그로 이동 · 펜 버튼으로 필기 및 사진 저장':compare?'드래그로 네 시야 동시 이동':tool==='pan'?'드래그로 이동 · 휠로 확대 및 축소 · 클릭으로 구조 선택':
        tool==='length'?'두 지점 사이를 드래그해 길이를 측정하세요.':'드래그로 사각형의 면적을 측정하세요.'}</span></footer>
    {label && <Finding label={label} specimen={findingSpecimen} stain={stain} close={()=>setLabel('')}/>}
    {modal && <Dialog title={titles[modal]} close={close}>
      {modal==='tabs'&&<div className="slide-tabs">
        <p>최근 자료를 다시 열거나 별표로 고정하세요. 배율과 절단면, 마지막 측정값도 이 브라우저에 저장됩니다.</p>
        {[true,false].map(favorite=><section key={String(favorite)}>
          <h3>{favorite?'즐겨찾기':'최근 슬라이드'}</h3>
          {recent.filter(t=>t.star===favorite).map(t=><div key={t.id} className={t.id===tabId?'active-tab':''}>
            <button aria-label={t.star?'즐겨찾기 해제':'즐겨찾기 추가'} title={t.star?'즐겨찾기 해제':'즐겨찾기 추가'} aria-pressed={t.star}
              onClick={()=>setTabs(recent.map(r=>r.id===t.id?{...r,star:!r.star}:r))}><Star fill={t.star?'currentColor':'none'}/></button>
            <button onClick={()=>changeLab(t.state)}><strong>{t.title}</strong>
              <small>{t.id===tabId?'현재 탭 · ':''}{t.state.study||t.state.deck?'조직':t.state.view.zoom+'× · '+t.state.stain}
              {t.state.mark?' · '+measureText(t.state.mark):''}</small></button>
            {t.id!==tabId&&<button aria-label={t.title+' 탭 닫기'} onClick={()=>setTabs(tabs.filter(r=>r.id!==t.id))}><X/></button>}
          </div>)}
          {!recent.some(t=>t.star===favorite)&&<p>{favorite?'별표를 누르면 여기에 표시됩니다.':'최근 슬라이드가 없습니다.'}</p>}
        </section>)}
      </div>}
      {modal === 'guide' && <div className="guide-text">
        <h3>탐색과 측정</h3>
        <p>슬라이드를 끌거나 방향키로 움직이고 마우스 휠로 커서 주변을 확대하세요. 터치 화면에서는 두 손가락을 벌리거나 모아 배율을 바꿉니다. 오른쪽 위 지도를 누르면 해당 위치로 이동합니다. 좌표는 절편 왼쪽 위를 기준으로 합니다.</p>
        <p>자 또는 사각형 도구를 고른 뒤 드래그하면 모형 기준 길이나 면적이 표시됩니다. 마지막 측정 하나를 관찰 기록에 함께 저장할 수 있습니다. 절편을 바꾸면 표시가 지워집니다.</p>
        <h3>필기와 이미지 저장</h3>
        <p>화면 왼쪽 위 펜 버튼에서 자유 필기, 영역 표시, 수동 세포 계수를 선택하세요. 누른 도구를 다시 누르면 드래그로 시야를 옮길 수 있습니다. 필기, 계수, 측정은 이 브라우저에 저장됩니다. 사이트 데이터를 지우면 사라집니다. 같은 표본이나 절단면을 열면 필기가 다시 보입니다. 펜 옆 버튼으로 90° 회전과 색상 조절이 가능하며 PNG 저장에도 적용됩니다. 상단 탭 메뉴에서 이전 자료를 열거나 별표를 눌러 고정하세요.</p>
        <p>100배 넓은 시야는 3D 블록 주변까지 조직을 생성합니다. 세포 추적은 원래 블록 안에서만 가능합니다. 실제 표본은 원본 범위를 유지합니다.</p>
        <h3>병리 사전</h3>
        <p>소견 비교에서 정상과 병변의 같은 폭을 보며 시야를 전환하세요. 해설을 가리고 관찰한 뒤 즐겨찾기 별표를 남길 수 있습니다. 3D 모델은 표지 그림으로 고를 수 있습니다. 정밀 해부의 단면 대조는 현재 절단면의 구조도를 표시합니다. 염색·검사와 분자기전에서 실제 사진 및 실험 구조를 볼 수 있습니다. 이전 화면으로 돌아가려면 브라우저의 뒤로 가기를 사용하세요.</p>
        <h3>기본 구조와 병변 비교</h3>
        <p>병리 사전의 주제 자료에서 구조와 소견을 열면 기초 도식 두 개를 나란히 놓고 구조나 염색 반응을 바꿀 수 있습니다. 밀어서 비교로 경계를 움직이고, 입체 관찰에서 모형을 돌려 보세요. 방향과 위치를 바꾸면 같은 모형의 단면이 갱신됩니다. H-03~12에서는 실제 사진을 고를 수 있습니다. 병변 비교에서는 각 창의 표본을 따로 고르거나 장기별 기준·염증·양성·악성 예시를 한 번에 볼 수 있습니다. 사진 확대율은 각 창의 맞춤 크기에 대한 비율입니다.</p>
        <h3>장기별 조직</h3>
        <p>상단의 장기별 조직 메뉴에서 90개 주제를 고를 수 있습니다. 장기 모형에서 구조 이름이나 절편을 누르면 선택한 부분이 입체로 분리됩니다. 전체 보기로 돌아가 절단 각도와 위치를 바꿔 보세요. 각 모형은 해당 조직의 일부 구조를 단순화해 표현합니다.</p>
        <h3>대장 세포 단위 관찰</h3>
        <p>세포 모드에서 청록색으로 강조된 세포와 가운데 입체 모형의 번호를 비교하세요. 이웃 세포를 누르면 선택이 바뀝니다. 현재 모의 절편에 걸린 세포를 펼쳐 보여주는 확대 도식입니다.</p>
        <h3>실제 표본과 비교</h3>
        <p>실제 표본을 누르면 대장(CPTAC) 또는 위·회장·간·신장 겉질·폐·유방(GTEx)의 H&amp;E 스캔과 모의 절편을 함께 볼 수 있습니다. 종양 표본 또는 회장 2를 눌러 다른 스캔을 열 수 있습니다. GTEx 표본의 두 관찰점 주변은 약 0.49 µm/픽셀, 전체 스캔은 약 1.98 µm/픽셀까지 제공합니다. 연동은 물리적인 시야 폭과 이동 거리를 맞춥니다. 서로 다른 조직에서 같은 세포가 대응하지는 않습니다. 전장 보기와 지도 이동은 연동을 해제합니다. 가로 샘과 세로 샘을 누르면 비교할 시야로 돌아옵니다.</p>
        <p>염색, 초점, 절단은 모의 절편에 적용됩니다. 실제 표본에서는 펜 메뉴로 길이와 면적을 잴 수 있습니다. 표본의 눈금과 측정값은 스캔의 픽셀 간격을 기준으로 계산합니다.</p>
        <h3>병변 비교</h3>
        <p>4종 비교에서 한 화면을 드래그하면 같은 위치가 함께 이동합니다. 샘 기저부, 표면 부근, 핵 배열을 차례로 확인하세요. 모든 병변은 교육용 모형이며 진단에 사용할 수 없습니다.</p>
        <h3>3D 조직 모델과 단면</h3>
        <p>조직 보기의 단면 버튼을 누르면 현재 각도와 깊이까지 잘린 조직을 돌려서 볼 수 있습니다. 연동 상태에서 횡단면과 종단면을 바꾸고, 같은 샘이 슬라이드에서 어떤 모양이 되는지 확인하세요.</p>
        <p>절단 각도는 기울기를, 절단 방위는 회전 방향을 조절합니다. 내부 보기에서 층 이름을 고른 뒤 불투명도를 바꾸거나 눈 아이콘으로 숨기세요. 층 분리는 공간 관계를 보기 위한 교육용 표현입니다.</p>
        <p>절단면 열기는 시선 가까이의 조직을 걷어냅니다. 분리하거나 절단면을 열면 외벽은 자동으로 숨겨집니다. 정밀 화면에서는 모든 내부 층이 켜져 있고 분리 값이 0이면 모의 염색 단면이 표시됩니다. 그래픽 가속을 쓸 수 없을 때는 내부 구조를 간략히 표시합니다.</p>
        <p>드래그하거나 방향키로 모형을 돌려 보세요. 청록색 면이 조직을 자르는 위치입니다. 미세 움직임은 교육용 효과이며 실제 생체 운동을 재현하지 않습니다.</p>
        <h3>2D 슬라이드</h3>
        <p>절단 방향과 위치를 바꾸면 같은 조직의 단면이 달라집니다. 연동 버튼으로 단면을 고정하고, 드래그로 시야를 이동하세요. 배율과 눈금은 모형 기준입니다.</p>
        <h3>구조와 염색</h3>
        <p>어느 화면에서든 샘을 선택해 보세요. 구조 표시를 켜고 이름을 누르면 설명이 나옵니다. H&E와 PAS를 번갈아 보며 점액의 색을 비교하세요. 초점은 절단 위치를 유지한 채 깊이별 선명도만 바꿉니다.</p>
        <h3>관찰 기록</h3>
        <p>메모와 관찰 설정은 이 브라우저에만 저장됩니다. 전체 화면이나 창을 닫으려면 Esc 키를 누르세요.</p>
      </div>}
      {modal === 'save' && <>
        <h3>{title}</h3>
        {study?<p>{choices(study.id)[study.left]}{study.pair&&' · '+choices(study.id)[study.right]} · {Math.round(study.zoom*100)}%</p>:
          deck?<p>{(deck.mode==='both'?[deck.active]:deck.indices.slice(0,deck.four?4:2)).map(i=>fields[i][0]).join(' · ')}</p>:
          <p>{(frozen ?? cut).angle}° · 방위 {(frozen ?? cut).azimuth??0}° · 위치 {(frozen ?? cut).position}%{reference?' · 실제 표본 비교':''} · {stain} · {view.zoom}× · 초점 {Number((focus*.02).toFixed(2))} µm{mark && ' · '+measureText(mark)}</p>}
        <textarea aria-label="관찰 메모" rows={4} placeholder="관찰한 내용을 기록해 보세요 (선택)" maxLength={600} value={memo} onChange={e => setMemo(e.target.value)}/>
        <div className="save-footer"><small>이 브라우저에만 저장됩니다.</small><button className="button primary" onClick={save}>저장</button></div>
      </>}
      {modal === 'history' && <>
        {!notes.length && <div className="empty"><Bookmark/><h3>아직 저장한 관찰이 없습니다.</h3><p>관찰 저장을 눌러 기록을 남겨 보세요.</p></div>}
        {notes.map(note => <div className="note" key={note.time}>
          <button onClick={() => {changeLab({...preset(note.state.lesson),...note.state,cell:note.state.cell??null})}}>
            <b>{note.state.reference&&slideName(note.state.reference.organ??'colon')+' · 참고 모형 '}{note.state.study?topics.find(t=>t.id===note.state.study?.id)?.name:
              note.state.deck?organs[note.state.deck.index][1]+' 병변 비교':<>{note.state.organ?topicInfo(note.state.organ.topic).name:note.state.compare?'대장 병변 비교':note.state.specimen&&note.state.specimen!=='normal'?cases[note.state.specimen].name:lessons[note.state.lesson].name} · {note.state.stain} · {note.state.view.zoom}×</>}</b>
            {note.memo && <p>{note.memo}</p>}
            <small>{new Date(note.time).toLocaleString('ko-KR')}</small>
          </button>
          <button className="icon-button" aria-label="기록 삭제" onClick={() => {
            if (confirm('이 관찰 기록을 삭제할까요?')) write(notes.filter(n => n !== note))
          }}><Trash2/></button>
        </div>)}
      </>}
      {error && <p role="alert">브라우저 저장 공간을 사용할 수 없습니다. 저장 권한과 여유 공간을 확인하세요.</p>}
    </Dialog>}
    {toast && <div role="status" className="toast"><Check/>{toast}</div>}
  </>
}
