import {memo,useEffect,useMemo,useRef,useState} from 'react'
import {ArrowUpRight,Box,ChevronRight,Columns2,Focus,Layers,Maximize,Microscope,Minus,MousePointer2,Plus,RotateCcw,Scan,Search,Slice,X} from 'lucide-react'
import type {ScanKey} from '../wsi'
import {begin,constrain,fields,poseHash,slidesFor,slideName,type SlidePose} from '../studio/optics'
import Stage,{original,type StageRef} from '../studio/Stage'
import '../studio/studio.css'
import {gross} from './atlas'
import {units,type UnitRecord,type UnitPart} from './unitIndex'
import {UnitView,swatch,type PlateRef} from './UnitView'
import './units.css'

type Open=(id:ScanKey,view?:string)=>void
type Props={unit:UnitRecord;start?:string;link:(id:string)=>void;openSlide:Open;go:(code:string)=>void}
const natural=(v:string)=>v.toLowerCase().replace(/[\s._-]+/g,'').replaceAll('선','샘').replaceAll('배상세포','술잔세포')
  .replaceAll('사구체상피세포','족세포').replaceAll('알파','α').replaceAll('베타','β').replaceAll('델타','δ')
const none=()=>{}
const colors=(part:UnitPart)=>({background:swatch(part.id)})

export function UnitOptions({unit,select}:{unit:UnitRecord;select:(code:string)=>void}){
  return <select aria-label="조직 단위 선택" value={unit.key} onChange={e=>select('unit/'+e.target.value)}>
    {Array.from(new Set(units.map(u=>u.organ))).map(id=><optgroup label={gross(id).name} key={id}>
      {units.filter(u=>u.organ===id).map(u=><option key={u.key} value={u.key}>{u.ko}　{u.en}</option>)}
    </optgroup>)}
  </select>
}

// The illustration and the specimen are different sources. Keep all gestures
// and spatial calibration independent. Preserve the slide position on exit.
const Companion=memo(function Companion({organ,openSlide,hide}:{organ:ScanKey;openSlide:Open;hide:()=>void}){
  const [view,set]=useState<SlidePose>(()=>begin(organ))
  const cam=useRef<StageRef>(null)
  const choices=slidesFor(organ)
  const zoom=(n:number)=>set(constrain({...view,k:view.k*n}))
  return <div className="hu-reference">
    <div className="ha-tools">
      <select aria-label="비교할 H&E" value={view.key} onChange={e=>set(begin(e.target.value as ScanKey))}>
        {choices.map(id=><option value={id} key={id}>{slideName(id)} · H&E</option>)}
      </select>
      <button title="표본 축소" onClick={()=>zoom(1.3)}><Minus/></button>
      <button title="표본 확대" onClick={()=>zoom(.77)}><Plus/></button>
      <button title="이 시야를 슬라이드 뷰어에서 열기" onClick={()=>openSlide(view.key,poseHash(view))}><Maximize/></button>
      <button title="비교 닫기" onClick={hide}><X/></button>
    </div>
    <Stage key={view.key} ref={cam} view={view} idx={0} active={true} dual={false} lock={false} masked={false} map={false} bar
      activate={none} update={set} onClose={hide} tool="pan" ink="#145ba3" marks={[]} selected="" visible={false}
      commit={none} select={none} report={none} pointer={none} adjust={original}/>
    <div className="hu-points">{fields(view.key).map((p,i)=>
      <button key={i} title={p.note} onClick={()=>set(begin(view.key,i))}>{p.title}</button>)}
      <span>독립 표본 · 위치 연동 없음</span></div>
  </div>
})

export default function UnitDesk({unit,start,link,openSlide,go}:Props){
  const model=gross(unit.organ)
  const [side,showSide]=useState<'parts'|'main'|'section'>('main')
  const [choice,choose]=useState(Number(start)||0),[hover,identify]=useState(0)
  const [colored,paint]=useState(true),[zoom,scale]=useState(100),[compare,pair]=useState(false)
  const [query,search]=useState(''),[target,ask]=useState(0),[guess,answer]=useState<number|null>(null)
  const plate=useRef<PlateRef>(null),current=useRef<HTMLDivElement>(null)
  const here=unit.parts.find(p=>p.id===choice),active=unit.parts.find(p=>p.id===hover)??here
  const other=units.filter(u=>u!==unit&&u.organ===unit.organ)
  const q=natural(query),items=useMemo(()=>unit.parts.filter(p=>natural(p.ko+p.en+p.code).includes(q)),[unit,q])
  const also=useMemo(()=>q?units.filter(u=>u!==unit).flatMap(u=>{
    const label=natural(u.ko+u.en+gross(u.organ).name).includes(q)
    const ids=u.parts.filter(p=>natural(p.ko+p.en+p.code).includes(q))
    return label?[{u,p:undefined as UnitPart|undefined}]:ids.map(p=>({u,p}))
  }):[],[unit,q])
  const correct=unit.parts.find(p=>p.id===target)
  const picked=unit.parts.find(p=>p.id===guess)
  function reset(){
    choose(0);answer(null);ask(0);search('');identify(0);plate.current?.reset()
  }
  function quiz(){
    const valid=unit.parts.filter(p=>p.id!==target)
    const next=valid[Math.floor(Math.random()*valid.length)]
    reset();ask(next.id);showSide('main')
  }
  function select(id:number,center=false){
    const p=unit.parts.find(r=>r.id===id)
    if(!p){choose(0);return}
    choose(id);identify(0)
    if(center)plate.current?.focus(p)
    showSide('main')
  }
  function found(id:number){
    if(target){
      if(id){answer(id);choose(id)}
      return
    }
    select(id===choice?0:id)
  }
  useEffect(()=>{if(choice&&!target)current.current?.scrollIntoView({block:'nearest'})},[choice,target])
  const caption=correct?(guess===target?'정답입니다.':picked?'선택한 곳은 '+picked.ko+'입니다. 다시 찾아보세요.':correct.ko+' 위치를 클릭하세요.'):
    active?active.ko+'　'+active.en:'휠 확대 · 드래그 이동 · 클릭으로 세포 확인'
  return <div className={'ha-work hu-work ha-mode-'+side+(compare?' hu-paired':'')} data-unit={unit.key}>
    <aside className="ha-parts">
      <div className="ha-head"><b>세포 및 구조</b><span>{items.length} / {unit.parts.length}</span>
        <button title="선택 취소" onClick={reset}><RotateCcw/>초기화</button></div>
      {!correct&&<label className="ha-filter"><Search/><input type="search" placeholder="모든 도해에서 세포명, CL 검색" value={query}
        onChange={e=>search(e.target.value)} aria-label="도해 용어 검색"/></label>}
      {correct?<div className="ha-card"><b>{correct.ko}</b><small>{correct.en}</small>
        <p>휠로 확대하고 해당 세포가 있는 곳을 직접 눌러 보세요.</p>
        <button onClick={()=>{select(correct.id,true);ask(0)}}>위치 확인 후 마치기</button>
        <button onClick={reset}>연습 마치기</button></div>:
      <div className="ha-list">
        {items.map(p=><div key={p.id} ref={choice===p.id?current:null} className={'ha-row'+(choice===p.id?' active':'')+(hover===p.id?' ho':'')}>
          <button aria-pressed={choice===p.id} onClick={()=>select(choice===p.id?0:p.id)}>
            <i style={colors(p)}/><span><b>{p.ko}</b><small>{p.en}</small></span>
          </button>
          <button onClick={()=>select(p.id,true)} title={p.ko+' 위치 확대'}><Focus/></button>
        </div>)}
        {!items.length&&<p className="ha-note">현재 도해에 해당 용어가 없습니다.</p>}
        {!!also.length&&<div className="ha-head"><b>다른 도해에서</b><span>{also.length}</span></div>}
        {also.map(({u,p})=><div className="ha-row" key={u.key+'/'+p?.id}>
          <button onClick={()=>link('unit/'+u.key+(p?'/'+p.id:''))}><span>
            <b>{p?.ko??u.ko}</b><small>{p?u.ko:u.en}</small></span><ChevronRight/></button></div>)}
      </div>}
      {!correct&&<div className="ha-card">
        {here?<><b>{here.ko}</b><small>{here.en}</small>
          {here.code&&<a href={'https://purl.obolibrary.org/obo/'+here.code.replace(':','_')} target="_blank" rel="noreferrer">{here.code}<ArrowUpRight/></a>}
          <button onClick={()=>select(here.id,true)}><Focus/>한 곳 확대</button></>:
          <p>목록에서 같은 종류의 세포를 모두 표시합니다. 위치 아이콘으로 한 곳을 확대하세요.</p>}
        <button onClick={quiz}><MousePointer2/>위치 찾기 연습</button>
      </div>}
    </aside>
    <div className="ha-stage">
      <div className="ha-tools">
        <button title="도해 맞춤" onClick={()=>plate.current?.reset()}><Scan/></button>
        <button title="도해 축소" onClick={()=>plate.current?.zoom(.75)}><Minus/></button>
        <span>{zoom}%</span>
        <button title="도해 확대" onClick={()=>plate.current?.zoom(1.333)}><Plus/></button>
        <i/><button title="도해의 구조별 색상" disabled={!!correct} aria-pressed={!correct&&colored} onClick={()=>paint(!colored)}><Layers/>구조색</button>
        {model.id==='kidney'&&<button onClick={()=>link('barrier')}><Microscope/>여과장벽 · 생쥐 EM<ChevronRight/></button>}
        {model.scan&&<button title="같은 장기의 실제 표본과 나란히 보기" aria-pressed={compare} onClick={()=>pair(!compare)}><Columns2/>H&E 비교</button>}
      </div>
      <div className="hu-scene">
        <UnitView ref={plate} unit={unit} selected={choice} colored={!correct&&colored} pick={found} hover={identify} scale={scale}/>
        {compare&&model.scan&&<Companion organ={model.scan} openSlide={openSlide} hide={()=>pair(false)}/>}
      </div>
      <div className={'ha-hint hu-caption'+(correct?' testing':'')}>
        <span role="status">{caption}</span>
        {correct&&<><button onClick={quiz}>다음</button><button onClick={reset}>마침</button></>}
      </div>
    </div>
    <aside className="ha-inspect">
      <div className="ha-head"><b>{unit.ko}</b></div>
      <div className="hu-reading">
        <small>{unit.en}</small><b>정상 구조</b><p>{unit.training}</p><b>판독 포인트</b><p>{unit.clinic}</p>
        <small>HuBMAP HRA 공개 도해에 한글 설명과 선택 기능을 더했습니다. 실제 조직의 세포 비율이나 염색 강도를 나타내지 않습니다.</small>
      </div>
      <div className="ha-head"><b>이어서 보기</b></div>
      <div className="ha-actions">
        <button onClick={()=>link(model.id)}><Box/>{model.name} 3D<ChevronRight/></button>
        {model.id==='kidney'&&<button onClick={()=>link('barrier')}><Microscope/>여과장벽 · 생쥐 EM<ChevronRight/></button>}
        {model.scan&&<button onClick={()=>openSlide(model.scan!)}><Microscope/>전장 슬라이드<ChevronRight/></button>}
        <button onClick={()=>go(model.topic)}><Slice/>{model.topic}　조직 실습<ChevronRight/></button>
        {other.map(u=><button key={u.key} onClick={()=>link('unit/'+u.key)}><Layers/>{u.ko}<ChevronRight/></button>)}
      </div>
    </aside>
    <div className="ha-switch">{(['parts','main','section'] as const).map((s,i)=>
      <button key={s} onClick={()=>showSide(s)} aria-pressed={side===s}>{['세포 목록','조직 도해','판독 포인트'][i]}</button>)}</div>
  </div>
}
