import { ArrowUpRight, Check, Grid2X2, Layers, Microscope } from 'lucide-react'
import { specimens, type Specimen, type View, type Cut, type Stain } from './anatomy'
import { cases } from './pathology'
import { SlideViewer } from './Viewers'

export function CaseBar({active,compare,choose,toggle,paired,togglePair}:{
  active:Specimen;compare:boolean;paired:boolean;togglePair:()=>void;choose:(key:Specimen)=>void;toggle:()=>void
}) {
  return <section className="case-bar" aria-label="조직 선택">
    <header className="section-head">
      <h2><Layers/>슬라이드 <small>4</small></h2>
      <button className="compare-button pair-open" onClick={togglePair} aria-pressed={paired} title="실제 표본과 모형 나란히 보기"><Microscope/>실제 표본</button>
      <button className="compare-button" onClick={toggle} aria-pressed={compare}>
        {compare?<Microscope/>:<Grid2X2/>}{compare?'단일 보기':'4종 비교'}</button>
    </header>
    <div className="case-tabs">{specimens.map(key=>
      <button key={key} aria-label={cases[key].short} aria-pressed={active===key&&!compare}
        onClick={()=>choose(key)} title={cases[key].name}>
        <img src={'./specimens/'+key+'-thumb.webp'} width="64" height="40" alt=""/>
        <span><b>{key==='ssl'?'SSL':cases[key].name}</b><small>{cases[key].english}</small></span>
        {active===key&&!compare&&<Check/>}
      </button>)}</div>
  </section>
}

type Shared = { view:View; cut:Cut; stain:Stain; focus:number }
export function Comparison({settings,change,open,info}: {
  settings:Shared; change:(change:Partial<Shared>)=>void; open:(key:Specimen)=>void; info:(key:Specimen)=>void
}) {
  const { view,cut,stain,focus } = settings
  return <div className="compare-grid">
    {specimens.map(key=><section key={key} aria-label={cases[key].name}>
      <header><button onClick={()=>open(key)} title="이 조직으로 실습하기">
        {key==='ssl'?'무경성 톱니모양병변 (SSL)':cases[key].name}<ArrowUpRight/></button>
        <small>{view.zoom}× · {stain}</small></header>
      <SlideViewer compact specimen={key} cut={cut} view={view} stain={stain} focus={focus}
        selected={null} select={()=>{}} change={view=>change({view})} labels={false} pickLabel={()=>info(key)}/>
      <button className="compare-caption" onClick={()=>info(key)}>{cases[key].feature}<ArrowUpRight/></button>
    </section>)}
  </div>
}

export function ComparePresets({change}:{change:(change:Partial<Shared>)=>void}) {
  return <div className="compare-presets">
    <button onClick={()=>change({cut:{angle:90,position:50},view:{zoom:200,u:0,v:.62}})}>샘 기저부</button>
    <button onClick={()=>change({cut:{angle:0,position:78},view:{zoom:200,u:0,v:0}})}>표면 부근</button>
    <button onClick={()=>change({cut:{angle:90,position:50},view:{zoom:400,u:.5,v:0}})}>핵 배열</button>
  </div>
}
