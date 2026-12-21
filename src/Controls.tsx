import { useId, type CSSProperties, type ReactNode } from 'react'
import { AngleGlyph, PlaneGlyph } from './Icons'
import { Droplets, Focus, Layers, ScanLine, ZoomIn, type LucideIcon } from 'lucide-react'
import type { Cut, Stain } from './anatomy'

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

export function CutControls({ cut, onCut }: { cut: Cut; onCut: (cut: Cut) => void }) {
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
    <Row label="절단 위치" icon={ScanLine}>
      <Slider label="절단 위치" value={cut.position} unit="%" change={position => onCut({ ...cut, position })}/>
    </Row>
  </div>
}

export function SlideControls({ stain, zoom, focus, onStain, onZoom, onFocus }:
  { stain: Stain; zoom: number; focus: number; onStain: (s: Stain) => void; onZoom: (z: number) => void; onFocus: (n: number) => void }) {
  return <div className="controls">
    <Row label="염색 방법" icon={Droplets}>
      <div className="options">
        {(['H&E','PAS'] as const).map(s => <button key={s} aria-pressed={s === stain} onClick={() => onStain(s)}>
          <span className={'swatch ' + (s === 'PAS' ? 'pas' : 'he')}/>{s}
        </button>)}
      </div>
    </Row>
    <Row label="배율" icon={ZoomIn}>
      <div className="options">
        {[100,200,400,800].map(z => <button key={z} aria-pressed={zoom === z} onClick={() => onZoom(z)}>{z}×</button>)}
      </div>
    </Row>
    <Row label="미세 초점" icon={Focus}>
      <Slider label="미세 초점" min={-100} value={focus} change={onFocus}/>
    </Row>
  </div>
}
