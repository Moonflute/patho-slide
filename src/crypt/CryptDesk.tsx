import {useEffect,useLayoutEffect,useReducer,useRef,useState} from 'react'
import {ArrowRight,Check,ChevronLeft,ChevronRight,ClipboardCheck,Columns2,Microscope,Pause,Play,Rotate3D,ScanLine,X} from 'lucide-react'
import {cryptFor,crypts,still,type CryptId} from './directory'
import {fieldNote,lessons,type Field} from './observations'
import {crop,hasPair,pairMode,parse,subfield,turn,viewPath,wrap} from './view'
import {photoImage} from '../imageRequest'
import {Sheets} from './sheets'
import Lens from './Lens'
import './crypt.css'

type Large='rotation'|'photo'|undefined
type Props={id:CryptId;start?:string;link:(slug:string)=>void;go:(code:string)=>void}
function Rotation({id,view,choose,play,playing,large,expand}:{
  id:CryptId;view:number;choose:(n:number)=>void;playing:boolean;play:(v:boolean)=>void;large:boolean;expand:()=>void
}){
  const [,refresh]=useReducer(i=>i+1,0)
  const [sheets]=useState(()=>new Sheets(id,refresh))
  const prior=useRef(view)
  useEffect(()=>()=>sheets.dispose(),[sheets])
  useLayoutEffect(()=>{
    const delta=wrap(view-prior.current+turn/2)-turn/2
    sheets.select(view,playing?1:Math.sign(delta))
    prior.current=view
  },[sheets,view,playing])
  const {image,preview,error,limited}=sheets.read(view)
  const mode=error?'error':!image?'loading':preview?'preview':'fine'
  const box=image&&crop(image.width,image.height,view,preview)
  function move(n:number){play(false);choose(wrap(n))}
  return <section className="cr-turn" aria-label="재구성 영상 회전">
    <div className="cr-tab">
      <strong><Rotate3D/>회전 관찰</strong>
      <span>PAFhy-3D · 공개 영상 {crypts.indexOf(cryptFor(id))+1}</span>
    </div>
    <Lens label="대장샘 3D" image={image} box={box} mode={mode}
      large={large} expand={expand} retry={()=>sheets.retry()}
      message={preview&&image?'미리보기':(limited?'정밀 시점만 표시':'좌우로 드래그')}
      rotate={{frame:view,move,reset:()=>move(0)}}/>
    <div className="cr-controls">
      <button onClick={()=>play(!playing)} aria-label={playing?'회전 멈춤':'자동 회전'} title={playing?'회전 멈춤':'자동 회전'}>
        {playing?<Pause/>:<Play/>}
      </button>
      <button onClick={()=>move(view-1)} aria-label="이전 시점"><ChevronLeft/></button>
      <input type="range" aria-label="회전 시점" min={1} max={turn} step={1} value={view+1} onChange={e=>move(+e.target.value-1)}/>
      <button onClick={()=>move(view+1)} aria-label="다음 시점"><ChevronRight/></button>
      <output>{view+1} / {turn}</output>
    </div>
    <p className="cr-describe">{lessons[id].signal}</p>
  </section>
}

function Photo({id,field,site,setSite,large,expand,paired=false}:{
  id:CryptId;paired?:boolean;field:Field;site:number;setSite:(at:number)=>void;large:boolean;expand:()=>void
}){
  const [version,again]=useState(0)
  const [picture,ready]=useState<HTMLImageElement|null>()
  useEffect(()=>{
    const ctrl=new AbortController()
    const {signal}=ctrl
    void photoImage(still(id,field.key),signal).then(
      image=>{if(!signal.aborted)ready(image)},
      ()=>{if(!signal.aborted)ready(null)}
    )
    return ()=>ctrl.abort()
  },[field,version,id])
  function inspect(x:number,y:number){
    if(site){setSite(0);return}
    if(!picture||!field.inspect)return
    const {width:w,height:h}=picture
    for(let p=1;p<=field.inspect.length;p++){
      const [u,v,a,b]=subfield(id,field.key,p,w,h)
      if(x*w>=u&&x*w<u+a&&y*h>=v&&y*h<v+b){setSite(p);return}
    }
  }
  const box=picture?subfield(id,field.key,site,picture.width,picture.height):undefined
  return <>
    <Lens label={paired?field.name+' 사진':'대조 사진'} image={picture??undefined} box={box} key={site}
      mode={picture===undefined?'loading':picture?'fine':'error'}
      large={large} expand={expand} retry={()=>{ready(undefined);again(n=>n+1)}}
      message={'그림 '+field.figure+((field.key==='he'||field.key==='pas')?' · 인접 절편':field.inspect?(site?' · 누르면 전체 보기':' · 부분 선택'):'')}
      inspect={field.inspect?inspect:undefined}/>
    <div className="cr-controls">
      {field.inspect?<div className="cr-segment" role="group" aria-label={paired?field.name+' 부분 선택':'사진 부분 선택'}>
        {['전체',...field.inspect].map((name,i)=>
          <button key={name} aria-pressed={i===site} onClick={()=>setSite(i)}>{name}</button>)}
      </div>:<span>{field.name}</span>}
    </div>
    <div className="cr-describe"><strong>{field.relation}</strong><p>{fieldNote(id,field,site)}</p></div>
  </>
}

function Quiz({id,close}:{id:CryptId;close:()=>void}){
  const [choice,answer]=useState<number>()
  const {options,question,correct,feedback}=lessons[id]
  const ref=useRef<HTMLButtonElement>(null)
  useLayoutEffect(()=>{
    const el=ref.current
    if(!el)return
    el.focus({preventScroll:true})
    el.closest('.cr-quiz')?.scrollIntoView({block:'nearest'})
  },[])
  useLayoutEffect(()=>{
    if(choice!==undefined)ref.current?.closest('.cr-quiz')?.querySelector('p')?.scrollIntoView({block:'nearest'})
  },[choice])
  return <section className="cr-quiz" aria-label="관찰 확인 문항">
    <div><strong>{question}</strong><button ref={ref} onClick={close} aria-label="관찰 문제 닫기"><X/></button></div>
    <div className="cr-answer">
      {options.map((option,i)=><button key={option} aria-pressed={choice===i} onClick={()=>answer(i)}>
        {i+1}. {option}
      </button>)}
    </div>
    {choice!==undefined&&<p role="status"><b>{choice===correct?'맞습니다. ':'다시 살펴보세요. '}</b>{feedback}</p>}
  </section>
}

export default function CryptDesk({id,start,link,go}:Props){
  const {fields,probe,title}=lessons[id]
  const first=parse(id,start)
  const [paired,pair]=useState(pairMode(id,start))
  const [pairedSite,focus]=useState(first.site)
  const [field,show]=useState(first.field)
  const [site,setSite]=useState(first.site)
  const [view,choose]=useState(first.view)
  const [playing,play]=useState(false)
  const [large,enlarge]=useState<Large>()
  const [quiz,question]=useState(false)
  const root=useRef<HTMLDivElement>(null)
  const check=useRef<HTMLButtonElement>(null)
  const simple=cryptFor(id)
  function pick(f:Field){
    if(f===field)return
    if(!([field.key,f.key].every(k=>k==='he'||k==='pas')))setSite(0)
    show(f)
  }
  function size(name:Large){
    if(name==='photo')play(false)
    enlarge(x=>x===name?undefined:name)
  }
  function compare(){
    play(false)
    enlarge(undefined)
    if(!paired)focus((field.key==='he'||field.key==='pas')?site:0)
    else if(field.key==='he'||field.key==='pas')setSite(pairedSite)
    pair(!paired)
    root.current?.querySelector('.cr-main')?.scrollTo(0,0)
  }
  function toggle(){
    play(false)
    question(v=>!v)
    if(quiz)check.current?.focus()
  }
  useEffect(()=>{
    if(playing)return
    const path='#anatomy/'+viewPath(id,field,view,paired?pairedSite:site,paired)
    const initial='#anatomy/crypt/'+id
    if(!location.hash.startsWith(initial)||location.hash===path)return
    if(!paired&&location.hash===initial&&view===0&&field===fields[0]&&!site)return
    const timer=setTimeout(()=>{
      if(location.hash.startsWith(initial))history.replaceState(history.state,'',path)
    },90)
    return ()=>clearTimeout(timer)
  },[view,site,playing,id,field,fields,paired,pairedSite])
  useEffect(()=>{
    if(!playing)return
    // Never advance through unpainted views while the page is hidden.
    let handle=0,last=0
    function advance(t:number){
      if(t-last>=55){last=t;choose(i=>wrap(i+1))}
      handle=requestAnimationFrame(advance)
    }
    function stop(){if(document.hidden)play(false)}
    handle=requestAnimationFrame(advance)
    document.addEventListener('visibilitychange',stop)
    return ()=>{cancelAnimationFrame(handle);document.removeEventListener('visibilitychange',stop)}
  },[playing])
  useEffect(()=>{
    const el=root.current?.closest('dialog')
    if(!el||(!quiz&&!large))return
    function restore(e:Event){
      if(e instanceof KeyboardEvent&&(e.key!=='Escape'||e.isComposing))return
      if(!e.cancelable)return
      e.preventDefault()
      e.stopPropagation()
      if(quiz){question(false);check.current?.focus()}
      else enlarge(undefined)
    }
    // Native cancel may become non-cancelable after repeated dismissals.
    // Handle the key while the quiz or a single pane is still visible.
    el.addEventListener('keydown',restore,true)
    el.addEventListener('cancel',restore,true)
    return ()=>{
      el.removeEventListener('keydown',restore,true)
      el.removeEventListener('cancel',restore,true)
    }
  },[quiz,large])

  return <div className="cr-desk" data-large={large} data-paired={paired} data-type={id} ref={root}>
    <div role="navigation" className="cr-list" aria-label="대장샘 소견 선택">
      <h3>대장 점막 <span>4</span></h3>
      {crypts.map((c,i)=><button key={c.id} type="button" aria-pressed={id===c.id}
        onClick={()=>{if(id!==c.id)link('crypt/'+c.id)}}>
        <img src={still(c.id,'thumb')} alt="" width="52" height="56"/>
        <span><small>{i+1}　{lessons[c.id].label}</small><strong>{['곧은 샘','샘염','샘농양','샘 비틀림'][i]}</strong>
        <span>{c.en}</span></span>
      </button>)}
      <div className="cr-related">
        <h3>대장 관련 실습</h3>
        <button onClick={()=>go('slide/mucosa')}><Microscope/>정상 전장 표본<ArrowRight/></button>
        <button onClick={()=>link('series/colon')}><ScanLine/>연속 절편<ArrowRight/></button>
        <button onClick={()=>go('GI-01')}><Rotate3D/>모의 절단<ArrowRight/></button>
      </div>
    </div>
    <div className="cr-main">
      <div className="cr-intro">
        <div><h3>{title} <span>{simple.en}</span></h3><p>{paired?'인접 조직의 H&E와 PAS입니다. 두 사진의 확대 부위를 바꿔 가며 점액 분포를 비교하세요.':probe}</p></div>
        <div className="cr-options">
          {hasPair(id)&&<button aria-pressed={paired} onClick={compare} title={paired?'회전 영상으로 돌아가기':'인접 조직의 H&E와 PAS를 나란히 보기'}>
            {paired?<><Rotate3D/>3D로 복귀</>:<><Columns2/>염색 비교</>}
          </button>}
          <button ref={check} aria-pressed={quiz} onClick={toggle}><ClipboardCheck/>관찰 확인</button>
        </div>
      </div>
      <div className="cr-compare">
        {paired?fields.filter(f=>f.key==='he'||f.key==='pas').map((f,index)=>{
          const side=index?'photo':'rotation'
          return <section key={f.key} className={index?'cr-plate':'cr-turn cr-left'} aria-label={f.name+' 염색'}>
            <div className="cr-tab"><strong><Microscope/>{f.name}</strong><span>인접 절편 · {index?'점액 분포':'염증과 샘 구조'}</span></div>
            <Photo paired id={id} field={f} site={pairedSite} setSite={focus} large={large===side} expand={()=>size(side)}/>
          </section>
        }):<>
        <Rotation {...{id,view,choose,playing,play}} large={large==='rotation'} expand={()=>size('rotation')}/>
        <section className="cr-plate" aria-label="대조 사진 선택">
          <div className="cr-tab" role="group" aria-label="원문 그림">
            {fields.map(f=><button key={f.key} onClick={()=>pick(f)} aria-pressed={field===f}>{f.name}</button>)}
          </div>
          <Photo key={field.key} {...{id,field,site,setSite}} large={large==='photo'} expand={()=>size('photo')}/>
        </section>
        </>}
      </div>
      {quiz&&<Quiz id={id} close={toggle}/>}
      <div className="cr-more">
        <button onClick={()=>go('slide/mucosa')}>정상 전장 표본<ArrowRight/></button>
        <button onClick={()=>link('series/colon')}>연속 절편<ArrowRight/></button>
        <button onClick={()=>go('GI-01')}>모의 절단<ArrowRight/></button>
      </div>
    </div>
  </div>
}
