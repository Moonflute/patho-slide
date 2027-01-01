import {useEffect,useRef,useState} from 'react'
import {ArrowUpRight,Box,ChevronLeft,ChevronRight,Columns2,Focus,Layers,Microscope,Minus,Pause,Play,Plus,RotateCcw,Scan} from 'lucide-react'
import {clamp} from '../anatomy'
import {View,home,type Camera} from './View'
import {Reconstruction} from './Reconstruction'
import {usePhotos} from './usePhotos'
import {apply,center,glandCenter,isColon,photo,rect,sequence,type Key} from './series'
import {sets} from './series'
import {labels,surface} from './traces'
import './serial.css'

// React may prepare the strip before its suspended parent is committed.
// Attach src once the element is mounted so an early failure reaches onError
// and cannot start a second request on commit before the retry timer.
function loadThumbnail(img:HTMLImageElement|null){
  if(img&&!img.hasAttribute('src'))img.src=img.dataset.src!
}

type Props={id:Key;start?:string;go:(code:string)=>void;link:(path:string)=>void}
type Mode='split'|'photo'|'scene'
export default function SerialDesk({id,start,go,link}:Props){
  const meta=sets.find(s=>s.id===id)!
  const list=sequence(id)
  const model=id==='colon',colon=isColon(id)
  const initial=list.findIndex(f=>f.n===Number(start))
  const [index,visit]=useState(initial<0?Math.floor(list.length/2):initial)
  const frame=list[index]
  const [playing,play]=useState(false)
  const [showHigh,detail]=useState(model)
  const [linked,align]=useState(true)
  const [guides,outline]=useState(model)
  const [selected,choose]=useState(-1)
  const [camera,change]=useState<Camera>(model?{p:{x:334,y:388},zoom:3.03}:home)
  const [mode,layout]=useState<Mode>('split')
  const [render,onSurface]=useState(model)
  const [box,locate]=useState(true)
  const canDetail=!!frame.box
  const photoBox=box&&canDetail
  const {layers,thumbs,error,retry,ready,attempts,missed,native}=usePhotos(id,frame,showHigh||!!frame.box&&camera.zoom>1.65,playing)
  const strip=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if(!playing)return
    const timer=setInterval(()=>visit(i=>(i+1)%list.length),920)
    return ()=>clearInterval(timer)
  },[playing,list.length])
  useEffect(()=>{
    const buttons=strip.current
    if(!buttons)return
    const choice=buttons.children[index] as HTMLElement
    function reveal(){
      if(!buttons)return
      const x=choice.offsetLeft
      if(x<buttons.scrollLeft||x+choice.offsetWidth>buttons.scrollLeft+buttons.clientWidth)
        buttons.scrollLeft=x+(choice.offsetWidth-buttons.clientWidth)/2
    }
    const observer=new ResizeObserver(reveal)
    observer.observe(buttons);reveal()
    return ()=>observer.disconnect()
  },[index])
  useEffect(()=>{
    function handle(e:KeyboardEvent){
      if(e.ctrlKey||e.altKey||e.metaKey||e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
        e.preventDefault();play(false);visit(i=>clamp(i+(e.key==='ArrowRight'?1:-1),0,list.length-1))
      }
    }
    document.addEventListener('keydown',handle)
    return ()=>document.removeEventListener('keydown',handle)
  },[list.length])
  function move(i:number){
    play(false);visit(i)
  }
  function magnify(factor:number){
    play(false)
    change({p:camera.p,zoom:clamp(camera.zoom*factor,.55,20)})
  }
  function select(i:number){
    play(false)
    if(i===selected){choose(-1);return}
    choose(i);outline(true)
    change(c=>({p:glandCenter(frame,i),zoom:Math.max(3.4,c.zoom)}))
  }
  function seeDetail(){
    if(!frame.box)return
    play(false);detail(true)
    change({p:apply(frame.m,rect(frame.box)),zoom:3.87})
  }
  function fit(){
    play(false);detail(false);choose(-1)
    change({p:linked?center:apply(frame.m,center),zoom:1})
  }
  return <div className={'ss-desk ss-'+mode}>
    <div className="ss-top ss-row">
      <select aria-label="연속 절편 자료" value={id} onChange={e=>link('series/'+e.target.value)}>
        {sets.map(o=><option value={o.id} key={o.id}>{o.title}　{sequence(o.id).length}장</option>)}
      </select>
      <button aria-pressed={mode==='split'} onClick={()=>layout('split')}><Columns2/>함께</button>
      <button aria-pressed={mode==='photo'} onClick={()=>layout('photo')}><Microscope/>사진</button>
      <button aria-pressed={mode==='scene'} onClick={()=>layout('scene')}><Box/>입체</button>
      <i/>
      <button onClick={()=>move(index-1)} aria-label="이전 절편" disabled={!index}><ChevronLeft/></button>
      <output>#{frame.n} <small>{index+1} / {list.length}</small></output>
      <button onClick={()=>move(index+1)} aria-label="다음 절편" disabled={index===list.length-1}><ChevronRight/></button>
      <button aria-label={playing?'절편 재생 멈춤':'절편 순서대로 재생'} aria-pressed={playing} onClick={()=>play(!playing)}>{playing?<Pause/>:<Play/>}</button>
      <input type="range" min={0} max={list.length-1} value={index} aria-label="연속 절편 번호" onChange={e=>move(+e.target.value)}/>
      <span>{meta.english}</span>
    </div>
    <div className="ss-body">
      {mode!=='scene'&&<div className="ss-left">
        <div className="ss-row">
          <button aria-pressed={linked} title="절편 사이의 회전과 위치 차이를 보정합니다" onClick={()=>align(!linked)}>정렬</button>
          <button aria-pressed={!linked} onClick={()=>{align(false);detail(false);change({p:apply(frame.m,center),zoom:1})}}>원본 방향</button>
          <i/>
          <button onClick={fit} aria-label="연속 절편 맞춤"><Scan/>10×</button>
          <button disabled={!canDetail} aria-pressed={canDetail&&native} onClick={seeDetail}>40× 촬영</button>
          <button disabled={!canDetail} title="고배율 촬영 범위" aria-label="고배율 촬영 범위" aria-pressed={photoBox} onClick={()=>locate(!box)}><Focus/></button>
          <i/>
          <button title="축소" aria-label="사진 축소" onClick={()=>magnify(.8)}><Minus/></button>
          <button title="화면 확대율 초기화" aria-label="사진 확대 초기화" onClick={fit}>{Math.round(camera.zoom*100)}%</button>
          <button title="확대" aria-label="사진 확대" onClick={()=>magnify(1.25)}><Plus/></button>
        </div>
        <div className="ss-photo">
          <View frame={frame} image={layers} aligned={linked} guides={guides} selected={selected} photoBox={photoBox}
            camera={camera} change={change} onSelect={model?select:undefined}/>
          <span className="ss-caption">#{frame.n}　{layers.low&&native?'10× + 40× 촬영':layers.high?'40× 미리보기':layers.low?'10× 촬영':'미리보기'}　{linked?'위치 정렬':'원본 방향'}</span>
        </div>
        <div className="ss-row ss-options">
          {model?<><button aria-pressed={guides} onClick={()=>outline(!guides)}><Layers/>수동 윤곽</button>
            {labels.map((label,i)=><button key={label} aria-label={'샘 '+label} aria-pressed={i===selected} onClick={()=>select(i)}>
              <b style={{background:surface[i]}}/>{label}</button>)}
            <button title="샘 선택 초기화" aria-label="샘 선택 초기화" onClick={()=>{choose(-1);change({p:{x:334,y:388},zoom:3.03})}}><RotateCcw/></button></>:null}
          <small>{!frame.box?'이 장은 10× 사진만 제공':photoBox?'테두리 안은 40× 촬영 범위':'촬영 범위 숨김'}</small>
        </div>
      </div>}
      {mode!=='photo'&&<Reconstruction id={id} images={thumbs} index={index} image={layers} selected={selected}
        pick={move} onSelect={select} guides={guides} surface={render} onSurface={onSurface}/>}
      {error&&<button className="ss-error" onClick={retry}>{error} 다시 시도</button>}
    </div>
    <div className="ss-film" ref={strip} aria-label="절편 순서">
      {list.map((f,i)=><button key={f.n} aria-label={'원본 번호 '+f.n} aria-current={i===index} onClick={()=>move(i)}>
        <img key={attempts[i]??0} ref={loadThumbnail} data-src={photo(id,f,'preview')} onLoad={e=>ready(i,e.currentTarget)} onError={e=>missed(i,e.currentTarget)}
          fetchPriority="low" decoding="async" alt=""/>
        <span>#{f.n} {f.box&&<b>40×</b>}</span></button>)}
    </div>
    <div className="ss-notes">
      <div><b>관찰 포인트</b><p>{meta.note}</p></div>
      <div><b>{model?'수동 윤곽 4개 · 8장':'절편 번호 순서'}</b><p>{model?'절단면은 촬영 사진, 옆면은 윤곽을 보간한 모형입니다.':'위치 보정은 회전과 이동만 적용합니다. 절편마다 포함된 구조가 달라질 수 있습니다.'}</p></div>
      <div><button onClick={()=>go('slide/'+(colon?'mucosa':'pancreas'))}>다른 H&E 표본<ArrowUpRight/></button>
        <button onClick={()=>go(meta.study)}>모의 절단<ArrowUpRight/></button></div>
    </div>
  </div>
}
