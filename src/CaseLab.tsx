import {ArrowUpRight,Check,Scan,Highlighter} from 'lucide-react'
import {useState} from 'react'
import {another,findings} from './gallery'
import {companions} from './wsi'
import {SlideViewer} from './Viewers'
import {PhotoField} from './PhotoField'
import {defaultAngle} from './atlasCatalog'
import {organs,groups,fields,photo,type Deck} from './caseCatalog'
import type {View} from './anatomy'

const options=(selected=-1)=>organs.map(([,name],i)=><optgroup label={name} key={i}>
  {fields.slice(i*4,i*4+4).map(([title],j)=><option key={j} value={i*4+j}>{name} · {selected===i*4+j?'별도 종양 표본':title}</option>)}
</optgroup>)
export default function CaseLab({deck,set,view,move,go}:{deck:Deck;set:(next:Deck)=>void;view:View;move:(next:View)=>void;go:(code:string)=>void}){
  const {mode,indices,index,active,highlight,zoom,four}=deck
  const [alternate,swap]=useState<Record<number,boolean>>({})
  const both=mode==='both'
  const change=(patch:Partial<Deck>)=>set({...deck,...patch})
  function select(i:number){
    const indices=deck.indices.slice()
    indices[1]=index*4+i
    change({active:index*4+i,indices,four:false})
  }
  const ids=both?[active,active]:four?indices:indices.slice(0,2)
  return <main className="work-lab case-lab">
    <aside className="lab-side">
      <small>장기별 병변 관찰</small>
      <h2>{organs[index][1]} <span>· 4개 시야</span></h2>
      <div className="field-list">
        {groups.map((group,i)=>{
          const id=index*4+i
          return <button key={id} aria-pressed={active===id&&!four} onClick={()=>select(i)}>
            <img src={photo(id).url} alt="" width="50" height="41"/>
            <span><small>{group}</small>{fields[id][0]}</span>{active===id&&!four&&<Check/>}
          </button>
        })}
      </div>
      <div className="lab-note">
        <h3>사진과 모형 읽기</h3><p>서로 다른 표본입니다. 사진의 확대율은 화면 맞춤 기준입니다. 기준 사진도 정상 여부를 보증하지 않습니다.</p>
        <p>소견 강조는 모형의 변화 부위를 청록색으로 표시합니다.</p>
      </div>
      <button className="compare-button" onClick={()=>go('wsi/'+companions[organs[index][2]])}>{index===2?'추가 회장 전장 표본':'종양 전장 표본 열기'}</button>
      <button className="compare-button" onClick={()=>go(organs[index][0])}>장기 실습으로 돌아가기</button>
    </aside>
    <section className="lab-work">
      <div className="lab-controls">
        {([['photo','실제 사진'],['model','모형'],['both','모형과 사진']] as const).map(([id,name])=>
          <button key={id} aria-pressed={mode===id} onClick={()=>change({mode:id,four:id==='both'?false:four})}>{name}</button>)}
        {!both&&<button aria-pressed={four} onClick={()=>change({four:!four,indices:four?[index*4,active,...indices.slice(2)]:[0,1,2,3].map(i=>index*4+i)})}>{four?'2분할':'4분할'}</button>}
        {mode!=='photo'&&<>
          <button aria-label="소견 강조" title="모형의 변화 부위 강조" aria-pressed={highlight} onClick={()=>change({highlight:!highlight})}><Highlighter/>소견 강조</button>
          <select aria-label="모형 배율" value={view.zoom} onChange={e=>move({...view,zoom:+e.target.value})}>
            {[100,200,400,800].map(n=><option key={n} value={n}>{n}×</option>)}</select>
        </>}
        {mode!=='model'&&<label>사진 <input type="range" aria-label="사진 확대" min="1" max="5" step=".05" value={zoom} onChange={e=>change({zoom:+e.target.value})}/>{Math.round(zoom*100)}%</label>}
        <button aria-label="비교 시야 맞춤" title="시야 맞춤" onClick={()=>{change({zoom:1});move({zoom:200,u:0,v:0})}}><Scan/></button>
      </div>
      <div className={'work-grid'+(four?' four':'')}>
        {ids.map((id,i)=>{
          const model=mode==='model'||(both&&i===0)
          const [code,organ]=organs[Math.floor(id/4)]
          const topic=code==='GI-01'?'GI-03':code
          const [name,note]=fields[id],alt=another(id)
          const second=!model&&alternate[id]?alt:undefined
          const {url,link,credit}=second??photo(id)
          const title=second&&id%4===3&&id!==11?'별도 종양 표본':name
          const disease=id%4
          return <section className="work-pane" key={(model?'m':'p')+i}>
            <header><b>{model?'모형':'사진'}</b>
              <select aria-label={String.fromCharCode(65+i)+' 표본 선택'} value={id} onChange={e=>{
                const next=Number(e.target.value),items=indices.slice()
                items[both?1:i]=next
                change({indices:items,active:next})
              }}>{options(title===name?-1:id)}</select>
              {!model&&alt&&<button className="field-alt" aria-pressed={!!second} onClick={()=>swap({...alternate,[id]:!second})}>{second?'원래 사진':'다른 시야'}</button>}
              {!model&&<a href={link} target="_blank" rel="noreferrer" title={credit}>출처<ArrowUpRight/></a>}
            </header>
            {model?<SlideViewer compact view={view} change={move} caption={organ+' · '+name}
              organ={{topic,disease,mask:highlight&&disease?5:0,altered:topic==='GI-08'&&disease===1}}
              cut={{angle:defaultAngle(topic),position:50}} selected={null} select={()=>{}} specimen="normal"
              labels={false} pickLabel={()=>{if(disease)change({highlight:!highlight})}} stain="H&E" focus={0}/>:
              <PhotoField key={url} target={second?undefined:findings[id]} source={url} caption={organ+' · '+title} credit={credit+' · '+new URL(link,location.href).href} zoom={zoom} setZoom={zoom=>change({zoom})}/>}
            <p>{second?.note||note}</p>
          </section>
        })}
      </div>
    </section>
  </main>
}
