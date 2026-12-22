import { lazy,Suspense,memo } from 'react'
import { Box,ChevronDown,Layers,Lightbulb,Maximize,Minimize,Microscope,Shapes } from 'lucide-react'
import type { Cut,Stain } from './anatomy'
import { isOrgan,organLabels,primary,regionChange,type TopicCode } from './atlasCatalog'
import { topics } from './Library'
import type { Overview } from './worker'
import type { OrganView } from './slide'
import { warmOrgan } from './useSlide'
import {organs,organIndex} from './caseCatalog'
import {descriptions} from './scanLibrary'
import { CutControls } from './Controls'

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
const guidance:Partial<Record<TopicCode,string>>={
  'GI-05':'표면에서 위오목을 따라 내려가 보세요. 분홍색 벽세포가 많은 중간부와 청자색 주세포가 많은 샘 바닥을 비교하세요.',
  'GI-08':'융모의 테두리와 그 안의 고유판을 분리해 보세요. 횡단면에서 위치를 바꾸며 융모와 아래쪽 장샘을 구별하세요.',
  'HPB-01':'중심정맥과 바깥쪽 문맥역 사이를 살펴보세요. 간세포판과 그 사이의 좁은 굴모세혈관을 번갈아 선택하세요.',
  'GU-01':'사구체를 둘러싼 밝은 보먼주머니공간을 따라가 보세요. 주변에서 내강이 더 뚜렷한 원위세관을 찾아보세요.',
  'TH-03':'폐포중격을 선택해 공기 공간 사이의 얇은 벽을 분리해 보세요. 폐포를 확장하면 같은 시야에 보이는 벽의 수가 줄어듭니다.',
  'BR-01':'작은 샘꽈리가 모인 소엽과 큰 말단관을 구분하세요. 주변 지방세포의 밝은 공간과 관의 내강을 비교하세요.',
}
export const OrganBar=memo(function OrganBar({active,go,paired,togglePair,deck}:{active:string;deck:boolean;go:(id:string)=>void;paired:boolean;togglePair:()=>void}){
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
    <button className="compare-button case-entry" aria-pressed={deck} onClick={()=>go(deck?main:'cases/'+main)}>{deck?'실습 복귀':'병변 비교'}</button>
    {hasScan?<button className="compare-button pair-open" onClick={togglePair} aria-pressed={paired}
      title="H&E 전장 슬라이드와 나란히 보기"><Microscope/>실제 표본</button>:
      <small>{deck?'실제 사진 · 모의 절편':isOrgan(active)?'구조 관찰용 모형':active.startsWith('GI-')?'모의 절편 · 실제 표본 비교':'기초 실습'}</small>}
  </div>
})

export const AtlasSidebar=memo(function AtlasSidebar({organ,change,cut,onCut,stain,overview,expanded,expand}:{
  organ:OrganView;change:(next:Partial<OrganView>)=>void;cut:Cut;onCut:(v:Cut)=>void;stain:Stain;overview:Overview|null
  expanded:boolean;expand:()=>void
}){
  const {topic,mask,altered}=organ
  const item=topicInfo(topic),variant=regionChange(topic)
  const names=organLabels(topic)
  return <aside className="sidebar atlas-sidebar" aria-label="장기 구조와 절단 설정">
    <section className="atlas-info">
      <div><small>{item.group}</small><h2>{item.name}</h2></div>
      {variant&&<div role="group" aria-label="모의 조직 변화" className="options">
        <button aria-pressed={!altered} onClick={()=>change({altered:false})}>기본</button>
        <button onPointerEnter={()=>warmOrgan(topic,true)} onFocus={()=>warmOrgan(topic,true)} aria-pressed={altered} onClick={()=>change({altered:true})}>{variant}</button>
      </div>}
    </section>
    <section className={'dock'+(expanded?' expanded':'')} aria-label="3D 장기 모델">
      <header className="section-head"><h2><Box/>3D 조직 모델</h2>
        <button className="icon-button" onClick={expand} aria-label={expanded?'3D 조직 모델 축소':'3D 조직 모델 전체 화면'}>
          {expanded?<Minimize/>:<Maximize/>}
        </button>
      </header>
      <Suspense fallback={<div className="model-stage"/>}>
        <Block key={topic+Number(altered)} organ={organ} cut={cut} overview={overview} stain={stain}/>
      </Suspense>
      <div className="parts">
        <div><Shapes/>구조 분리<button onClick={()=>change({mask:0})} disabled={!mask}>전체 보기</button></div>
        <div className="part-buttons">{names.map((name,i)=>
          <button key={name} aria-pressed={mask===i+1} onClick={()=>change({mask:mask===i+1?0:i+1})}>{name}</button>)}</div>
      </div>
      <CutControls stain={stain} organ={organ} cut={cut} onCut={onCut}/>
    </section>
    <section className="tip"><h2><Lightbulb/>관찰 포인트</h2>
      <p>{guidance[topic]??('절단 위치를 옮기며 '+names[0]+' 영역과 '+names[1]+' 영역을 각각 확인하세요. 구조 이름을 누르면 그 영역만 입체로 볼 수 있습니다.')}</p>
      <small>구조와 비율을 단순화한 교육용 모형입니다.</small>
    </section>
  </aside>
})
