import {createRoot} from 'react-dom/client'
import {Suspense,useEffect,useRef,useState} from 'react'
import {readLocal,writeLocal} from './plane'
import {humanPath} from './human/route'
import {scans,type ScanKey} from './wsi'
import type {LabRoute} from './Laboratory'
import type {Stain} from './anatomy'
import './style.css'
import './chrome.css'
import Studio from './studio/Studio'
import {loadView} from './loadView'

// A deep link should fetch only the material it shows. Keep an existing
// workstation mounted under an atlas so it retains its camera and annotations.
const Marrow=loadView(()=>import('./marrow/Marrow'))
const Blood=loadView(()=>import('./blood/Blood'))
const Panel=loadView(()=>import('./clinical/Panel'))
const HumanAtlas=loadView(()=>import('./human/HumanAtlas'))
const Resident=loadView(()=>import('./Resident'))
const Laboratory=loadView(()=>import('./Laboratory'),<div className="work-loading">실습 자료 읽는 중…</div>)
const Catalogue=loadView(async()=>({default:(await import('./Library')).Catalogue}))

type Desk={view:string}
type Page=Desk|LabRoute
const overlayPath=()=>humanPath()||(/^#atlas(?:$|\/)/.test(location.hash)?location.hash.slice(1):'')
function currentPage(restore=false):Page|null {
  if(overlayPath())return null
  const id=location.hash.slice(1)
  if(!id||id.startsWith('slide/'))return {view:id.slice(6)||'mucosa'}
  return {code:id,restore}
}
function url(hash:string,replace=false){
  if(location.hash===hash)return
  history[replace?'replaceState':'pushState'](null,'',location.pathname+location.search+hash)
}
function App(){
  const [page,update]=useState(()=>currentPage(true))
  const [overlay,display]=useState(overlayPath)
  const back=useRef(overlay?'#slide/mucosa':location.hash)
  const [dark,setDark]=useState(()=>readLocal<boolean>('ps:workstation:dark',false)===true)
  const toggle=()=>setDark(!dark)
  useEffect(()=>{writeLocal('ps:workstation:dark',dark)},[dark])
  useEffect(()=>{
    function route(event:HashChangeEvent){
      const entry=overlayPath()
      display(entry)
      if(entry){
        const prev=new URL(event.oldURL).hash
        if(!/^#(?:atlas|panel|marrow|blood|anatomy)(?:\/|$)/.test(prev))back.current=prev
      }else update(currentPage())
    }
    window.addEventListener('hashchange',route)
    return ()=>window.removeEventListener('hashchange',route)
  },[])
  function open(id:string){
    if(!overlay)back.current=location.hash
    if(id!=='lessons')url((/^(?:panel|marrow|blood|atlas)(?:\/|$)/.test(id)?'#':'#anatomy/')+id,!!overlay)
    display(id)
  }
  function close(){
    display('')
    if(overlayPath())url(back.current,true)
    if(!page)update(currentPage()??{view:'mucosa'})
  }
  function showSlide(key:ScanKey,view:string=key){
    display('')
    url('#slide/'+view,!!overlay)
    update({view})
  }
  function go(code:string,dye?:Stain,field?:LabRoute['field']){
    if(code.startsWith('anatomy/')){open(code.slice(8));return}
    if(/^(?:panel|marrow|blood|atlas)(?:\/|$)/.test(code)){open(code);return}
    if(code.startsWith('wsi/')&&Object.hasOwn(scans,code.slice(4))){
      const key=code.slice(4) as ScanKey,scan=scans[key]
      if(!field){showSlide(key);return}
      const [x,y]=scan.points[field.point]
      const w=document.querySelector('.ps-pane.current .ps-field')?.clientWidth||Math.max(290,innerWidth-(innerWidth>800?285:0))
      showSlide(key,[key,x*scan.mpp,y*scan.mpp,field.um/w,0].join('/'))
      return
    }
    if(code.startsWith('slide/')){showSlide('mucosa',code.slice(6));return}
    display('')
    url('#'+code,!!overlay)
    update({code,dye,field})
    if(window.scrollY)window.scrollTo(0,0)
  }
  return <div className={'app'+(dark?' dark':'')+(!page||'view' in page?' ps-shell':'')}>
    {page&&('view' in page?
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
}

const entry=overlayPath()
if(entry){
  const view=entry.startsWith('blood')?Blood:entry.startsWith('marrow')?Marrow:
    entry.startsWith('panel')?Panel:entry.startsWith('atlas')?Resident:HumanAtlas
  view.prepare()
}else if(location.hash&&!location.hash.startsWith('#slide/'))Laboratory.prepare()
createRoot(document.getElementById('root')!).render(<App/>)
