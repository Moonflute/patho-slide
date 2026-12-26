import {StepSlot} from '../tour/context'
import {lazy,Suspense,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {ArrowUpRight,Box,ChevronDown,ChevronLeft,ChevronRight,Columns2,Eye,EyeOff,Focus,Grid2X2,Layers,Maximize,Microscope,Minus,MousePointer2,Pause,Play,Plus,RotateCcw,Scan,Search,Slice,Tags,Undo2,X} from 'lucide-react'
import type {MeshData,Pose} from '../sculptGL'
import type {ScanKey} from '../wsi'
import {AnatomyView,basePlane,initial,opening,type CameraRef,type Flags,type Plane} from './AnatomyView'
import {CutFace,SectionMap,useRegistered,useSection,useShapes} from './Section'
import {origin,isBloodVessel,isLymphVessel,disclaimer,associated,gross,groups,modelSource,organs3d,poster,type Anatomy} from './atlas'
import {scope,facing,seesCut,through} from './framing'
import {guides,guideView} from './guides'
import {grossTitle} from './route'
import UnitDesk,{UnitOptions} from './UnitDesk'
import {units,unitFor} from './unitIndex'
import {useStudy} from './useStudy'
import './anatomy.css'
import {cellFields,cellField} from './cellLinks'
import {getSet,isColon} from '../serial/library'
import {StudyNav} from '../sections/StudyNav'
import {describe,tissueFor,tissueTitle,series as studies} from '../sections/directory'
import {cryptFor,cryptTitle} from '../crypt/directory'
import {sampleFor,plexusTitle} from '../plexus/directory'
const PlexusDesk=lazy(()=>import('../plexus/PlexusDesk'))
const CryptDesk=lazy(()=>import('../crypt/CryptDesk'))
const TissueDesk=lazy(()=>import('../sections/TissueDesk'))
const Barrier=lazy(()=>import('../barrier/Barrier'))
const SerialDesk=lazy(()=>import('../serial/SerialDesk'))
const EMDesk=lazy(()=>import('./EMDesk'))
const MultiPlanar=lazy(()=>import('./MultiPlanar'))

type Props={path:string;close:()=>void;link:(id:string)=>void;openSlide:(key:ScanKey,view?:string)=>void;go:(code:string)=>void}
const cameras:[string,number,number][]=[
  ['앞',0,0],['뒤',Math.PI,0],['왼쪽',Math.PI/2,0],['오른쪽',-Math.PI/2,0],['위',0,Math.PI/2],['아래',0,-Math.PI/2]
]
const axes=['시상','가로','관상']
const normalize=(s:string)=>s.toLowerCase().replaceAll('선','샘').replace(/[\s\-.]/g,'')
  .replaceAll('콩팥','신장').replaceAll('이자','췌장').replaceAll('허파','폐').replaceAll('유샘','유방')
function Options({id,select}:{id:string;select:(s:string)=>void}){
  return <select aria-label="장기 선택" value={id} onChange={e=>select(e.target.value)}>
    {groups.map(group=><optgroup label={group} key={group}>
      {organs3d.filter(o=>o.section===group).map(o=><option key={o.id} value={o.id}>{o.name}　{o.english}</option>)}
    </optgroup>)}
  </select>
}
function Shelf({close,select,plates=false,entry=false}:{plates?:boolean;entry?:boolean;close:()=>void;select:(id:string)=>void}){
  const [query,search]=useState('')
  const [section,group]=useState('')
  const q=normalize(query)
  const entries=plates?units.map(u=>({...gross(u.organ),id:'unit/'+u.key,english:u.en,name:u.ko,parts:u.parts.map(p=>({...p,label:p.en}))})):organs3d
  const items=entries.filter(o=>(!section||o.section===section)&&
    normalize([o.name,o.english,o.id,o.section,o.topic,...o.parts.flatMap(p=>[p.ko,p.label,p.code])].join(' ')).includes(q))
  return <div className="ha-shelf">
    <div className="ha-catalog-head">
      <button onClick={close}><ChevronLeft/>{entry?'돌아가기':'모형으로'}</button>
      <label><Search/><input type="search" value={query} onChange={e=>search(e.target.value)} placeholder={plates?'조직, 세포명, CL 검색':'장기, 구조명, UBERON 검색'} aria-label="장기와 구조 검색"/></label>
      <select value={section} onChange={e=>group(e.target.value)} aria-label="계통 필터"><option value="">전체 계통</option>{groups.filter(g=>entries.some(o=>o.section===g)).map(g=><option key={g}>{g}</option>)}</select>
      <span role="status">{plates?'조직 도해':'장기 해부'}　{items.length} / {entries.length}</span></div>
    {!plates&&!section&&!q&&<nav className="ha-specimens" aria-label="인체 조직 3D 바로가기">
      <b>실제 조직 3D</b>
      <button onClick={()=>select('crypt/straight')} title="대장샘 · 논문 회전 영상과 광학 단면"><Microscope/>대장샘</button>
      <button onClick={()=>select('plexus/donor')} title="소아 결장 · 근층간신경총과 히르슈스프룽병"><Microscope/>신경총</button>
      {studies.map(s=><button key={s.id} onClick={()=>select('tissue/'+s.id)} title={s.name+' · '+s.method}>
        <Microscope/>{s.short}<span> · {s.method}</span>
      </button>)}
    </nav>}
    <div key={section+'-'+q} className={'ha-grid'+(plates?' hu-grid':'')}>
      {items.map(o=><button key={o.id} onClick={()=>select(o.id)}>
        <img loading="lazy" src={plates?'./specimens/guide-'+o.id.slice(5)+'.webp':poster(o.id)} alt=""/><b>{o.name}</b><span>{o.english}</span><span>{plates?'HRA 도해':o.source.startsWith('ct-')?'CT 자동 분할':o.source.startsWith('bp-')?'BodyParts3D':'HRA'} · 구조 {o.parts.length}</span>
      </button>)}
      {!items.length&&<p>일치하는 장기나 구조가 없습니다.</p>}
    </div>
  </div>
}

function Gross({model,go,openSlide,link,position}:{model:Anatomy;position:number}&Pick<Props,'go'|'openSlide'|'link'>){
  const material=tissueFor(model.id)
  const [flags,change]=useState<Flags>(()=>opening(model)),[mesh,data]=useState<MeshData>(),[pose,track]=useState<Pose>()
  const [side,showSide]=useState<'parts'|'section'|'main'>('main'),[query,search]=useState('')
  const [auto,play]=useState(false),[partQuiz,quiz]=useState(false),[guess,answer]=useState(0)
  const [answerId,secret]=useState(0)
  const plan=guides[model.id],guide=plan[position-1]
  const bounds=useMemo(()=>mesh?scope(mesh):undefined,[mesh])
  const cam=useRef<CameraRef>(null),current=useRef<HTMLDivElement>(null)
  const {choice,focus,hidden,names,plane,clip,atlas}=flags
  const part=model.parts[choice-1]
  const [preset,windowing]=useState(-1)
  const [pin,center]=useState<{zoom:number;pivot:[number,number,number]}>()
  const study=useStudy(model.id==='lung-ct'&&preset>=0?'chest':undefined)
  const slice=useSection(mesh,plane,study.ready?.data,model,flags,preset)
  const {axis:drawAxis,angle:drawAngle,cut:drawDepth}=slice??{axis:plane.axis,angle:plane.angle,cut:plane.depth}
  const display=useMemo(()=>({choice,focus,hidden,names,clip,atlas,
    plane:{axis:drawAxis,angle:drawAngle,depth:drawDepth,reverse:plane.reverse}}),
    [choice,focus,hidden,names,clip,atlas,drawAxis,drawAngle,drawDepth,plane.reverse])
  const image=useRegistered(slice,preset)
  const items=useShapes(slice,display)
  const selected=useMemo(()=>model.parts.filter(p=>normalize(p.ko+p.label+p.code).includes(normalize(query))),[model,query])
  const update=(v:Partial<Flags>)=>change(old=>({...old,...v}))
  function face(p:Plane,exact=false){
    const view=cam.current?.get()
    play(false)
    if(view)cam.current?.pose({...view,...facing(p,exact),x:0,y:0})
  }
  function cut(options:Partial<Plane>){
    const next={...plane,...options}
    const view=cam.current?.get()
    if(view&&(options.reverse!==undefined||options.axis!==undefined||!seesCut(view,next)))face(next)
    play(false)
    update({clip:true,plane:next})
  }
  function toggleCut(){if(clip)update({clip:false});else cut({})}
  function zoomTo(id:number,neighbors=false){
    const view=cam.current?.get()
    if(bounds&&view){
      const {zoom,pivot}=bounds([id],true)
      cam.current?.pose({...view,pivot,zoom:neighbors?Math.max(1,zoom/3.5):zoom,x:0,y:0})
    }
    play(false);showSide('main')
  }
  function quizContext(){
    zoomTo(answerId,focus);showSide('parts')
    update({focus:!focus,names:focus,clip:false})
  }
  function cutThrough(id:number){
    if(!bounds||!mesh||!cam.current)return
    const location=bounds([id],true)
    const depth=through(mesh,id,plane,location.pivot)
    const next={...plane,depth}
    cam.current.pose({...location,...facing(next),x:0,y:0})
    play(false);center(location);showSide('main')
    update({clip:true,plane:next})
  }
  function layers(ids:number[]){
    play(false);center(undefined);showSide('main')
    const view=cam.current?.get()
    if(view)cam.current?.pose({...view,pivot:undefined,zoom:1,x:0,y:0})
    update({hidden:ids,focus:false,choice:0})
  }
  function selectView(next:number){
    if(next===position)return
    link(model.id+(next?'/'+next:''))
  }
  const applied=useRef(0)
  useLayoutEffect(()=>{
    if(!bounds||applied.current===position)return
    applied.current=position
    center(undefined);showSide('main')
    if(!guide){reset();return}
    const {pose,plane,hidden}=guideView(model,guide,bounds,opening(model).hidden)
    windowing(guide.window??-1);play(false);quiz(false);answer(0);search('')
    cam.current?.pose(pose)
    change({...initial,names,hidden,plane,clip:!!guide.cut,atlas:!!guide.atlas})
  },[bounds,guide,model,position])
  function pick(id:number){
    if(partQuiz){
      if(id&&!guess)answer(id)
      return
    }
    if(focus){if(id&&id!==choice)zoomTo(id);else{cam.current?.home();center(undefined)}}
    update({choice:id===choice?0:id,hidden:hidden.filter(x=>x!==id),focus:!!id&&id!==choice&&focus})
  }
  function reset(){
    if(guide){selectView(0);return}
    center(undefined);windowing(-1);change(opening(model));play(false);quiz(false);answer(0);search('');showSide('main');cam.current?.home()
  }
  function isolate(id:number){
    if(focus&&id===choice)cam.current?.home();else zoomTo(id)
    center(undefined);showSide('main')
    update({choice:id,focus:!(choice===id&&focus),hidden:hidden.filter(n=>n!==id),clip:false})
  }
  function hide(id:number){
    const already=hidden.includes(id)
    const next=already?hidden.filter(x=>x!==id):[...hidden,id]
    if(next.length===model.parts.length)return
    if(focus||!already&&id===choice){cam.current?.home();center(undefined)}
    update({hidden:next,choice:!already&&id===choice?0:choice,focus:false})
  }
  function start(){
    let id=1+Math.floor(Math.random()*model.parts.length)
    if(id===answerId)id=id%model.parts.length+1
    const neighbors=model.id==='spinal-cord'
    center(undefined);zoomTo(id,neighbors);windowing(-1);secret(id);quiz(true);answer(0)
    change({...initial,choice:id,focus:!neighbors,names:neighbors});search('');showSide('parts')
  }
  useEffect(()=>{if(choice&&!partQuiz)current.current?.scrollIntoView({block:'nearest'})},[choice,partQuiz])
  useEffect(()=>{
    if(!auto)return
    let raf=0,t=0
    const run=(now:number)=>{
      if(t&&now-t<28){raf=requestAnimationFrame(run);return}
      if(t)cam.current?.turn(Math.min(now-t,80)*.00052)
      t=now;raf=requestAnimationFrame(run)
    }
    raf=requestAnimationFrame(run)
    return ()=>cancelAnimationFrame(raf)
  },[auto])
  const lymph=model.id==='lymph-node'
  const vessels=model.parts.filter(lymph?isLymphVessel:isBloodVessel).map(p=>p.index)
  const layer=lymph?'림프관':'혈관'
  const noVessels=hidden.length===vessels.length&&vessels.every(n=>hidden.includes(n))
  const vascularOnly=!!vessels.length&&!!hidden.length&&model.parts.every(p=>vessels.includes(p.index)!==hidden.includes(p.index))
  const maxDepth=Math.max(.025,Math.abs((model.size[plane.axis]*Math.cos(plane.angle*Math.PI/180)+
    model.size[plane.axis===2?0:2]*Math.abs(Math.sin(plane.angle*Math.PI/180)))/(2*model.mm)))
  const unit=plane.depth*model.mm
  // Some organs have over a hundred labels. Depth and camera updates do
  // not change any of the row controls or their callbacks.
  const rows=useMemo(()=><div className="ha-list">
        {selected.map(p=>{
          const absent=hidden.includes(p.index)
          return <div className={'ha-row'+((!partQuiz||!!guess)&&p.index===choice?' active':'')+(absent?' blank':'')} key={p.index} ref={p.index===choice?current:null}>
            <button onClick={()=>pick(p.index)} aria-pressed={(!partQuiz||!!guess)&&choice===p.index} disabled={partQuiz&&!!guess}>
              <i style={{background:partQuiz&&!guess?'var(--heavy)':'#'+p.color}}/><span><b>{p.ko}</b><small>{p.label}</small></span>
            </button>
            {!partQuiz&&<><button title={absent?p.ko+' 표시':p.ko+' 숨기기'} disabled={!absent&&hidden.length===model.parts.length-1} onClick={()=>hide(p.index)}>
              {absent?<EyeOff/>:<Eye/>}</button>
              <button title={p.ko+'만 보기'} aria-pressed={focus&&choice===p.index} onClick={()=>isolate(p.index)}><Focus/></button></>}
          </div>
        })}
        {!selected.length&&<p className="ha-note">일치하는 구조가 없습니다.</p>}
      </div>,[model,selected,hidden,focus,choice,partQuiz,guess,bounds])
  return <div className={'ha-work ha-mode-'+side+(partQuiz?' ha-quiz':'')}>
    <aside className="ha-parts">
      <div className="ha-head"><b>해부 구조</b><span>{selected.length} / {model.parts.length}</span>
        <button aria-label="모든 구조 표시" onClick={()=>layers([])} disabled={partQuiz||!hidden.length&&!focus}><Undo2/>모두 표시</button></div>
      <label className="ha-filter"><Search/><input aria-label="구조 검색" type="search" placeholder="구조명, 용어 코드" value={query} onChange={e=>search(e.target.value)}/></label>
      {!!vessels.length&&vessels.length<model.parts.length&&!partQuiz&&<div className="ha-layer">
        <button aria-pressed={vascularOnly} onClick={()=>layers(vascularOnly?[]:model.parts.filter(p=>!vessels.includes(p.index)).map(p=>p.index))}>{layer}만 보기</button>
        <button aria-pressed={noVessels} onClick={()=>layers(noVessels?[]:vessels)}>{layer} 숨김</button>
      </div>}
      {rows}
      {partQuiz?<div className="ha-challenge">
        <strong role="status">{guess?(guess===answerId?'맞았습니다.':'다시 관찰해 보세요.'):'표시된 구조는 무엇인가요?'}</strong>
        <p>{guess?'정답은 '+model.parts[answerId-1].ko+'입니다.':'모형을 돌려가며 확인하고 목록에서 구조를 고르세요.'}</p>
        <button onClick={start}>다음 구조</button><button onClick={reset}>연습 마치기</button>
      </div>:<div className="ha-card">
        {part?<><b>{part.ko}</b><small>{part.label}</small>
          {part.code&&<a target="_blank" rel="noreferrer" href={part.code.startsWith('FMA:')?'https://identifiers.org/fma:'+part.code.split(':')[1]:'https://purl.obolibrary.org/obo/'+part.code.replace(':','_')}>{part.code}<ArrowUpRight/></a>}
          <button disabled={!bounds} onClick={()=>zoomTo(choice)}><Maximize/>선택 구조 중심으로</button>
          <button disabled={!bounds} onClick={()=>cutThrough(choice)}><Slice/>선택한 구조 절단</button>
          <button onClick={()=>isolate(choice)}><Focus/>{focus?'다른 구조도 보기':'이 구조만 보기'}</button></>:<>
          <b>{guide?.title??model.name}</b><small>{model.english}</small><p>{guide?.tip??model.task}</p></>}
        {model.parts.length>1&&<button disabled={!bounds} onClick={start}><MousePointer2/>구조 맞히기</button>}
      </div>}
    </aside>
    <div className="ha-stage">
      <div className="ha-tools">
        <button title="기본 방향으로 초기화" onClick={reset}><RotateCcw/></button>
        <button title="모형 축소" onClick={()=>cam.current?.zoom(.8)}><Minus/></button>
        <span>{Math.round((pose?.zoom??1)*100)}%</span>
        <button title="모형 확대" onClick={()=>cam.current?.zoom(1.25)}><Plus/></button>
        <i/><button title="자동 회전" aria-pressed={auto} onClick={()=>play(!auto)}>{auto?<Pause/>:<Play/>}</button>
        {partQuiz?<button title="주변 구조도 표시" aria-pressed={!focus} onClick={quizContext}><Tags/>주변 구조</button>:
          <button title="구조 라벨" aria-pressed={names} onClick={()=>update({names:!names})}><Tags/>명칭</button>}
        {!partQuiz&&<button title="구조별 색" aria-pressed={atlas} onClick={()=>update({atlas:!atlas})}><Layers/>구조색</button>}
        <button title="절단면 표시" aria-pressed={clip} onClick={toggleCut}><Slice/>절단</button>
        <div className="ha-positions">
          <button title="이전 관찰 위치" disabled={!bounds||!guide||partQuiz} onClick={()=>selectView(position-1)}><ChevronLeft/></button>
          <select aria-label="장기별 관찰 위치" value={guide?position:0} disabled={!bounds||partQuiz} onChange={e=>selectView(+e.target.value)}>
            <option value={0}>관찰 위치 · {plan.length}곳</option>
            {plan.map((g,i)=><option value={i+1} key={g.title}>{g.title}</option>)}
          </select>
          <button title="다음 관찰 위치" disabled={!bounds||position>=plan.length||partQuiz} onClick={()=>selectView(position+1)}><ChevronRight/></button>
        </div>
      </div>
      <div className="ha-viewport" onPointerDown={()=>play(false)}>
        <AnatomyView ref={cam} model={model} flags={display} blind={partQuiz&&!guess} onData={data} onPose={track}
          cap={clip&&<CutFace image={image} flags={display} model={model} slice={slice} items={items}/>} onPick={partQuiz?()=>{}:pick}/>
        <div className="ha-caption"><b>{partQuiz?'금색 구조 맞히기':part?.ko||model.name}</b>
          {!partQuiz&&<span>{part?.label||model.english}</span>}
          {partQuiz&&guess>0&&<span>{guess===answerId?'정답':'정답은 '+model.parts[answerId-1].ko}</span>}
        </div>
        <div className="ha-directions">
          {cameras.map(([s,y,p])=><button key={s} onClick={()=>{play(false);cam.current?.look(y,p)}}>{s}</button>)}
        </div>
      </div>
      <div className="ha-hint">드래그 회전　·　Shift + 드래그 이동　·　휠 확대　·　클릭 선택</div>
    </div>
    <aside className="ha-inspect">
      <div className="ha-head"><b><Slice/>절단면</b>
        <button title="절단 설정 초기화" onClick={()=>{center(undefined);update({plane:basePlane,clip:false})}}><RotateCcw/>초기화</button></div>
      <div className="ha-section">
        <div className="ha-axes">{axes.map((a,i)=><button key={a} aria-pressed={plane.axis===i} onClick={()=>cut({axis:i,angle:0,depth:0,reverse:i===1})}>{a}면</button>)}</div>
        {model.id==='lung-ct'&&!partQuiz&&<>
          <div className="ha-axes ha-ct">{['모식도','폐 창','종격동 창'].map((a,i)=><button key={a}
            aria-pressed={preset===i-1} onClick={()=>windowing(i-1)}>{a}</button>)}</div>
          {preset>=0&&study.error&&<button onClick={study.retry}>CT 다시 불러오기</button>}
          {preset>=0&&!study.error&&!study.ready&&<div>CT {Math.round(study.progress*100)}%</div>}
        </>}
        <SectionMap key={position+'-'+plane.axis} pin={pin} exam={partQuiz} image={image} flags={display} model={model} slice={slice} items={items} onPick={partQuiz?()=>{}:pick}/>
        <div className="ha-track"><label>깊이 <output>{unit.toFixed(1)} mm</output></label>
          <input type="range" aria-label="장기 절단 깊이" min={-maxDepth} max={maxDepth} step={maxDepth/200} value={plane.depth} onChange={e=>cut({depth:+e.target.value})}/></div>
        <div className="ha-track"><label>기울기 <output>{plane.angle}°</output></label>
          <input type="range" aria-label="장기 절단 기울기" min="-89" max="89" step="1" value={plane.angle} onChange={e=>cut({angle:+e.target.value,depth:0})}/></div>
        <div className="ha-apply"><button aria-pressed={clip} onClick={toggleCut}><Slice/>3D에 적용</button>
          <button onClick={()=>cut({reverse:!plane.reverse})} aria-pressed={plane.reverse}>반대쪽 보기</button></div>
        {clip&&<button className="ha-sight" onClick={()=>face(plane,true)}><Focus/>절단면 정면으로</button>}
        <p>{image?'CT를 절단면에 맞춰 보간했습니다. 색 선은 평활화한 자동 분할 경계입니다.':'깊이는 중심에서 잰 값입니다. 닫힌 면의 색과 질감은 학습용이며 열린 경계는 선으로 표시합니다.'}</p>
      </div>
      <div className="ha-head"><b><Microscope/>관련 실습</b></div>
      <div className="ha-actions">
        {(model.id==='large-intestine'||model.id==='pancreas')&&<button onClick={()=>link('series/'+(model.id==='pancreas'?'pancreas':'colon'))}><Columns2/>연속 절편 · 광학현미경<ChevronRight/></button>}
        {model.id==='large-intestine'&&<button onClick={()=>link('crypt/straight')}><Microscope/>대장샘 3D · 샘염과 샘농양<ChevronRight/></button>}
        {model.id==='large-intestine'&&<button onClick={()=>link('plexus/donor')}><Microscope/>신경총 3D · 히르슈스프룽병<ChevronRight/></button>}
        {material&&<button onClick={()=>link('tissue/'+material.id)}><Microscope/>{material.name} · 실제 조직 3D<ChevronRight/></button>}
        {model.id==='kidney'&&<button onClick={()=>link('barrier')}><Microscope/>사구체 여과장벽 · 전자현미경<ChevronRight/></button>}
        {model.id==='lung-ct'&&<button onClick={()=>link('volume/chest')}><Scan/>흉부 CT · 연속 단면<ChevronRight/></button>}
        {model.id==='lymph-node'&&<button onClick={()=>go('panel')}><Microscope/>림프종 염색 비교<ChevronRight/></button>}
        {model.id==='brain'&&<button onClick={()=>link('volume/brain')}><Scan/>기증 뇌 HiP-CT · 연속 단면<ChevronRight/></button>}
        {unitFor(model.id)&&<button onClick={()=>link('unit/'+model.id)}><Layers/>조직 단위 탐색<ChevronRight/></button>}
        {model.scan&&<button onClick={()=>openSlide(model.scan!)}><img src={'./wsi/'+model.scan+'/0/0/0.webp'} alt=""/>전장 슬라이드<ChevronRight/></button>}
        <button onClick={()=>go(model.topic)}><Slice/>{model.topic}　조직 실습<ChevronRight/></button>
        {associated[model.id]?.map(id=><button key={id} onClick={()=>link(id)}><Box/>{gross(id).name}<ChevronRight/></button>)}
      </div>
    </aside>
    <div className="ha-switch">{(['parts','main','section'] as const).map((s,i)=>
      <button key={s} onClick={()=>showSide(s)} aria-pressed={side===s}>{['구조 목록','3D 모형','절단면'][i]}</button>)}</div>
  </div>
}

export default function HumanAtlas(props:Props){
  const {path,close,link}=props
  const [id,slug,start]=path.split('/')
  const series=id==='series'?getSet(slug):undefined
  const cell=id==='cell'||id==='cells'?cellField(slug):undefined
  const unit=id==='unit'?(unitFor(slug)??units[0]):undefined
  const barrier=id==='barrier'
  const plexus=id==='plexus'?sampleFor(slug):undefined
  const plexusPart=start?.split('-')[0]
  const plexusLabel=plexusPart==='biopsy'?'직장 생검':plexusPart==='wall'?'근육층 비교':plexusPart==='compare'?'전체 시야 비교':plexus?.label
  const crypt=id==='crypt'?cryptFor(slug):undefined
  const tissue=id==='tissue'?describe(slug):undefined
  const staining=tissue?.id==='acinus'&&start?.split('-')[0]==='stains'
  const plates=id==='units',volume=id==='volume',chest=slug!=='brain'
  const model=gross(crypt||plexus?'large-intestine':tissue?tissue.organ:barrier?'kidney':series?(isColon(series.id)?'large-intestine':'pancreas'):volume?(chest?'lung-ct':'brain'):unit?.organ??(id==='list'||plates?slug:id))
  const ref=useRef<HTMLDialogElement>(null)
  const list=id==='list'||plates
  useEffect(()=>{
    const previous=document.title
    document.title=(plexus?plexusLabel+' · '+plexusTitle:crypt?crypt.name+' · '+cryptTitle:staining?'췌장 코어 · H&E, 인슐린, Ki-67':tissue?tissue.name+' · '+tissueTitle:barrier?'사구체 여과장벽 · FIB-SEM':series?series.title+' · 연속 절편':cell?cell[1]+' · 전자현미경':volume?(chest?'흉부 CT':'뇌 HiP-CT')+' · 다평면 재구성':list?grossTitle:unit?unit.ko+' · 조직 단위':model.name+' · 장기 해부')+' — Patho Slide'
    return ()=>{document.title=previous}
  },[model,list,unit,volume,chest,cell,series,barrier,crypt,tissue,staining,plexus,plexusLabel])
  useEffect(()=>{
    const el=ref.current!
    el.showModal()
    return ()=>el.close()
  },[])
  return <dialog ref={ref} className={'ha-atlas'+(unit?' hu-view':'')} aria-label={plexus?plexusTitle:crypt?cryptTitle:staining?'췌장 코어 염색':tissue?.name??grossTitle} onCancel={e=>{e.preventDefault();close()}}>
    <StepSlot/>
    <div className="ha-top" data-shelf={list}>
      <h2><Box/>{plexus?plexusTitle:crypt?cryptTitle:tissue?tissueTitle:barrier?'조직 미세구조':cell?"세포 미세구조":grossTitle}</h2>
      <button className="ha-collection" title="장기 모형 전체 목록" aria-pressed={list&&!plates} onClick={()=>link(id==='list'?model.id:'list/'+model.id)}><Grid2X2/>장기 {organs3d.length}</button>
      <button className="ha-collection" title="기능적 조직 단위 전체 목록" aria-pressed={plates} onClick={()=>link(plates?model.id:'units/'+model.id)}>
        <Layers/><span className="ha-long">조직 </span>도해 {units.length}</button>
      <button className="ha-collection" title="세포 전자현미경과 3D" aria-pressed={!!cell} onClick={()=>link('cell/33')}><Microscope/>세포<span className="ha-long"> EM</span> {cellFields.length}</button>
      <StudyNav {...{link,path}} model={model.id}/>
      {crypt||plexus?<button onClick={()=>link('large-intestine')} title="대장 해부 모형"><Box/>대장</button>:tissue?<button onClick={()=>link(tissue.organ)} title={tissue.short+' 해부 모형'}><Box/>{tissue.short}</button>:
        barrier?<button onClick={()=>link('kidney')}><Box/>신장</button>:series||cell||volume?null:unit?<UnitOptions unit={unit} select={link}/>:!list&&<Options id={model.id} select={link}/>}
      <button title="닫기" aria-label="장기 해부 닫기" onClick={close}><X/></button>
    </div>
    {plexus?<Suspense fallback={<p>대장 신경총 여는 중…</p>}>
      <PlexusDesk id={plexus.id} start={start} link={link} go={props.go}/>
    </Suspense>:crypt?<Suspense fallback={<p>대장샘 여는 중…</p>}>
      <CryptDesk key={crypt.id+'-'+start} id={crypt.id} start={start} link={link} go={props.go}/>
    </Suspense>:tissue?<Suspense fallback={<p>인체 조직 여는 중…</p>}>
      <TissueDesk id={tissue.id} start={start} link={link} go={props.go}/>
    </Suspense>:barrier?<Suspense fallback={<p>사구체 여는 중…</p>}><Barrier slug={slug} start={start} link={link} go={props.go}/></Suspense>:series?<Suspense fallback={<p>연속 절편 여는 중…</p>}>
      <SerialDesk key={series.id+'-'+start} id={series.id} start={start} go={props.go} link={link}/>
    </Suspense>:cell?<Suspense fallback={<p>세포 단면 읽는 중…</p>}><EMDesk key={cell[0]+(start??'')} id={cell[0]} start={start} go={props.go} link={link}/></Suspense>:volume?<Suspense fallback={<p>연속 단면 여는 중…</p>}><MultiPlanar key={slug} chest={chest} {...props}/></Suspense>:unit?<UnitDesk key={unit.key+'/'+start} unit={unit} start={start} {...props}/>:list?<Shelf key={id} plates={plates} entry={!slug} close={slug?()=>link(model.id):close} select={link}/>:<Gross key={model.id} model={model} position={guides[model.id][Number(slug)-1]?Number(slug):0} {...props}/>}
    <div className="ha-source">
      {plexus?<span>소아 결장 · 학습용 · 공초점과 조직 사진은 별도 검체</span>:crypt?<span>사람 대장 · 회전 영상 96시점<span className="cr-extra"> · 저자가 재구성한 영상에서 발췌 · 임의 절단은 모의 절단에서 실습합니다.</span></span>:tissue?<span>{staining?'기증 췌장 · 같은 코어의 H&E, 인슐린, Ki-67 · 위치 대응 없음':tissue.id==='tubule'?'사람 신장 · 깊이 간격 미확정 · XY 거리만 표시':'인체 조직 · 단면은 실측 영상의 발췌본 · 3D는 명암으로 추정한 표면'}</span>:barrier?<span>생쥐 · 원본 단면과 명암 기반 추정 표면<span className="gb-source-extra"> · 세포 경계와 다를 수 있습니다.</span></span>:series?<span>광학현미경 연속 절편 · 번호 순서로 선별 · 절편 간격과 염색명 미제공</span>:cell?<span>배양 세포주 일부 · 주석에서 재구성한 교육용 표면과 실제 전자현미경 단면</span>:volume?<span>{chest?'연구용 CT · 같은 증례의 H&E와 채취 위치를 맞출 수 없습니다.':'기증 뇌 평균 참조 영상 · H&E와 해부 모형은 별도 자료입니다.'}</span>:unit?<span>HRA 조직 도해 · {unit.parts.length}종 선택 가능</span>:<span>{list?'교육용 해부 자료 · 구조 이름으로 검색할 수 있습니다.':disclaimer(model)}</span>}
      {!plexus&&!crypt&&!tissue&&!barrier&&!series&&!cell&&!volume&&!list&&!unit&&<span>{model.size.map(n=>n.toFixed(1)).join(' × ')} mm</span>}
      <a href={plexus?'./specimens/plexus.html#'+(plexusPart==='wall'||plexusPart==='biopsy'?plexusPart:plexus.id):crypt?'./specimens/crypt.html#'+crypt.id:tissue?'./specimens/tissue.html#'+tissue.id:barrier?'./specimens/barrier.html':series?'./specimens/serial.html#'+series.id:cell?"./specimens/em.html#em-"+cell[0]:volume&&!chest?'./specimens/human.html#srb':unit?'./specimens/human.html#'+unit.key:list?'./specimens/human.html':modelSource(model)} target="_blank" rel="noreferrer">{plexus?'신경총 출처':crypt?'Nojima et al.':tissue?'BioImage Archive':series?'Roy et al.':cell||barrier?'Janelia CellMap':list?'출처':volume&&!chest?'UCL':unit?'HuBMAP':origin(model)} · CC BY 4.0<ArrowUpRight/></a>
    </div>
  </dialog>
}
