import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowUpRight, Bookmark, BookOpen, Box, Check, ChevronRight, CircleHelp, History, Lightbulb,
  Link2, Link2Off, Microscope, Moon, RotateCcw, Sun, Trash2, X } from 'lucide-react'
import { intersection, startView, type Cut, type Stain, type View } from './anatomy'
import { home, type Camera } from './model'
import { lessons } from './lessons'
import { CutControls, SlideControls } from './Controls'
import { ModelViewer, Panel, SlideViewer } from './Viewers'
import '@fontsource-variable/inter'
import 'pretendard/dist/web/variable/pretendardvariable.css'
import './style.css'

type Experiment = {
  lesson: number; camera: Camera; cut: Cut; frozen: Cut | null; view: View
  selected: number | null; focus: number; stain: Stain; moving: boolean; labels: boolean
}
function preset(index: number): Experiment {
  const item = lessons[index]
  return {
    lesson: index, camera: home, cut: { angle: item.angle, position: 50 }, frozen: null,
    view: { ...startView, zoom: item.zoom, u: item.zoom === 400 ? .5 : 0 },
    selected: null, focus: 0, stain: item.stain,
    moving: !window.matchMedia('(prefers-reduced-motion: reduce)').matches, labels: false,
  }
}
type Note = { time: number; memo: string; state: Experiment }
const storageKey = 'patho-slide:records:v1'
function getRecords(): Note[] {
  try { return JSON.parse(localStorage.getItem(storageKey) || '[]') }
  catch { return [] }
}
const findings: Record<string,string> = {
  '내강': '대장샘의 안쪽 공간입니다. 샘을 가로로 자르면 가운데가 빈 고리처럼, 길게 자르면 점막 표면으로 이어지는 통로처럼 보입니다.',
  '세포핵': '상피세포의 핵은 대체로 샘의 바깥쪽인 기저부에 놓입니다. H&E에서 헤마톡실린이 핵산이 풍부한 핵을 청자색으로 물들입니다.',
  '고유판': lessons[4].description,
  '점액': lessons[2].description,
}
type Modal = 'guide' | 'lessons' | 'history' | 'save' | 'label'
const titles = { guide: '사용 가이드', lessons: '학습 목록', history: '관찰 기록', save: '관찰 저장', label: '구조 설명' }

function Dialog({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.showModal()
    return () => el.close()
  }, [])
  return <dialog ref={ref} aria-label={title} onCancel={e => { e.preventDefault(); close() }}
    onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div className="dialog-inner">
      <header><h2>{title}</h2><button className="icon-button" aria-label="닫기" onClick={close}><X/></button></header>
      {children}
    </div>
  </dialog>
}

function tip(state: Experiment) {
  const { lesson, cut, stain, frozen, selected } = state
  if (frozen) return '슬라이드가 ' + frozen.angle + '°, 위치 ' + frozen.position + '%에 고정되어 있습니다. 가운데 연결 버튼을 누르면 현재 절단면으로 돌아갑니다.'
  if (selected !== null && !intersection(selected,cut)) return '선택한 샘이 절편에 포함되지 않았습니다. 절단 위치나 각도를 바꿔 선택한 샘을 찾아보세요.'
  if (lesson !== 0) return lessons[lesson].description
  if (stain === 'PAS') return lessons[2].description
  if (cut.angle === 0 && cut.position < 15) return '점막의 깊은 쪽입니다. 절단 위치를 올려 샘의 막힌 바닥에서 내강이 나타나는 지점을 찾아보세요.'
  if (cut.angle === 0) return '대장샘을 가로로 자르면 둥근 고리 모양이 보입니다. 절단 각도를 바꿔 같은 샘이 어떻게 달라지는지 살펴보세요.'
  if (cut.angle === 90) return lessons[1].description
  return '샘을 비스듬히 자르면 단면이 길쭉해집니다. 각도를 90°에 가깝게 바꾸며 내강이 길어지는 모습을 살펴보세요.'
}

function App() {
  const [state, set] = useState(() => preset(0))
  const { lesson, camera, cut, frozen, view, selected, focus, stain, moving, labels } = state
  const item = lessons[lesson]
  const patch = (change: Partial<Experiment>) => set(prev => ({ ...prev, ...change }))
  const [expanded, expand] = useState<'model' | 'slide' | null>(null)
  const [modal, show] = useState<Modal | null>(null)
  const [label, setLabel] = useState('')
  const [notes, setNotes] = useState(getRecords)
  const [memo, setMemo] = useState('')
  const [error, setError] = useState(false)
  const [dark, setDark] = useState(false)
  const [toast, notify] = useState('')
  useEffect(() => {
    document.title = item.name + ' · Patho Slide'
  }, [item])
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => notify(''), 2300)
    return () => clearTimeout(timer)
  }, [toast])
  useEffect(() => {
    function key(e: KeyboardEvent) { if (!modal && e.key === 'Escape') expand(null) }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [modal])
  const close = () => { show(null); setError(false) }
  function write(records: Note[]) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(records))
      setNotes(records)
      return true
    } catch { setError(true); return false }
  }
  function save() {
    if (!write([{ time: Date.now(), memo: memo.trim(), state }, ...notes])) return
    close()
    notify('관찰 기록에 저장했습니다.')
  }
  function select(id: number | null) {
    const chosen = id === selected ? null : id
    const point = chosen !== null ? intersection(chosen, frozen ?? cut) : null
    patch({selected: chosen, view: point ? { ...view, u: point.u, v: point.v } : view})
  }
  const locked = Boolean(frozen)
  const syncTitle = locked ? '절단면 다시 연동' : '슬라이드 고정'
  return <div className={'app' + (dark ? ' dark' : '')}>
    <header className="topbar">
      <div className="wrap top-inner">
        <a href="./" className="brand" onClick={e => {e.preventDefault(); set(preset(0)); window.scrollTo(0,0)}}>
          <img src="./mark.svg" alt="" width="36" height="36"/>Patho Slide
        </a>
        <nav aria-label="메인">
          <button aria-current="page" onClick={() => window.scrollTo({top:0,behavior:'smooth'})}><Microscope/>실습실</button>
          <button onClick={() => show('lessons')}><BookOpen/>학습 목록</button>
          <button onClick={() => show('history')}><History/>관찰 기록</button>
        </nav>
        <div className="utilities">
          <button className="guide" aria-label="사용 가이드" onClick={() => show('guide')}><CircleHelp/><span>사용 가이드</span></button>
          <i className="divider"/>
          <button className="icon-button" aria-label={dark ? '라이트 모드' : '다크 모드'} onClick={() => setDark(!dark)}>
            {dark ? <Sun/> : <Moon/>}
          </button>
        </div>
      </div>
    </header>
    <main className="wrap">
      <div className="title-row">
        <div className="title">
          <h1>{item.name}</h1>
          <span className="english" lang="en">{item.english}</span>
          <span className="code">{item.id}</span>
        </div>
        <div className="actions">
          <button className="button" aria-label="초기화" onClick={() => { set(preset(lesson)); notify('실습 설정을 초기화했습니다.') }}>
            <RotateCcw/><span>초기화</span>
          </button>
          <button className="button primary" aria-label="관찰 저장" onClick={() => { setMemo(''); show('save') }}>
            <Bookmark/><span>관찰 저장</span>
          </button>
        </div>
      </div>
      <div className="workspace">
        <Panel title="3D 조직 모델" icon={<Box/>} toggle="미세 움직임" enabled={moving} onToggle={() => patch({moving:!moving})}
          expanded={expanded === 'model'} expand={() => expand(expanded ? null : 'model')}>
          <ModelViewer cut={cut} selected={selected} select={select} moving={moving} camera={camera} change={camera => patch({camera})}/>
          <CutControls cut={cut} onCut={next => {
            const point = selected !== null && !frozen ? intersection(selected, next) : null
            patch({ cut: next, view: frozen ? view : { ...view, u:point?.u ?? view.u, v:point?.v ?? 0 } })
          }}/>
        </Panel>
        <button className={'sync' + (locked ? ' locked' : '')} onClick={() => {
          patch({frozen: locked ? null : cut, view:locked ? { ...view,v:0 } : view})
          notify(locked ? '절단면과 슬라이드를 연동했습니다.' : '현재 절편을 고정했습니다.')
        }} title={syncTitle} aria-label={syncTitle} aria-pressed={!locked}>
          {locked ? <Link2Off/> : <Link2/>}
        </button>
        <Panel title="2D 슬라이드" icon={<Microscope/>} toggle="구조 표시" enabled={labels} onToggle={() => patch({labels:!labels})}
          expanded={expanded === 'slide'} expand={() => expand(expanded ? null : 'slide')}>
          <SlideViewer cut={frozen ?? cut} selected={selected} select={select} stain={stain} focus={focus}
            view={view} change={view => patch({view})} labels={labels} pickLabel={s => {setLabel(s);show('label')}}/>
          <SlideControls stain={stain} zoom={view.zoom} focus={focus} onStain={stain => patch({stain})}
            onZoom={zoom => patch({view:{ ...view,zoom }})} onFocus={focus => patch({focus})}/>
        </Panel>
      </div>
      <aside className="tip">
        <span className="bulb"><Lightbulb/></span>
        <div><h2>관찰 포인트</h2><p>{tip(state)}</p></div>
        <a href={item.url} target="_blank" rel="noreferrer">{item.url.includes('histologyguide') ? '실제 표본 보기' : '참고 자료 보기'}<ArrowUpRight/></a>
      </aside>
      <footer>교육용 시뮬레이션 · 실제 조직 표본과 차이가 있으며 진단에 사용할 수 없습니다.</footer>
    </main>
    {modal && <Dialog title={modal === 'label' ? label : titles[modal]} close={close}>
      {modal === 'guide' && <div className="guide-text">
        <h3>3D 조직 모델</h3>
        <p>드래그하거나 방향키로 모형을 돌려 보세요. 청록색 면이 조직을 자르는 위치입니다. 미세 움직임은 교육용 효과이며 실제 생체 운동을 재현하지 않습니다.</p>
        <h3>2D 슬라이드</h3>
        <p>절단 방향과 위치를 바꾸면 같은 조직의 단면이 달라집니다. 연결 버튼으로 단면을 고정하고, 드래그로 시야를 이동하세요. 배율과 눈금은 모형 기준입니다.</p>
        <h3>구조와 염색</h3>
        <p>어느 화면에서든 샘을 선택해 보세요. 구조 표시를 켜고 이름을 누르면 설명이 나옵니다. H&E와 PAS를 번갈아 보며 점액의 색을 비교하세요. 초점은 절단 위치를 유지한 채 깊이별 선명도만 바꿉니다.</p>
        <h3>관찰 기록</h3>
        <p>메모와 실습 설정은 이 브라우저에만 저장됩니다. 전체 화면이나 창을 닫으려면 Esc 키를 누르세요.</p>
      </div>}
      {modal === 'lessons' && <>
        <p>정상 대장 점막 모형에서 관찰할 구조를 선택하세요.</p>
        {lessons.map((l,i) => <button className="lesson" key={l.id} onClick={() => {set(preset(i));close()}}>
          <span className="code">{l.id}</span><b>{l.name}</b><span>{l.english}</span>{lesson === i ? <Check/> : <ChevronRight/>}
        </button>)}
      </>}
      {modal === 'save' && <>
        <h3>{item.name}</h3>
        <p>{(frozen ?? cut).angle}° · 위치 {(frozen ?? cut).position}% · {stain} · {view.zoom}× · 초점 {focus}</p>
        <textarea aria-label="관찰 메모" rows={4} placeholder="관찰한 내용을 기록해 보세요 (선택)" maxLength={600} value={memo} onChange={e => setMemo(e.target.value)}/>
        <div className="save-footer"><small>이 브라우저에만 저장됩니다.</small><button className="button primary" onClick={save}>저장</button></div>
      </>}
      {modal === 'history' && <>
        {!notes.length && <div className="empty"><Bookmark/><h3>아직 저장한 관찰이 없습니다.</h3><p>실습실에서 관찰 저장을 눌러 기록을 남겨 보세요.</p></div>}
        {notes.map(note => <div className="note" key={note.time}>
          <button onClick={() => {set(note.state);close()}}>
            <b>{lessons[note.state.lesson].name} · {note.state.stain} · {note.state.view.zoom}×</b>
            {note.memo && <p>{note.memo}</p>}
            <small>{new Date(note.time).toLocaleString('ko-KR')}</small>
          </button>
          <button className="icon-button" aria-label="기록 삭제" onClick={() => {
            if (confirm('이 관찰 기록을 삭제할까요?')) write(notes.filter(n => n !== note))
          }}><Trash2/></button>
        </div>)}
      </>}
      {modal === 'label' && <>
        <p>{findings[label]}</p>
        <a target="_blank" rel="noreferrer" className="reference" href={label === '점액' ? lessons[2].url : lessons[1].url}>
          {label === '점액' ? '대장 점액 염색 비교 논문' : 'Human Protein Atlas · 대장'}<ArrowUpRight/>
        </a>
      </>}
      {error && <p role="alert">브라우저 저장 공간을 사용할 수 없습니다. 저장 권한과 여유 공간을 확인하세요.</p>}
    </Dialog>}
    {toast && <div role="status" className="toast"><Check/>{toast}</div>}
  </div>
}

createRoot(document.getElementById('root')!).render(<App/>)
