import { useId, useState, type CSSProperties, type ReactNode } from 'react'
import {SerialSections} from './SerialSections'
import type {OrganView} from './slide'
import type {Specimen} from './anatomy'
import { AngleGlyph, PlaneGlyph } from './Icons'
import { Compass, Eye, EyeOff, Focus, Layers, ScanLine, Plus, Minus, Scan, Hand, Ruler, SquareDashed, Maximize, Minimize, Map, Trash2, Tags, Link2, type LucideIcon } from 'lucide-react'
import type { Tool } from './Navigation'
import {additional,dyes} from './stainLab'
import type { Cut, Stain } from './anatomy'

import {initialLayers,layerNames,type Part,type Layers as LayerState} from './layers'
type RowProps = { label: string; icon: LucideIcon | typeof AngleGlyph; children: ReactNode }
function Row({ label, icon: Icon, children }: RowProps) {
  return <div className="control-row" role="group" aria-label={label}>
    <span className="control-name"><Icon size={17}/>{label}</span>
    {children}
  </div>
}

function Slider({ label, min = 0, max = 100, value, unit = '', change }:
  { label: string; min?: number; max?: number; value: number; unit?: string; change: (value: number) => void }) {
  const id = useId()
  return <div className="slider" style={{ '--pct': (value-min) * 100 / (max-min) + '%' } as CSSProperties}>
    <input type="range" min={min} max={max} value={value} id={id} aria-label={label} aria-valuetext={min < 0 ? (value*.02).toFixed(2) + " μm" : value + unit}
      onChange={e => change(+e.target.value)}/>
    <output htmlFor={id}>{value > 0 && min < 0 ? '+' : ''}{min < 0 ? Number((value*.02).toFixed(2)) : value}{min < 0 ? " μm" : unit}</output>
  </div>
}

export function CutControls({ cut, onCut, specimen,organ,stain }: { specimen?:Specimen;organ?:OrganView;stain:Stain;cut: Cut; onCut: (cut: Cut) => void }) {
  return <div className="controls">
    <Row label="절단 방향" icon={Layers}>
      <div className="options">
        {['횡단면','사선면','종단면'].map((text, i) =>
          <button key={text} aria-pressed={i === (cut.angle === 0 ? 0 : cut.angle === 90 ? 2 : 1)}
            onClick={() => onCut({ ...cut, angle: i * 45 })}><PlaneGlyph index={i}/>{text}</button>)}
      </div>
    </Row>
    <Row label="절단 각도" icon={AngleGlyph}>
      <Slider label="절단 각도" max={90} value={cut.angle} unit="°" change={angle => onCut({ ...cut, angle })}/>
    </Row>
    <Row label="절단 방위" icon={Compass}>
      <Slider label="절단 방위" max={359} value={cut.azimuth??0} unit="°" change={azimuth=>onCut({...cut,azimuth})}/>
    </Row>
    <Row label="절단 위치" icon={ScanLine}>
      <Slider label="절단 위치" value={cut.position} unit="%" change={position => onCut({ ...cut, position })}/>
    </Row>
    <SerialSections {...{cut,onCut,organ,specimen,stain}}/>
  </div>
}

export function FocusControl({value,change}:{value:number;change:(value:number)=>void}) {
  return <Row label="미세 초점" icon={Focus}>
    <Slider label="미세 초점" min={-100} value={value} change={change}/>
  </Row>
}

type ToolbarProps = {
  tool:Tool; setTool:(t:Tool)=>void; clear:()=>void; hasMark:boolean; center:()=>void; compare:boolean
  stain:Stain; zoom:number; onStain:(s:Stain)=>void; onZoom:(z:number)=>void
  labels:boolean; toggleLabels:()=>void; showMap:boolean; toggleMap:()=>void; expanded:boolean; expand:()=>void
}

export function Toolbar({tool,setTool,clear,hasMark,center,compare,stain,zoom,onStain,onZoom,
  labels,toggleLabels,showMap,toggleMap,expanded,expand}:ToolbarProps) {
  const full = expanded ? '2D 슬라이드 축소' : '2D 슬라이드 전체 화면'
  return <div className="toolbar" role="group" aria-label="슬라이드 도구">
    <div className="tools">
      {compare ? <span className="linked"><Link2/>동시 이동</span> : <>
        {([['pan','이동',Hand],['length','길이 측정',Ruler],['area','면적 측정',SquareDashed]] as const).map(([id,name,Icon])=>
          <button key={id} aria-label={name} title={name} aria-pressed={tool===id} onClick={()=>setTool(id)}><Icon/></button>)}
        <button aria-label="측정 지우기" title="측정 지우기" disabled={!hasMark} onClick={clear}><Trash2/></button>
      </>}
      <i className="divider"/>
      <button onClick={center} title="가운데로 이동" aria-label="슬라이드 가운데로 이동"><Scan/></button>
    </div>
    <div className="optics">
      <div className="zoom-tools">
        <button onClick={()=>onZoom(zoom/2)} disabled={zoom<=100} aria-label="슬라이드 축소" title="슬라이드 축소"><Minus/></button>
        <div className="options" role="group" aria-label="배율">
          {[100,200,400,800].map(z=><button key={z} aria-pressed={zoom===z} onClick={()=>onZoom(z)}>{z}×</button>)}
        </div>
        <button onClick={()=>onZoom(zoom*2)} disabled={zoom>=800} aria-label="슬라이드 확대" title="슬라이드 확대"><Plus/></button>
      </div>
      <i className="divider"/>
      <div className="options stains" role="group" aria-label="염색 방법">
        {(['H&E','PAS'] as const).map(s=><button key={s} aria-pressed={s===stain} onClick={()=>onStain(s)}>
          <span className={'swatch '+(s==='PAS'?'pas':'he')}/>{s}</button>)}
        <label className="special-dye" data-active={stain!=='H&E'&&stain!=='PAS'} title={dyes[stain].join(' · ')}>
          {stain==='H&E'||stain==='PAS'?'특수':stain} ▾
          <select value={stain} aria-label="모의 특수염색" onChange={e=>onStain(e.target.value as Stain)}>
            {(['H&E','PAS',...additional] as const).map(s=><option value={s} key={s}>{dyes[s][0]} · 모의</option>)}
          </select>
        </label>
      </div>
    </div>
    <div className="display-tools">
      {!compare && <>
        <button role="switch" aria-label="구조 표시" title="구조 표시" aria-checked={labels} onClick={toggleLabels}>
          <Tags/><span>구조 표시</span></button>
        <button title="전체 절편 지도" aria-label="전체 절편 지도" aria-pressed={showMap} onClick={toggleMap}><Map/></button>
        <i className="divider"/>
      </>}
      <button aria-label={full} title={full} onClick={expand}>{expanded?<Minimize/>:<Maximize/>}</button>
    </div>
  </div>
}

export function LayersPanel({state,set}:{state:LayerState;set:(v:LayerState)=>void}){
  const [part,select]=useState<Part>('epithelium')
  const hideShell=!!state.separation || state.opened
  const active=part==='shell'&& hideShell?'epithelium':part
  const opacity=(key:Part,value:number)=>set({...state,opacity:{...state.opacity,[key]:value}})
  return <div className="layers-panel">
    <div className="layer-actions">
      <button onClick={()=>set({...state,opened:!state.opened})} aria-pressed={state.opened}>절단면 열기</button>
      <button onClick={()=>{set(initialLayers);select('epithelium')}}>층 초기화</button>
    </div>
    <div className="layer-list">
      {(Object.keys(layerNames) as Part[]).map(key=>{
        const hidden=key==='shell'&&hideShell,visible=state.opacity[key]>0&&!hidden
        return <div key={key} data-part={key} className={active===key?'active':''}>
          <button disabled={hidden} title="투명도 조절 대상" aria-pressed={active===key} onClick={()=>select(key)}>
            <i/>{layerNames[key]}</button>
          <button disabled={hidden} aria-label={layerNames[key]+' 표시'} aria-pressed={visible} onClick={()=>opacity(key,visible?0:100)}>
            {visible?<Eye/>:<EyeOff/>}</button>
        </div>
      })}
    </div>
    <Row label="불투명도" icon={Layers}>
      <Slider label={layerNames[active]+' 불투명도'} value={state.opacity[active]} unit="%" change={n=>opacity(active,n)}/>
    </Row>
    <Row label="층 분리" icon={ScanLine}>
      <Slider label="층 분리" value={state.separation} unit="%" change={n=>set({...state,separation:n})}/>
    </Row>
  </div>
}
