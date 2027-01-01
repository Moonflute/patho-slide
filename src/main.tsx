import Missing from './Missing'
import {shelfHistory} from './start/history'
import {createRoot} from 'react-dom/client'
import {Suspense,useEffect,useLayoutEffect,useState,useMemo} from 'react'
import {readLocal,writeLocal} from './plane'
import type {Target} from './recall/records'
import type {LabRoute} from './Laboratory'
import type {Stain} from './anatomy'
import './style.css'
import './chrome.css'
import {loadView} from './loadView'
import {TourContext,StepSlot} from './tour/context'
import {readTicket,tourPath,type Ticket} from './tour/progress'
import SiteNav from './SiteNav'
import {collection,homePath,parentPage,anatomyShelf,labAddress} from './sitePaths'

const Start=loadView(()=>import('./start/Start'))
const CutDesk=loadView(()=>import('./cut/Desk'))
const Studio=loadView(()=>import('./studio/Studio'))
const Marrow=loadView(()=>import('./marrow/Marrow'))
const Blood=loadView(()=>import('./blood/Blood'))
const Panel=loadView(()=>import('./clinical/Panel'))
const AtlasShelf=loadView(()=>import('./human/AtlasShelf'))
const HumanAtlas=loadView(()=>import('./human/HumanAtlas'))
const articles={
  read:loadView(()=>import('./articles/ReadingPage')),
  cases:loadView(()=>import('./articles/CasePage')),
  stain:loadView(()=>import('./articles/StainPage')),
  hem:loadView(()=>import('./articles/BloodPage')),
  mol:loadView(()=>import('./articles/MoleculePage'))
}
function article(path:string){
  const area=path.split('/')[1]
  return Object.hasOwn(articles,area)?articles[area as keyof typeof articles]:undefined
}
const Laboratory=loadView(()=>import('./Laboratory'),<div className="work-loading">조직 자료를 여는 중…</div>)

type Route={path:string;recall?:Target;dye?:Stain;field?:LabRoute['field'];restore?:boolean}
const locationPath=()=>homePath(location.hash)
const currentTicket=()=>readTicket(history.state?.psTour,location.hash)
function url(path:string,replace=false,extra?:object){
  const old=locationPath()
  if(old===path&&!extra){
    if(history.state?.psStart)history.replaceState(null,'')
    return
  }
  const from=replace?history.state?.psFrom:old
  history[replace?'replaceState':'pushState']({psFrom:from,...shelfHistory(old,path),...extra},'',location.pathname+location.search+'#'+path)
}

function App(){
  const [ticket,run]=useState(currentTicket)
  const [reset,restart]=useState(0)
  const [route,update]=useState<Route>(()=>({path:locationPath(),restore:true}))
  const [dark,setDark]=useState(()=>readLocal<boolean>('ps:workstation:dark',false)===true)
  const toggle=()=>setDark(!dark)
  const {path}=route
  const start=collection(path)
  const [root]=path.split('/')
  const lab=labAddress(path)
  const [labSection,setLabSection]=useState<string>()
  useEffect(()=>{writeLocal('ps:workstation:dark',dark)},[dark])
  useEffect(()=>{
    function onHistory(){
      const next=locationPath()
      // A viewer can replace its hash while panning. Revisiting the original
      // link must restore it even if React last saw the same route on entry.
      if(next===path)restart(n=>n+1)
      run(currentTicket());update({path:next,restore:true})
    }
    window.addEventListener('hashchange',onHistory)
    return ()=>window.removeEventListener('hashchange',onHistory)
  },[path])
  useLayoutEffect(()=>{
    if(window.scrollY)window.scrollTo(0,0)
    // A route owns the work surface. Never keep another slide renderer,
    // 3D worker or canvas running in a covered window.
    document.getElementById('ps-page')?.focus({preventScroll:true})
  },[path])
  function visit(next:Ticket,path:string,again=false){
    url(path,again,{psTour:next})
    run(next)
    if(again)restart(n=>n+1)
    update({path})
  }
  function leave(){
    run(null)
    if(history.state?.psTour)history.replaceState(null,'')
  }
  function overview(){
    if(!ticket)return
    const path=ticket.origin==='review'?'start/review':tourPath(ticket.id)
    run(null)
    url(path,true)
    update({path})
  }
  function navigate(next:string,dye?:Stain,field?:LabRoute['field']){
    next=homePath(next)
    if(next===path||next===locationPath())restart(n=>n+1)
    run(null)
    url(next,Boolean(route.recall&&next==='start/review'))
    update({path:next,dye,field})
  }
  function go(next:string,dye?:Stain,field?:LabRoute['field']){
    if(ticket&&collection(next)===undefined){visit(ticket,next);return}
    navigate(next,dye,field)
  }
  function back(){
    if(ticket){overview();return}
    if(history.state?.psFrom&&history.length>1){history.back();return}
    const path=parentPage(locationPath())
    url(path,true)
    update({path})
  }
  function launch(recall:Target){
    run(null)
    url('slide/practice')
    update({path:'slide/practice',recall})
  }
  const slideRoute=useMemo(()=>({view:route.path.slice(6)||'mucosa',recall:route.recall}),[route])
  const labRoute=useMemo(()=>({code:route.path,dye:route.dye,field:route.field,restore:route.restore}),[route])
  const anatomy=(id:string)=>go('anatomy/'+id)
  const key=start?.startsWith('digital/')?start.replace('digital/theory/','digital/'):path
  const Article=root==='atlas'?article(path):undefined
  const page=start!==undefined?
    <Start key={key} section={start} launch={launch} go={go}/>:
    root==='cut'?<CutDesk key={path} path={path.slice(4)} go={go}/>:
    root==='slide'?<Studio key={path==='slide/practice'?'archive':'slides'} route={slideRoute} dark={dark} toggle={toggle} go={go}
      covered={false} book={id=>go(id?'atlas/'+id:'atlas')}/>:
    Article?<Article key={path} path={path} close={back} go={go}/>:
    root==='blood'?<Blood key={path} route={path} close={back} go={go}/>:
    root==='marrow'?<Marrow key={path} route={path} close={back} go={go}/>:
    root==='panel'?<Panel key={path} route={path} close={back} go={go}/>:
    anatomyShelf(path)?<AtlasShelf key={path} path={path.slice(8)||'list'} close={back} link={anatomy} go={go}/>:
    root==='anatomy'?<HumanAtlas path={path.slice(8)||'list'} close={back} link={anatomy} go={go}
      openSlide={(key,view)=>go('slide/'+(view??key))}/>:
    lab?<Laboratory route={labRoute} covered={false} showAtlas={go} onSection={setLabSection}/>:<Missing/>
  return <TourContext.Provider value={{ticket,visit,leave,overview}}>
    <div className={'app ps-shell ps-site'+(dark?' dark':'')} data-page={start!==undefined?'directory':lab?'lab':root}>
      <SiteNav path={path} section={lab?labSection:undefined} dark={dark} toggle={toggle} go={navigate} back={back} work={start===undefined}/>
      <div id="ps-page" tabIndex={-1} className={'app ps-area'+(dark?' dark':'')+(lab?'':' ps-shell')} key={reset}>
        {ticket&&<StepSlot/>}
        <Suspense fallback={<div className="work-loading">자료를 여는 중…</div>}>{page}</Suspense>
      </div>
    </div>
  </TourContext.Provider>
}

const entry=locationPath()
if(collection(entry)!==undefined)Start.prepare()
else if(anatomyShelf(entry))AtlasShelf.prepare()
else if(entry.startsWith('anatomy/')){
  HumanAtlas.prepare()
  if(entry.startsWith('anatomy/plexus/'))void import('./plexus/PlexusDesk').catch(()=>{})
  if(entry.startsWith('anatomy/crypt/'))void import('./crypt/CryptDesk').catch(()=>{})
}else if(entry.startsWith('atlas/')){
  article(entry)?.prepare()
  if(entry.startsWith('atlas/mol/'))void import('./Protein').catch(()=>{})
}else if(entry.startsWith('blood'))Blood.prepare()
else if(entry.startsWith('marrow'))Marrow.prepare()
else if(entry.startsWith('panel'))Panel.prepare()
else if(entry.startsWith('cut/'))CutDesk.prepare()
else if(entry.startsWith('slide/'))Studio.prepare()
else if(labAddress(entry))Laboratory.prepare()
createRoot(document.getElementById('root')!).render(<App/>)
