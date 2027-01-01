import {hasSculpt as supported} from './SculptLink'
import {guidance} from './atlasGuidance'
import { lazy,Suspense,memo,useState } from 'react'
import { Box,ChevronDown,Layers,LibraryBig,Lightbulb,Maximize,Minimize,Microscope,Shapes,Slice } from 'lucide-react'
import type { Camera,Cut,Stain } from './anatomy'
import { isOrgan,organLabels,primary,regionChange,type TopicCode } from './atlasCatalog'
import topics from '../PLAN.md?topics'
import systems from '../PLAN.md?subjects-systems'
import type { OrganView } from './slide'
import { warmOrgan } from './useSlide'
import {organs} from './caseCatalog'
import {scanKeys} from './studio/optics'
import {pairedTopic} from './studio/pairing'
import { CutControls } from './Controls'

import {materialPath} from './materialPath'
import {topicPath,unitKey} from './topicPath'
const Sculpt=lazy(()=>import('./Sculpt'))
const Block=lazy(()=>import('./AtlasBlock'))
const byId=new Map(topics.map(t=>[t.id,t]))
const groups=systems.map(({title,topics})=>({group:title,items:topics.map(id=>byId.get(id)!)}))
const items=groups.flatMap(group=>group.items)
const menu=groups.map(({group,items})=><optgroup key={group} label={group}>
  {items.map(t=><option key={t.id} value={t.id}>{t.id} · {t.name}</option>)}
</optgroup>)
export const topicInfo=(code:TopicCode)=>items.find(t=>t.id===code)!
const references=new Map<string,typeof scanKeys[number]>(primary.map(([id,,key])=>[id,key]))
for(const key of scanKeys){
  const id=pairedTopic(key)
  if(!references.has(id))references.set(id,key)
}
export const sourceKey=(code:TopicCode)=>references.get(code)
export const OrganBar=memo(function OrganBar({active,subject,go,paired,togglePair,deck,slide}:{active:string;subject:string;slide?:string;deck:boolean;go:(id:string)=>void;paired:boolean;togglePair:()=>void}){
  const hasScan=!deck&&isOrgan(active)&&sourceKey(active)
  const unit=unitKey(subject)
  const material=slide&&materialPath('slide/'+slide)
  const main=unit&&organs.find(([id])=>unitKey(id)===unit)?.[0]
  const siblings=unit?items.filter(t=>unitKey(t.id)===unit):[]
  return <div className="organ-bar" role="group" aria-label="주제 탐색">
    {deck?<label className="organ-select"><Layers/><span>병변 사진</span><b>{organs.length}</b><ChevronDown/>
      <select aria-label="병변 사진 장기 선택" value={main} onChange={e=>go('cases/'+e.target.value)}>
        {organs.map(([id,name])=><option key={id} value={id}>{name}</option>)}
      </select></label>:siblings.length>0&&<label className="organ-select"><Layers/><span>{paired?'참고 모형':'장기별 조직'}</span><b>{items.length}</b><ChevronDown/>
      <select aria-label="장기별 조직 선택" value={active} onChange={e=>go(e.target.value)}>{menu}</select></label>}
    {!deck&&siblings.length>1&&<div className="organ-tabs" aria-label="같은 장기의 다른 주제">
      {siblings.map(({id,name})=><button key={id} aria-pressed={active===id} title={name}
        onPointerEnter={()=>warmOrgan(id)} onFocus={()=>warmOrgan(id)}
        onClick={()=>go(id)}>{name}</button>)}
    </div>}
    {unit&&<button className="related-toggle" title="이 주제의 자료를 병리 사전에서 열기" aria-label="주제 자료"
      onClick={()=>go(material||(deck?'start/topic/'+unit:topicPath(subject)))}><LibraryBig/><span>주제 자료</span></button>}
    {!deck&&siblings.length>0&&<button className="related-toggle" aria-label="3D 절단" title="현재 시야와 절단면을 3D로 열기"
      onClick={()=>go('cut/'+(active==='GI-02'?'GI-01':active))}><Slice/><span>3D 절단</span></button>}
    {main&&<button className="compare-button case-entry" aria-pressed={deck} onClick={()=>go(deck?main:'cases/'+main)}>{deck?'모의 절편':'병변 사진 비교'}</button>}
    {hasScan?<button className="compare-button pair-open" onClick={togglePair} aria-pressed={paired}
      title="H&E 전장 슬라이드와 나란히 보기"><Microscope/>실제 표본</button>:
      <small>{deck?'실제 사진 · 모의 절편':isOrgan(active)?'구조 관찰용 모형':active.startsWith('GI-')?'모의 절편 · 실제 표본 비교' : '구조 관찰'}</small>}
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
