import {unitKey} from '../topicPath'
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {ArrowUpRight,Box,ChevronLeft,ChevronRight,Columns2,Eye,EyeOff,Focus,Layers,Maximize,Microscope,Minus,Pause,Play,Plus,RotateCcw,Scan,Search,Slice,Tags,Undo2} from 'lucide-react'
import type {MeshData,Pose} from '../sculptGL'
import type {ScanKey} from '../wsi'
import {AnatomyView,basePlane,initial,opening,type CameraRef,type Flags,type Plane} from './AnatomyView'
import {CutFace,SectionMap,useRegistered,useSection,useShapes} from './Section'
import {isBloodVessel,isLymphVessel,associated,gross,type Anatomy} from './atlas'
import {scope,facing,seesCut,through} from './framing'
import {guides,guideView} from './guides'
import {useStudy} from './useStudy'
import {unitFor} from './unitIndex'
import {tissueFor} from '../sections/directory'
type Props={path:string;close:()=>void;link:(id:string)=>void;openSlide:(key:ScanKey,view?:string)=>void;go:(code:string)=>void}
const cameras:[string,number,number][]=[
  ['앞',0,0],['뒤',Math.PI,0],['왼쪽',Math.PI/2,0],['오른쪽',-Math.PI/2,0],['위',0,Math.PI/2],['아래',0,-Math.PI/2]
]
const axes=['시상','가로','관상']
const normalize=(s:string)=>s.toLowerCase().replaceAll('선','샘').replace(/[\s\-.]/g,'')
  .replaceAll('콩팥','신장').replaceAll('이자','췌장').replaceAll('허파','폐').replaceAll('유샘','유방')
export default function Gross({model,go,openSlide,link,position}:{model:Anatomy;position:number}&Pick<Props,'go'|'openSlide'|'link'>){
  const material=tissueFor(model.id)
  const [flags,change]=useState<Flags>(()=>opening(model)),[mesh,data]=useState<MeshData>(),[pose,track]=useState<Pose>()
  const [side,showSide]=useState<'parts'|'section'|'main'>('main'),[query,search]=useState('')
  const [auto,play]=useState(false)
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
    windowing(guide.window??-1);play(false);search('')
    cam.current?.pose(pose)
    change({...initial,names,hidden,plane,clip:!!guide.cut,atlas:!!guide.atlas})
  },[bounds,guide,model,position])
  function pick(id:number){
    if(focus){if(id&&id!==choice)zoomTo(id);else{cam.current?.home();center(undefined)}}
    update({choice:id===choice?0:id,hidden:hidden.filter(x=>x!==id),focus:!!id&&id!==choice&&focus})
  }
  function reset(){
    if(guide){selectView(0);return}
    center(undefined);windowing(-1);change(opening(model));play(false);search('');showSide('main');cam.current?.home()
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
  useEffect(()=>{if(choice)current.current?.scrollIntoView({block:'nearest'})},[choice])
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
          return <div className={'ha-row'+(p.index===choice?' active':'')+(absent?' blank':'')} key={p.index} ref={p.index===choice?current:null}>
            <button onClick={()=>pick(p.index)} aria-pressed={choice===p.index}>
              <i style={{background:'#'+p.color}}/><span><b>{p.ko}</b><small>{p.label}</small></span>
            </button>
            <button title={absent?p.ko+' 표시':p.ko+' 숨기기'} disabled={!absent&&hidden.length===model.parts.length-1} onClick={()=>hide(p.index)}>
              {absent?<EyeOff/>:<Eye/>}</button>
              <button title={p.ko+'만 보기'} aria-pressed={focus&&choice===p.index} onClick={()=>isolate(p.index)}><Focus/></button>
          </div>
        })}
        {!selected.length&&<p className="ha-note">일치하는 구조가 없습니다.</p>}
      </div>,[model,selected,hidden,focus,choice,bounds])
  return <div className={'ha-work ha-mode-'+side}>
    <aside className="ha-parts">
      <div className="ha-head"><b>해부 구조</b><span>{selected.length} / {model.parts.length}</span>
        <button aria-label="모든 구조 표시" onClick={()=>layers([])} disabled={!hidden.length&&!focus}><Undo2/>모두 표시</button></div>
      <label className="ha-filter"><Search/><input aria-label="구조 검색" type="search" placeholder="구조명, 용어 코드" value={query} onChange={e=>search(e.target.value)}/></label>
      {!!vessels.length&&vessels.length<model.parts.length&&<div className="ha-layer">
        <button aria-pressed={vascularOnly} onClick={()=>layers(vascularOnly?[]:model.parts.filter(p=>!vessels.includes(p.index)).map(p=>p.index))}>{layer}만 보기</button>
        <button aria-pressed={noVessels} onClick={()=>layers(noVessels?[]:vessels)}>{layer} 숨김</button>
      </div>}
      {rows}
      <div className="ha-card">
        {part?<><b>{part.ko}</b><small>{part.label}</small>
          {part.code&&<a target="_blank" rel="noreferrer" href={part.code.startsWith('FMA:')?'https://identifiers.org/fma:'+part.code.split(':')[1]:'https://purl.obolibrary.org/obo/'+part.code.replace(':','_')}>{part.code}<ArrowUpRight/></a>}
          <button disabled={!bounds} onClick={()=>zoomTo(choice)}><Maximize/>선택 구조 중심으로</button>
          <button disabled={!bounds} onClick={()=>cutThrough(choice)}><Slice/>선택한 구조 절단</button>
          <button onClick={()=>isolate(choice)}><Focus/>{focus?'다른 구조도 보기':'이 구조만 보기'}</button></>:<>
          <b>{guide?.title??model.name}</b><small>{model.english}</small><p>{guide?.tip??model.task}</p></>}
      </div>
    </aside>
    <div className="ha-stage">
      <div className="ha-tools">
        <button title="기본 방향으로 초기화" onClick={reset}><RotateCcw/></button>
        <button title="모형 축소" onClick={()=>cam.current?.zoom(.8)}><Minus/></button>
        <span>{Math.round((pose?.zoom??1)*100)}%</span>
        <button title="모형 확대" onClick={()=>cam.current?.zoom(1.25)}><Plus/></button>
        <i/><button title="자동 회전" aria-pressed={auto} onClick={()=>play(!auto)}>{auto?<Pause/>:<Play/>}</button>
        <button title="구조 라벨" aria-pressed={names} onClick={()=>update({names:!names})}><Tags/>명칭</button>
        <button title="구조별 색" aria-pressed={atlas} onClick={()=>update({atlas:!atlas})}><Layers/>구조색</button>
        <button title="절단면 표시" aria-pressed={clip} onClick={toggleCut}><Slice/>절단</button>
        <div className="ha-positions">
          <button title="이전 관찰 위치" disabled={!bounds||!guide} onClick={()=>selectView(position-1)}><ChevronLeft/></button>
          <select aria-label="장기별 관찰 위치" value={guide?position:0} disabled={!bounds} onChange={e=>selectView(+e.target.value)}>
            <option value={0}>관찰 위치 · {plan.length}곳</option>
            {plan.map((g,i)=><option value={i+1} key={g.title}>{g.title}</option>)}
          </select>
          <button title="다음 관찰 위치" disabled={!bounds||position>=plan.length} onClick={()=>selectView(position+1)}><ChevronRight/></button>
        </div>
      </div>
      <div className="ha-viewport" onPointerDown={()=>play(false)}>
        <AnatomyView ref={cam} model={model} flags={display} blind={false} onData={data} onPose={track}
          cap={clip&&<CutFace image={image} flags={display} model={model} slice={slice} items={items}/>} onPick={pick}/>
        <div className="ha-caption"><b>{part?.ko||model.name}</b>
          <span>{part?.label||model.english}</span>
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
        {model.id==='lung-ct'&&<>
          <div className="ha-axes ha-ct">{['모식도','폐 창','종격동 창'].map((a,i)=><button key={a}
            aria-pressed={preset===i-1} onClick={()=>windowing(i-1)}>{a}</button>)}</div>
          {preset>=0&&study.error&&<button onClick={study.retry}>CT 다시 불러오기</button>}
          {preset>=0&&!study.error&&!study.ready&&<div>CT {Math.round(study.progress*100)}%</div>}
        </>}
        <SectionMap key={position+'-'+plane.axis} pin={pin} exam={false} image={image} flags={display} model={model} slice={slice} items={items} onPick={pick}/>
        <div className="ha-track"><label>깊이 <output>{unit.toFixed(1)} mm</output></label>
          <input type="range" aria-label="장기 절단 깊이" min={-maxDepth} max={maxDepth} step={maxDepth/200} value={plane.depth} onChange={e=>cut({depth:+e.target.value})}/></div>
        <div className="ha-track"><label>기울기 <output>{plane.angle}°</output></label>
          <input type="range" aria-label="장기 절단 기울기" min="-89" max="89" step="1" value={plane.angle} onChange={e=>cut({angle:+e.target.value,depth:0})}/></div>
        <div className="ha-apply"><button aria-pressed={clip} onClick={toggleCut}><Slice/>3D에 적용</button>
          <button onClick={()=>cut({reverse:!plane.reverse})} aria-pressed={plane.reverse}>반대쪽 보기</button></div>
        {clip&&<button className="ha-sight" onClick={()=>face(plane,true)}><Focus/>절단면 정면으로</button>}
        <p>{image?'CT를 절단면에 맞춰 보간했습니다. 색 선은 평활화한 자동 분할 경계입니다.':'깊이는 중심에서 잰 값입니다. 닫힌 면의 색과 질감은 학습용이며 열린 경계는 선으로 표시합니다.'}</p>
      </div>
      <div className="ha-head"><b><Microscope/>관련 자료</b></div>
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
        <button onClick={()=>go('start/topic/'+unitKey(model.topic))}>이 장기의 전체 자료<ChevronRight/></button>
        <button onClick={()=>go(model.topic)}><Slice/>조직과 모의 절편<ChevronRight/></button>
        {associated[model.id]?.map(id=><button key={id} onClick={()=>link(id)}><Box/>{gross(id).name}<ChevronRight/></button>)}
      </div>
    </aside>
    <div className="ha-switch">{(['parts','main','section'] as const).map((s,i)=>
      <button key={s} onClick={()=>showSide(s)} aria-pressed={side===s}>{['구조 목록','3D 모형','절단면'][i]}</button>)}</div>
  </div>
}
