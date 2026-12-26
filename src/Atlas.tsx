import {hasSculpt as supported,SculptLink} from './SculptLink'
import {guidance} from './atlasGuidance'
import { lazy,Suspense,memo,useState } from 'react'
import { Box,ChevronDown,Layers,LibraryBig,Lightbulb,Maximize,Minimize,Microscope,Shapes } from 'lucide-react'
import type { Camera,Cut,Stain } from './anatomy'
import { isOrgan,organLabels,primary,regionChange,type TopicCode } from './atlasCatalog'
import topics from '../PLAN.md?topics'
import type { OrganView } from './slide'
import { warmOrgan } from './useSlide'
import {organs,organIndex} from './caseCatalog'
import {descriptions} from './scanLibrary'
import { CutControls } from './Controls'

const Related=lazy(()=>import('./Related'))
const Sculpt=lazy(()=>import('./Sculpt'))
const Block=lazy(()=>import('./AtlasBlock'))
const items=topics.filter(t=>isOrgan(t.id)||['GI-01','GI-02'].includes(t.id))
const groups=Array.from(new Set(items.map(t=>t.group)),group=>({group,items:items.filter(t=>t.group===group)}))
const menu=groups.map(({group,items})=><optgroup key={group} label={group}>
  {items.map(t=><option key={t.id} value={t.id}>{t.id} · {t.name}</option>)}
</optgroup>)
export const topicInfo=(code:TopicCode)=>items.find(t=>t.id===code)!
const library=Object.values(descriptions)
export const sourceKey=(code:TopicCode)=>primary.find(([id])=>id===code)?.[2]??
  library.find(s=>s.topic===code&&s.group==='정상 참고')?.first
export const OrganBar=memo(function OrganBar({active,subject,go,paired,togglePair,deck}:{active:string;subject:string;deck:boolean;go:(id:string)=>void;paired:boolean;togglePair:()=>void}){
  const [anchor,setAnchor]=useState<HTMLElement|null>(null)
  const hasScan=!deck&&isOrgan(active)&&sourceKey(active)
  const main=organs[Math.max(0,organIndex(active))][0]
  return <div className="organ-bar" role="group" aria-label="장기 탐색">
    <label className="organ-select"><Layers/><span>장기별 실습</span><b>{items.length}</b><ChevronDown/>
      <select aria-label="장기별 실습 선택" value={active} onChange={e=>go(e.target.value)}>
        {menu}
    </select></label>
    <div className="organ-tabs">
      {organs.map(([id,name])=><button key={id} aria-pressed={active===id||(id==='GI-01'&&active==='GI-02')}
        onPointerEnter={()=>warmOrgan(id)} onFocus={()=>warmOrgan(id)} onPointerDown={()=>warmOrgan(id)}
        onClick={()=>go((deck?'cases/':'')+id)}>{name}</button>)}
    </div>
    <button className="related-toggle" title="현재 주제와 연결되는 실제 표본과 3D 모델" aria-label="관련 자료"
      aria-expanded={!!anchor} aria-haspopup="dialog" onClick={e=>setAnchor(e.currentTarget)}>
      <LibraryBig/><span>관련 자료</span><ChevronDown/>
    </button>
    {anchor&&<Suspense fallback={<small role="status">자료 읽는 중…</small>}>
      <Related topic={subject} anchor={anchor} close={()=>setAnchor(null)} go={go}/>
    </Suspense>}
    <SculptLink/>
    <button className="compare-button case-entry" aria-pressed={deck} onClick={()=>go(deck?main:'cases/'+main)}>{deck?'실습 복귀':'병변 비교'}</button>
    {hasScan?<button className="compare-button pair-open" onClick={togglePair} aria-pressed={paired}
      title="H&E 전장 슬라이드와 나란히 보기"><Microscope/>실제 표본</button>:
      <small>{deck?'실제 사진 · 모의 절편':isOrgan(active)?'구조 관찰용 모형':active.startsWith('GI-')?'모의 절편 · 실제 표본 비교':'기초 실습'}</small>}
  </div>
})

export const AtlasSidebar=memo(function AtlasSidebar({organ,change,cut,onCut,stain,expanded,expand,initialPose,trackCamera}:{
  initialPose?:{camera:Camera;open:boolean};trackCamera:(c:Camera)=>void
  organ:OrganView;change:(next:Partial<OrganView>)=>void;cut:Cut;onCut:(v:Cut)=>void;stain:Stain
  expanded:boolean;expand:()=>void
}){
  const {topic,mask,altered}=organ
  const item=topicInfo(topic),variant=regionChange(topic)
  const names=organLabels(topic)
  const [linked,setLinked]=useState('')
  const hasSculpt=!altered&&supported(topic)
  const detail=hasSculpt&&expanded&&linked!==topic&&!mask
  function precise(){
    if(mask)change({mask:0})
    setLinked('')
    if(!expanded)expand()
  }
  return <aside className="sidebar atlas-sidebar" aria-label="장기 구조와 절단 설정">
    <section className="atlas-info">
      <div><small>{item.group}</small><h2>{item.name}</h2></div>
      {variant&&<div role="group" aria-label="모의 조직 변화" className="options">
        <button aria-pressed={!altered} onClick={()=>change({altered:false})}>기본</button>
        <button onPointerEnter={()=>warmOrgan(topic,true)} onFocus={()=>warmOrgan(topic,true)} aria-pressed={altered} onClick={()=>change({altered:true})}>{variant}</button>
      </div>}
    </section>
    <section className={'dock'+(expanded?' expanded':'')} aria-label="3D 장기 모델">
      <header className="section-head"><h2><Box/>{expanded?item.name+' · '+(mask?names[mask-1]:altered?variant:'3D 조직 모델'):'3D 조직 모델'}</h2>
        {expanded&&!detail&&<span className="model-guide">{guidance[topic]}</span>}
        {hasSculpt&&<div className="anatomy-switch">
          <button aria-pressed={detail} onClick={precise}>정밀 해부</button>
          {expanded&&<button aria-pressed={!detail} onClick={()=>setLinked(topic)}>절편 연동</button>}
        </div>}
        <button className="icon-button" onClick={expand} aria-label={expanded?'3D 조직 모델 축소':'3D 조직 모델 전체 화면'}>
          {expanded?<Minimize/>:<Maximize/>}
        </button>
      </header>
      <Suspense fallback={<div className="model-stage"/>}>
        {detail?<Sculpt key={topic} id={topic} linked={()=>setLinked(topic)}/>:<Block key={topic+Number(altered)+!!initialPose} initialPose={initialPose} trackCamera={trackCamera} organ={organ} cut={cut} stain={stain} onMask={mask=>change({mask})} expanded={expanded}/> }
      </Suspense>
      {!detail&&<><div className="parts">
        <div><Shapes/>구조 분리<button onClick={()=>change({mask:0})} disabled={!mask}>전체 보기</button></div>
        <div className="part-buttons">{names.map((name,i)=>
          <button key={name} aria-pressed={mask===i+1} onClick={()=>change({mask:mask===i+1?0:i+1})}>{name}</button>)}</div>
      </div>
      <CutControls stain={stain} organ={organ} cut={cut} onCut={onCut}/></>}
    </section>
    <section className="tip"><h2><Lightbulb/>관찰 포인트</h2>
      <p>{guidance[topic]}</p>
      <small>전체 보기에서는 주변 조직 일부를 걷어냈습니다. 단면을 누르면 절단 설정이 적용됩니다.</small>
    </section>
  </aside>
})
