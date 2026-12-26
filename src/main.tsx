import {createRoot} from 'react-dom/client'
import {Suspense,useEffect,useRef,useState} from 'react'
import {readLocal,writeLocal} from './plane'
import type {ScanKey} from './wsi'
import type {Target} from './recall/records'
import type {LabRoute} from './Laboratory'
import type {Stain} from './anatomy'
import './style.css'
import './chrome.css'
import {loadView} from './loadView'
import {TourContext,StepSlot} from './tour/context'
import {readTicket,tourPath,type Ticket} from './tour/progress'

// A deep link should fetch only the material it shows. Keep an existing
// workstation mounted under an atlas so it retains its camera and annotations.
const Start=loadView(()=>import('./start/Start'))
const CutDesk=loadView(()=>import('./cut/Desk'))
const Studio=loadView(()=>import('./studio/Studio'))
const Marrow=loadView(()=>import('./marrow/Marrow'))
const Blood=loadView(()=>import('./blood/Blood'))
const Panel=loadView(()=>import('./clinical/Panel'))
const HumanAtlas=loadView(()=>import('./human/HumanAtlas'))
const Resident=loadView(()=>import('./Resident'))
const Laboratory=loadView(()=>import('./Laboratory'),<div className="work-loading">실습 자료 읽는 중…</div>)
const Catalogue=loadView(async()=>({default:(await import('./Library')).Catalogue}))

type Desk={view:string;recall?:Target}
type Page=Desk|LabRoute|{start:string}|{cut:string}
const overlayPath=()=>location.hash.startsWith('#anatomy/')?location.hash.slice(9):
  /^#(?:panel|marrow|blood|atlas)(?:$|\/)/.test(location.hash)?location.hash.slice(1):''
function currentPage(restore=false):Page|null {
  if(overlayPath())return null
  const id=location.hash.slice(1)
  if(!id||id==='start'||id.startsWith('start/'))return {start:id.slice(6)}
  if(id.startsWith('cut/'))return {cut:id.slice(4)}
  if(id.startsWith('slide/'))return {view:id.slice(6)||'mucosa'}
  return {code:id,restore}
}
function url(hash:string,replace=false){
  if(location.hash===hash)return
  history[replace?'replaceState':'pushState'](null,'',location.pathname+location.search+hash)
}
const currentTicket=()=>readTicket(history.state?.psTour,location.hash)
function App(){
  const [ticket,run]=useState(currentTicket)
  const [reset,restart]=useState(0)
  const [page,update]=useState(()=>currentPage(true))
  const [overlay,display]=useState(overlayPath)
  const back=useRef(overlay?'#start':location.hash)
  const [dark,setDark]=useState(()=>readLocal<boolean>('ps:workstation:dark',false)===true)
  const toggle=()=>setDark(!dark)
  useEffect(()=>{writeLocal('ps:workstation:dark',dark)},[dark])
  useEffect(()=>{
    function route(event:HashChangeEvent){
      const entry=overlayPath()
      const target=currentTicket()
      run(target)
      display(entry)
      if(target){update(currentPage());return}
      if(entry){
        const prev=new URL(event.oldURL).hash
        if(!/^#(?:atlas|panel|marrow|blood|anatomy)(?:\/|$)/.test(prev))back.current=prev
      }else update(currentPage())
    }
    window.addEventListener('hashchange',route)
    return ()=>window.removeEventListener('hashchange',route)
  },[])
  function visit(next:Ticket,path:string,again=false){
    // Change the selected workspace and its short, non-personal history
    // marker together. Do not leave the previous volume running behind it.
    url('#'+path,again)
    history.replaceState({psTour:next},'')
    run(next)
    if(again)restart(n=>n+1)
    back.current=next.origin==='review'?'#start/review':'#'+tourPath(next.id)
    display(overlayPath())
    update(currentPage())
    if(window.scrollY)window.scrollTo(0,0)
  }
  function leave(){
    run(null)
    if(history.state?.psTour)history.replaceState(null,'')
  }
  function overview(){
    if(!ticket)return
    run(null)
    url(ticket.origin==='review'?'#start/review':'#'+tourPath(ticket.id),true)
    display('')
    update(currentPage())
  }
  function open(id:string){
    if(ticket&&id!=='lessons'){
      const path=/^(?:panel|marrow|blood|atlas)(?:\/|$)/.test(id)?id:'anatomy/'+id
      visit(ticket,path)
      return
    }
    if(!overlay)back.current=location.hash
    if(id!=='lessons')url((/^(?:panel|marrow|blood|atlas)(?:\/|$)/.test(id)?'#':'#anatomy/')+id,!!overlay)
    display(id)
  }
  function close(){
    if(ticket&&overlay!=='lessons'){overview();return}
    display('')
    if(overlayPath())url(back.current,true)
    if(!page)update(currentPage()??{start:''})
  }
  // Pass a specific repeat in memory. The public practice URL contains
  // neither the answer nor a slide identifier, even when copied or shared.
  function launch(recall:Target){
    run(null)
    display('')
    url('#slide/practice')
    update({view:'practice',recall})
  }
  function showSlide(key:ScanKey,view:string=key){
    if(ticket){visit(ticket,'slide/'+view);return}
    display('')
    url('#slide/'+view,!!overlay)
    update({view})
  }
  function go(code:string,dye?:Stain,field?:LabRoute['field']){
    if(code==='start'||code.startsWith('start/')){
      run(null)
      display('')
      url('#'+code,!!overlay||!!(page&&'view' in page&&page.recall&&code==='start/review'))
      update({start:code.slice(6)})
      return
    }
    if(code.startsWith('cut/')){
      run(null)
      display('')
      url('#'+code,!!overlay)
      update({cut:code.slice(4)})
      return
    }
    if(code.startsWith('anatomy/')){open(code.slice(8));return}
    if(/^(?:panel|marrow|blood|atlas)(?:\/|$)/.test(code)){open(code);return}
    if(code.startsWith('slide/')){showSlide('mucosa',code.slice(6));return}
    display('')
    url('#'+code,!!overlay)
    if(ticket)history.replaceState({psTour:ticket},'')
    update({code,dye,field})
    if(window.scrollY)window.scrollTo(0,0)
  }
  return <TourContext.Provider value={{ticket,visit,leave,overview}}>
    <div key={reset} className={'app'+(dark?' dark':'')+(!page||'view' in page||'cut' in page||'start' in page?' ps-shell':'')}>
    {ticket&&!overlay&&<StepSlot/>}
    {page&&('start' in page?
      <Start key={page.start} section={page.start} launch={launch} dark={dark} toggle={toggle} go={go} covered={!!overlay} library={()=>open('lessons')}/>:
      'cut' in page?
      <CutDesk key={page.cut} path={page.cut} dark={dark} toggle={toggle} go={go}/>:
      'view' in page?
      <Studio route={page} dark={dark} toggle={toggle} go={go} covered={!!overlay} book={path=>open('atlas/'+path)} library={()=>open('lessons')}/>:
      <Suspense fallback={<div className="work-loading">실습 자료 읽는 중…</div>}>
        <Laboratory route={page} dark={dark} toggle={toggle} covered={!!overlay} openBook={open} showAtlas={go}/>
      </Suspense>)}
    {overlay&&<Suspense fallback={<div className="toast" role="status">학습 자료 읽는 중…</div>}>
      {overlay==='lessons'?<Catalogue go={go} close={close}/>:
        overlay.startsWith('atlas')?<Resident key={overlay} path={overlay} close={close} go={go}/>:
        overlay.startsWith('marrow')?<Marrow key={overlay} route={overlay} close={close} go={go}/>:
        overlay.startsWith('blood')?<Blood key={overlay} route={overlay} close={close} go={go}/>:
        overlay.startsWith('panel')?<Panel key={overlay} route={overlay} close={close} go={go}/>:
        <HumanAtlas path={overlay} close={close} link={open} go={go} openSlide={showSlide}/>}
    </Suspense>}
  </div>
  </TourContext.Provider>
}

const entry=overlayPath()
if(entry){
  const view=entry.startsWith('blood')?Blood:entry.startsWith('marrow')?Marrow:
    entry.startsWith('panel')?Panel:entry.startsWith('atlas')?Resident:HumanAtlas
  view.prepare()
  // On direct entry, fetch the selected workspace with its index. No
  // case or protein code is preloaded by the primary slide viewer.
  if(entry.startsWith('plexus/'))void import('./plexus/PlexusDesk').catch(()=>{})
  if(entry.startsWith('crypt/'))void import('./crypt/CryptDesk').catch(()=>{})
  if(entry.startsWith('atlas/cases'))void import('./cases/CaseViewer').catch(()=>{})
  if(entry.startsWith('atlas/mol/'))void import('./Protein').catch(()=>{})
}else if(!location.hash||/^#start(?:$|\/)/.test(location.hash))Start.prepare()
else if(location.hash.startsWith('#cut/'))CutDesk.prepare()
else if(location.hash.startsWith('#slide/'))Studio.prepare()
else Laboratory.prepare()
createRoot(document.getElementById('root')!).render(<App/>)
