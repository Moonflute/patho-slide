import {lazy,Suspense,useEffect,useMemo,useState} from 'react'
import {ArrowLeftRight,ChevronLeft,ChevronRight,Lightbulb,Scan} from 'lucide-react'
import {topics} from './Library'
import {PhotoField} from './PhotoField'
import {choices,studies,type Study,type StudyID} from './foundations'

import {hasVolume} from './practical'
import {stains} from './gallery'
const Sculpt=lazy(()=>import('./Sculpt'))
const VolumeLab=lazy(()=>import('./VolumeLab'))
const ids=Object.keys(studies) as StudyID[]
const list=ids.map(id=>topics.find(t=>t.id===id)!)
const blood:Record<string,readonly [string,string]>={
  'L-06-0':['neutrophil','호중구의 분엽은 가는 핵사로 이어집니다. 주위 적혈구와 크기를 비교하세요.'],
  'L-06-1':['eosinophil','두 핵엽 사이와 세포 가장자리에 보이는 주황빛 과립을 찾으세요.'],
  'L-06-2':['basophil','짙은 자주색 과립이 핵의 윤곽을 일부 가립니다.'],
  'L-07-0':['lymph','둥근 핵이 차지하는 면적과 세포 가장자리의 좁은 푸른 띠를 관찰하세요.'],
  'L-08-0':['monocyte','접힌 핵의 오목한 윤곽과 넓은 회청색 세포질을 관찰하세요.'],
}
const field=(id:string,i:number)=>'./specimens/field-'+id+'-'+i+'.webp'
function Diagram({id,index,choose,zoom,setZoom,label,blend,other}:{
  blend?:number;other?:number
  id:StudyID;index:number;choose:(i:number)=>void;zoom:number;setZoom:(n:number)=>void;label:string
}){
  const [model,simulate]=useState(false)
  const reference=blood[id+'-'+index]
  const image=reference&&!model&&other===undefined?reference[0]:null
  const [pair,load]=useState<HTMLImageElement[]>([])
  useEffect(()=>{
    if(other===undefined)return
    let disposed=false
    const slides=[index,other].map(k=>{const img=new Image();img.src=field(id,k);return img})
    Promise.all(slides.map(img=>img.decode())).then(()=>{if(!disposed)load(slides)},()=>{if(!disposed)load([])})
    return ()=>{disposed=true}
  },[id,index,other])
  const source=useMemo(()=>{
    if(image)return './lesions/'+image+'.webp'
    if(other===undefined||blend===undefined||!pair.length)return field(id,index)
    const el=document.createElement('canvas')
    const w=el.width=pair[0].width,h=el.height=pair[0].height
    const c=el.getContext('2d')!
    c.drawImage(pair[0],0,0)
    c.beginPath();c.rect(w*blend,0,w,h);c.clip()
    c.drawImage(pair[1],0,0)
    c.fillStyle='#047b78';c.fillRect(w*blend,0,3,h)
    return el
  },[image,id,index,blend,other,pair])
  const items=choices(id)
  const credit=image?'Makysm · CC0 · '+new URL('./wsi/library.html#blood',location.href).href:undefined
  return <section className="work-pane">
    <header><b>{label}</b><select aria-label={label+' 도식 선택'} value={index} onChange={e=>choose(+e.target.value)}>
      {items.map((s,i)=><option value={i} key={s}>{s}</option>)}</select>
      {reference&&other===undefined&&<button className="field-toggle" onClick={()=>simulate(!model)}>{image?'모의 도말':'실제 사진'}</button>}
      {image?<a href="./wsi/library.html#blood" target="_blank" rel="noreferrer">실제 도말 ↗</a>:<small>교육용 모형</small>}</header>
    <PhotoField key={id+index+'-'+other+'-'+image} source={source} zoom={zoom} setZoom={setZoom}
      credit={credit} target={image?[.5,.5]:undefined} caption={id+' · '+items[index]+(image?' · 실제 도말':' · 모형')+(other===undefined?'':' / '+items[other])}/>
    <div>
      {reference&&other===undefined&&<p className="smear-hint">{reference[1]}</p>}
      <div className="plate-choices">{items.map((name,i)=><button key={i} aria-pressed={i===index} onClick={()=>choose(i)}>{name}</button>)}</div>
    </div>
  </section>
}
export default function StudyLab({value,set,go,back}:{back?:()=>void;value:Study;set:(next:Study)=>void;go:(id:string)=>void}){
  const {id,pair,left,right,zoom}=value
  const at=ids.indexOf(id),topic=list[at]
  const change=(patch:Partial<Study>)=>set({...value,...patch})
  const props={id,zoom,setZoom:(zoom:number)=>change({zoom})}
  const {mode}=value
  const [linked,setLinked]=useState(false)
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
      {id.startsWith('C-')&&<button className="zoom-path" onClick={back??(()=>go('L-01'))}>{back?'선택한 세포로 돌아가기':'세포 모형으로 이동'}</button>}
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
        {volume&&id==='L-06'&&<div className="anatomy-switch">
          <button aria-pressed={!linked} onClick={()=>setLinked(false)}>정밀 해부</button>
          <button aria-pressed={linked} onClick={()=>setLinked(true)}>절편 연동</button>
        </div>}
        {(!volume||id!=='L-06'||linked)&&<><label>확대 <input type="range" aria-label="도식 확대" min="1" max="5" step=".05" value={zoom} onChange={e=>change({zoom:+e.target.value})}/>{Math.round(zoom*100)}%</label>
        <button aria-label="도식 맞춤" onClick={()=>change({zoom:1})}><Scan/></button></>}
      </div>
      {volume?<Suspense fallback={<p>입체 모형을 여는 중…</p>}>{
        id==='L-06'&&!linked?<Sculpt id={'L-06-'+left} choose={left=>change({left})} linked={()=>setLinked(true)}/>:
        <VolumeLab key={id} {...props} index={left} choose={left=>change({left})}/>}</Suspense>:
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
