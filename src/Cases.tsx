import { ArrowUpRight, Check, Grid2X2, Link2, Microscope } from 'lucide-react'
import { specimens, type Specimen, type View, type Cut, type Stain } from './anatomy'
import { cases } from './pathology'
import { SlideViewer } from './Viewers'
import { CutControls, SlideControls } from './Controls'

export function CaseBar({active,compare,choose,toggle}:{
  active:Specimen;compare:boolean;choose:(key:Specimen)=>void;toggle:()=>void
}) {
  return <div className="case-bar" role="group" aria-label="조직 선택">
    <div className="case-tabs">{specimens.map(key=><button key={key} aria-pressed={active===key&&!compare}
      onClick={()=>choose(key)} title={cases[key].name}>
      <span className={'tissue-chip '+key}/>{cases[key].short}
      {active===key&&!compare&&<Check/>}
    </button>)}</div>
    <button className="compare-button" onClick={toggle} aria-pressed={compare}>
      {compare?<Microscope/>:<Grid2X2/>}{compare?'실습실로 돌아가기':'4종 비교'}</button>
  </div>
}

type Shared = { view:View; cut:Cut; stain:Stain; focus:number }
export function Comparison({settings,change,open,info}: {
  settings:Shared; change:(change:Partial<Shared>)=>void; open:(key:Specimen)=>void; info:(key:Specimen)=>void
}) {
  const { view,cut,stain,focus } = settings
  return <div className="comparison">
    <div className="compare-grid">
      {specimens.map(key=><section className="panel" key={key} aria-label={cases[key].name}>
        <header><button onClick={()=>open(key)} title="이 조직으로 실습하기">
          <span className={'tissue-chip '+key}/>{key==='ssl'?'무경성 톱니모양병변 (SSL)':cases[key].name}
          <ArrowUpRight/></button><small>{view.zoom}× · {stain}</small></header>
        <SlideViewer compact specimen={key} cut={cut} view={view} stain={stain} focus={focus}
          selected={null} select={()=>{}} change={view=>change({view})} labels={false} pickLabel={()=>info(key)}/>
        <button className="compare-caption" onClick={()=>info(key)}>{cases[key].feature}<ArrowUpRight/></button>
      </section>)}
    </div>
    <aside className="panel shared-settings">
      <h2><Link2/>공통 관찰 설정</h2>
      <p>한 절편을 드래그하면 네 시야가 함께 이동합니다.</p>
      <div className="compare-presets">
        <button onClick={()=>change({cut:{angle:90,position:50},view:{zoom:200,u:0,v:.62}})}>샘 기저부</button>
        <button onClick={()=>change({cut:{angle:0,position:78},view:{zoom:200,u:0,v:0}})}>표면 부근</button>
        <button onClick={()=>change({cut:{angle:90,position:50},view:{zoom:400,u:.5,v:0}})}>핵 배열</button>
      </div>
      <CutControls cut={cut} onCut={cut=>change({cut,view:{...view,v:0}})}/>
      <SlideControls zoom={view.zoom} stain={stain} focus={focus} onZoom={zoom=>change({view:{...view,zoom}})}
        onFocus={focus=>change({focus})} onStain={stain=>change({stain})}/>
    </aside>
  </div>
}
