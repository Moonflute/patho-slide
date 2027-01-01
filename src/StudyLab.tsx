import {lazy,Suspense,useState} from 'react'
import {ArrowLeftRight,ChevronLeft,ChevronRight,Lightbulb,Scan} from 'lucide-react'
import {cellFocus} from './cellNotes'
import {emFor} from './human/cellLinks'
import topics from '../PLAN.md?topics'
import outline from '../PLAN.md?subjects-outline'
import {hintField,cancelHint} from './fieldAssets'
import {field} from './studyFormats'
import {PhotoField} from './PhotoField'
import {choices,isStudy,studies,type Study,type StudyID} from './foundations'

import {hasVolume} from './practical'
import {stains} from './stainGallery'
const EMDesk=lazy(()=>import('./human/EMDesk'))
const Sculpt=lazy(()=>import('./Sculpt'))
const VolumeLab=lazy(()=>import('./VolumeLab'))
const sections=outline.flatMap(p=>p.chapters.flatMap(c=>{
  const entries=c.units.flatMap(u=>u.entries.map(e=>e.id)).filter(isStudy)
  return entries.length?[{title:c.title,entries}]:[]
}))
const ids=sections.flatMap(s=>s.entries)
const byId=new Map(topics.map(t=>[t.id,t]))
const blood:Record<string,readonly [string,string]>={
  'L-06-0':['neutrophil','호중구의 분엽은 가는 핵사로 이어집니다. 주위 적혈구와 크기를 비교하세요.'],
  'L-06-1':['eosinophil','두 핵엽 사이와 세포 가장자리에 보이는 주황빛 과립을 찾으세요.'],
  'L-06-2':['basophil','짙은 자주색 과립이 핵의 윤곽을 일부 가립니다.'],
  'L-07-0':['lymph','둥근 핵이 차지하는 면적과 세포 가장자리의 좁은 푸른 띠를 관찰하세요.'],
  'L-08-0':['monocyte','접힌 핵의 오목한 윤곽과 넓은 회청색 세포질을 관찰하세요.'],
}
function anticipate(id:string,index:number,skip=false){
  if(skip)return {}
  const offer=()=>hintField(field(id,index))
  return {onPointerEnter:offer,onPointerLeave:cancelHint,onFocus:offer,onBlur:cancelHint,onClickCapture:cancelHint}
}
function Diagram({id,index,choose,zoom,setZoom,label,blend,other}:{
  blend?:number;other?:number
  id:StudyID;index:number;choose:(i:number)=>void;zoom:number;setZoom:(n:number)=>void;label:string
}){
  const [model,simulate]=useState(false)
  const reference=blood[id+'-'+index]
  const image=reference&&!model&&other===undefined?reference[0]:null
  const source=image?'./lesions/'+image+'.webp':field(id,index)
  const compare=other===undefined?undefined:field(id,other)
  const focus=other===undefined?cellFocus(id,index):undefined
  const items=choices(id)
  const credit=image?'Makysm · CC0 · '+new URL('./wsi/library.html#blood',location.href).href:undefined
  return <section className="work-pane">
    <header><b>{label}</b><select aria-label={label+' 도식 선택'} value={index} onChange={e=>choose(+e.target.value)}>
      {items.map((s,i)=><option value={i} key={s}>{s}</option>)}</select>
      {reference&&other===undefined&&<button className="field-toggle" {...anticipate(id,index,!image)} onClick={()=>simulate(!model)}>{image?'모의 도말':'실제 사진'}</button>}
      {image?<a href="./wsi/library.html#blood" target="_blank" rel="noreferrer">실제 도말 ↗</a>:<small>교육용 모형</small>}</header>
    <PhotoField key={id+index+'-'+other+'-'+image} source={source} compare={compare} split={blend} zoom={zoom} setZoom={setZoom}
      credit={credit} target={image?[.5,.5]:focus?.target} caption={id+' · '+items[index]+(image?' · 실제 도말':' · 모형')+(other===undefined?'':' / '+items[other])}/>
    <div>
      {focus&&<p className="smear-hint"><strong lang="en">{focus.term}</strong>　{focus.note}</p>}
      {reference&&other===undefined&&<p className="smear-hint">{reference[1]}</p>}
      <div className="plate-choices">{items.map((name,i)=><button key={i} {...anticipate(id,i,i===index||!!(blood[id+'-'+i]&&!model&&other===undefined))} aria-pressed={i===index} onClick={()=>choose(i)}>{name}</button>)}</div>
    </div>
  </section>
}
export default function StudyLab({value,set,go,back}:{back?:()=>void;value:Study;set:(next:Study)=>void;go:(id:string)=>void}){
  const {id,pair,left,right,zoom}=value
  const at=ids.indexOf(id),topic=byId.get(id)!
  const change=(patch:Partial<Study>)=>set({...value,...patch})
  const props={id,zoom,setZoom:(zoom:number)=>change({zoom})}
  const target=emFor(id)
  const pbc=id==='L-06'?['neutrophil','eosinophil','basophil'][left]:
    id==='L-07'?'lymphocyte':id==='L-08'?'monocyte':id==='L-10'?(left===2?'platelet':'erythroblast'):undefined
  const {mode}=value
  const [linked,setLinked]=useState(false)
  const [blend,wipe]=useState(.5)
  const stainId=value.stainIndex??Math.max(0,stains.findIndex(entry=>entry[4]===id))
  const [key,name,by,description]=stains[stainId]
  const link=key==='9'?'./wsi/lesions.html#case9':'./wsi/extra.html#'+key
  const microscope=mode==='em'&&target, [, ,fieldId,start]=target?.split('/')??[]
  const volume=mode==='volume'&&hasVolume(id),overlay=mode==='overlay',photo=mode==='photo'
  return <main className={'work-lab study-lab'+(microscope?' em-lesson':'')}>
    <aside className="lab-side">
      <div className="lab-step">
        <button aria-label="이전 주제" disabled={!at} onClick={()=>go(ids[at-1])}><ChevronLeft/></button>
        <select aria-label="주제 선택" value={id} onChange={e=>go(e.target.value)}>
          {sections.map(s=><optgroup key={s.title} label={s.title}>
            {s.entries.map(id=><option key={id} value={id}>{id} · {byId.get(id)!.name}</option>)}
          </optgroup>)}</select>
        <button aria-label="다음 주제" disabled={at===ids.length-1} onClick={()=>go(ids[at+1])}><ChevronRight/></button>
      </div>
      <small>{sections.find(s=>s.entries.includes(id))?.title}</small><h2>{topic.name}</h2>
      <h3>비교할 소견</h3><p>{topic.task}</p>
      <h3>관찰할 구조</h3><p>{topic.structures}</p>
      {id.startsWith('C-')&&<button className="zoom-path" onClick={back??(()=>go('L-01'))}>{back?'선택한 세포로 돌아가기':'세포 모형으로 이동'}</button>}
      <div className="lab-note"><h3><Lightbulb/>관찰 포인트</h3><p>{studies[id][1]}</p></div>
    </aside>
    <section className="lab-work">
      <div className="lab-controls">
        {id==='H-11'&&<button onClick={()=>go('anatomy/barrier')}>사구체 EM</button>}
        {target&&<button className="lab-em" aria-pressed={!!microscope} title="실제 FIB-SEM 단면과 주석에서 만든 3D 모델" onClick={()=>change({mode:'em'})}>전자현미경 · 3D</button>}
        <button aria-pressed={!mode&&!pair} onClick={()=>change({pair:false,mode:undefined})}>단일</button>
        <button {...anticipate(id,right,!!blood[id+'-'+right]||!mode&&pair)} aria-pressed={!mode&&pair} onClick={()=>change({pair:true,mode:undefined})}>나란히</button>
        <button {...anticipate(id,right,overlay)} aria-pressed={overlay} onClick={()=>change({pair:true,mode:'overlay'})}>밀어서 비교</button>
        {hasVolume(id)&&<button aria-pressed={volume} onClick={()=>change({mode:'volume',zoom:1})}>입체 관찰</button>}
        {id.startsWith('H-')&&<button aria-pressed={photo} onClick={()=>change({mode:'photo',zoom:1,left:stains[stainId][4]===id?stains[stainId][5]:left})}>실제 사진</button>}

        {pbc&&<button title="말초혈액 도말 320장과 3D 단면" onClick={()=>go('blood/'+pbc+'/model')}>혈액도말 · 3D</button>}
        <button aria-label="도식 맞바꾸기" disabled={!pair||volume||photo||!!microscope} onClick={()=>change({left:right,right:left})}><ArrowLeftRight/></button>
        {volume&&id==='L-06'&&<div className="anatomy-switch">
          <button aria-pressed={!linked} onClick={()=>setLinked(false)}>정밀 해부</button>
          <button aria-pressed={linked} onClick={()=>setLinked(true)}>절편 연동</button>
        </div>}
        {!microscope&&(!volume||id!=='L-06'||linked)&&<><label>확대 <input type="range" aria-label="도식 확대" min="1" max="5" step=".05" value={zoom} onChange={e=>change({zoom:+e.target.value})}/>{Math.round(zoom*100)}%</label>
        <button aria-label="도식 맞춤" onClick={()=>change({zoom:1})}><Scan/></button></>}
      </div>
      {microscope?<Suspense fallback={<p>전자현미경 자료 읽는 중…</p>}>
        <div className="ha-atlas em-embed">
          <EMDesk key={id} id={fieldId} start={start} link={key=>go('anatomy/'+key)} go={()=>change({pair:true,mode:undefined})} embedded={id}/>
        </div>
      </Suspense>:volume?<Suspense fallback={<p>입체 모형을 여는 중…</p>}>{
        id==='L-06'&&!linked?<Sculpt id={'L-06-'+left} choose={left=>change({left})} linked={()=>setLinked(true)}/>:
        <VolumeLab key={id} {...props} index={left} choose={left=>change({left})}/>}</Suspense>:
      overlay?<div className="work-grid single wipe">
        <div className="plate-choices">
          <label>경계<input type="range" min={0} max={1} step={.01} aria-label="비교 경계" value={blend} onChange={e=>wipe(+e.target.value)}/></label>
          <b>B</b><select aria-label="B 도식 선택" value={right} onChange={e=>change({right:+e.target.value})}>
            {choices(id).map((s,i)=><option value={i} key={s}>{s}</option>)}</select>
        </div>
        <Diagram {...props} label="A" index={left} other={right} blend={blend} choose={left=>change({left})}/>
      </div>:<div className={'work-grid'+(!pair&&!photo?' single':' duet')}>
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
