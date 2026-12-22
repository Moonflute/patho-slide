import {lazy,Suspense,useMemo,useState} from 'react'
import {ArrowLeftRight,ChevronLeft,ChevronRight,Lightbulb,Scan} from 'lucide-react'
import {topics} from './Library'
import {PhotoField} from './PhotoField'
import {plate} from './plates'
import {choices,studies,type Study,type StudyID} from './foundations'

import {hasVolume} from './practical'
import {stains} from './gallery'
const VolumeLab=lazy(()=>import('./VolumeLab'))
const ids=Object.keys(studies) as StudyID[]
const list=ids.map(id=>topics.find(t=>t.id===id)!)
function Diagram({id,index,choose,zoom,setZoom,label,blend,other}:{
  blend?:number;other?:number
  id:StudyID;index:number;choose:(i:number)=>void;zoom:number;setZoom:(n:number)=>void;label:string
}){
  const source=useMemo(()=>{
    const el=document.createElement('canvas')
    el.width=1200;el.height=900
    const c=el.getContext('2d')!
    c.scale(2,2)
    plate(c,id,index,31)
    if(other!==undefined&&blend!==undefined){
      c.save();c.beginPath();c.rect(600*blend,0,600,450);c.clip()
      plate(c,id,other,31)
      c.restore()
      c.fillStyle='#047b78';c.fillRect(600*blend-1,0,2,450)
    }
    return el
  },[id,index,blend,other])
  const items=choices(id)
  return <section className="work-pane">
    <header><b>{label}</b><select aria-label={label+' 도식 선택'} value={index} onChange={e=>choose(+e.target.value)}>
      {items.map((s,i)=><option value={i} key={s}>{s}</option>)}</select><small>교육용 도식</small></header>
    <PhotoField key={id+index+'-'+other} source={source} zoom={zoom} setZoom={setZoom} caption={id+' · '+items[index]+(other===undefined?'':' / '+items[other])}/>
    <div className="plate-choices">{items.map((name,i)=><button key={i} aria-pressed={i===index} onClick={()=>choose(i)}>{name}</button>)}</div>
  </section>
}
export default function StudyLab({value,set,go}:{value:Study;set:(next:Study)=>void;go:(id:string)=>void}){
  const {id,pair,left,right,zoom}=value
  const at=ids.indexOf(id),topic=list[at]
  const change=(patch:Partial<Study>)=>set({...value,...patch})
  const props={id,zoom,setZoom:(zoom:number)=>change({zoom})}
  const {mode}=value
  const [blend,wipe]=useState(.5)
  const stainId=value.stainIndex??Math.max(0,stains.findIndex(entry=>entry[4]===id))
  const [key,name,by,description]=stains[stainId]
  const link=key==='9'?'./wsi/lesions.html#case9':'./wsi/extra.html#'+key
  const volume=mode==='volume'&&hasVolume(id),overlay=mode==='overlay',photo=mode==='photo'
  return <main className="work-lab study-lab">
    <aside className="lab-side">
      <div className="lab-step">
        <button aria-label="이전 실습" disabled={!at} onClick={()=>go(ids[at-1])}><ChevronLeft/></button>
        <select aria-label="기초 실습 선택" value={id} onChange={e=>go(e.target.value)}>
          {list.map(t=><option key={t.id} value={t.id}>{t.id} · {t.name}</option>)}</select>
        <button aria-label="다음 실습" disabled={at===list.length-1} onClick={()=>go(ids[at+1])}><ChevronRight/></button>
      </div>
      <small>{topic.group}</small><h2>{topic.name}</h2>
      <h3>학습 과제</h3><p>{topic.task}</p>
      <h3>관찰할 구조</h3><p>{topic.structures}</p>
      <div className="lab-note"><h3><Lightbulb/>관찰 포인트</h3><p>{studies[id][1]}</p></div>
    </aside>
    <section className="lab-work">
      <div className="lab-controls">
        <button aria-pressed={!mode&&!pair} onClick={()=>change({pair:false,mode:undefined})}>단일</button>
        <button aria-pressed={!mode&&pair} onClick={()=>change({pair:true,mode:undefined})}>나란히</button>
        <button aria-pressed={overlay} onClick={()=>change({pair:true,mode:'overlay'})}>밀어서 비교</button>
        {hasVolume(id)&&<button aria-pressed={volume} onClick={()=>change({mode:'volume',zoom:1})}>입체 관찰</button>}
        {id.startsWith('H-')&&<button aria-pressed={photo} onClick={()=>change({mode:'photo',zoom:1,left:stains[stainId][4]===id?stains[stainId][5]:left})}>실제 사진</button>}
        <button aria-label="도식 맞바꾸기" disabled={!pair||volume||photo} onClick={()=>change({left:right,right:left})}><ArrowLeftRight/></button>
        <label>확대 <input type="range" aria-label="도식 확대" min="1" max="5" step=".05" value={zoom} onChange={e=>change({zoom:+e.target.value})}/>{Math.round(zoom*100)}%</label>
        <button aria-label="도식 맞춤" onClick={()=>change({zoom:1})}><Scan/></button>
      </div>
      {volume?<Suspense fallback={<p>입체 모형을 여는 중…</p>}><VolumeLab key={id} {...props} index={left} choose={left=>change({left})}/></Suspense>:
      overlay?<div className="work-grid single wipe">
        <div className="plate-choices">
          <label>경계<input type="range" min={0} max={1} step={.01} aria-label="비교 경계" value={blend} onChange={e=>wipe(+e.target.value)}/></label>
          <b>B</b><select aria-label="B 도식 선택" value={right} onChange={e=>change({right:+e.target.value})}>
            {choices(id).map((s,i)=><option value={i} key={s}>{s}</option>)}</select>
        </div>
        <Diagram {...props} label="A" index={left} other={right} blend={blend} choose={left=>change({left})}/>
      </div>:<div className={'work-grid'+(!pair&&!photo?' single':'')}>
        <Diagram {...props} label="A" index={left} choose={left=>change({left})}/>
        {photo?<section className="work-pane">
          <header><b>실제 사진</b><select aria-label="염색 사진 선택" value={stainId} onChange={e=>{
            const n=+e.target.value
            change({stainIndex:n,left:stains[n][4]===id?stains[n][5]:left})
          }}>{stains.map((item,i)=><option value={i} key={item[0]}>{item[1]}</option>)}</select>
          <a href={link} target="_blank" rel="noreferrer">출처 ↗</a></header>
          <PhotoField key={key} caption={name} source={'./lesions/'+key+'.webp'} zoom={zoom} setZoom={props.setZoom} credit={by+' · '+new URL(link,location.href).href}/>
          <p>{stains[stainId][4]!==id&&<strong>{stains[stainId][4]} 관련 사진 · </strong>}{description} <small>{by}</small></p>
        </section>:pair&&<Diagram {...props} label="B" index={right} choose={right=>change({right})}/>}
      </div>}
    </section>
  </main>
}
