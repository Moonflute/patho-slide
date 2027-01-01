import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowLeftRight,BookOpenText,Box,Check,ChevronRight,Crosshair,Dna,ExternalLink,Eye,EyeOff,FlaskConical,Link2,Link2Off,LocateFixed,Microscope,NotebookPen,RotateCcw,ScanSearch,Settings2,Trash2} from 'lucide-react'
import {readings} from '../reading'
import {tissueFor,tissuePath} from '../sections/directory'
import {forScan} from '../human/route'
import {studies} from '../clinical/directory'
import {start,type View} from '../clinical/photoView'
import {chapters} from './topics'
import {comparisons,findCase,type Course} from './directory'
import {observations,type FieldId} from './observations'
import {cases,choicesFor,connection,isAssigned,pairPath,parsePair,replaceField,type Pair} from './studies'
import {historyRows,reviewURL,saveRows,type Entry,type ViewLog,type PositionLog} from './record'
import {isInvestigation,structureFor} from './investigations'
import {workups,stepAt} from './workups'
import {StepBar,Report} from './Guided'
import Field from './Field'
import ReviewBook from './ReviewBook'
import '../clinical/assay.css'
import './cases.css'

type Props={id:Course;tail:string;link:(path:string)=>void;jump:(tab:string,id:string)=>void;go:(to:string)=>void}
type Slot=0|1
// Keep unsaved exports available across topics when storage is disabled.
let inMemory:Entry[]|undefined
export default function CaseViewer({id,tail,link,jump,go}:Props){
  const course=findCase(id)!,study=cases[id]
  // An organ's representative tumour is not a control for a non-neoplastic
  // process. Link those cases to normal tissue or their own differential.
  const normalOnly=['gastritis','atrophy','metaplasia','interstitium','mastitis','fibrosis','gastric-kit','reactive'].includes(id)
  const read=id==='thyroiditis'?'thyroiditis':chapters[course.organ][1]
  const entry=readings.find(r=>r.key===read)!
  const model=forScan(read),volume=tissueFor(model)
  const pair=useMemo(()=>parsePair(id,tail),[id,tail])
  const options=useMemo(()=>choicesFor(id),[id])
  const [focus,select]=useState<Slot>(0)
  const [solo,enlarge]=useState(false)
  const [linked,connect]=useState(false)
  const [hidden,conceal]=useState(false)
  const [examples,highlight]=useState(false)
  const [marking,tool]=useState(false)
  const [tools,toggleTools]=useState(false)
  const [marks,pin]=useState<PositionLog>({})
  const [views,move]=useState<ViewLog>({})
  const [book,open]=useState(false)
  const [rows,refresh]=useState(()=>inMemory??historyRows())
  const [message,notify]=useState('')
  const [copyUrl,manual]=useState('')
  const bookRoot=useRef<HTMLDivElement>(null)
  const home=useRef<HTMLDivElement>(null)
  const value=pair[focus]
  const assigned=isAssigned(id,pair)
  const count=rows.filter(row=>row.id===id).length
  const protocol=isInvestigation(id)?id:undefined
  const exam=protocol&&workups[protocol]
  const stage=exam?stepAt(exam,pair):-1
  const step=exam?.steps[stage]
  const pdb=protocol?structureFor(protocol):!normalOnly&&['clear','fgfr','cohesion','invasion','papillae','encapsulated'].includes(id)?entry.pdb:undefined
  const next=comparisons.find((other,i)=>i>comparisons.indexOf(course)&&other.organ===course.organ&&isInvestigation(other.id)===!!exam)
  const extras=studies.filter(row=>id==='interstitium'?row.topic==='GU-01':
    !normalOnly&&row.reading===read&&(!['kidney','thyroid'].includes(course.organ)))
  useEffect(()=>{
    if(tail&&tail!==pairPath(id,pair))link(pairPath(id,pair))
    notify('')
    manual('')
  },[tail,id,pair])
  useEffect(()=>{
    if(book)bookRoot.current?.scrollIntoView({block:'nearest'})
  },[book])
  function update(i:Slot,v:View,both=linked&&!solo){
    select(i)
    move(old=>{
      const other=pair[1-i],prior=old[other]??start
      const next={...old,[pair[i]]:v}
      if(both&&prior.zoom!==v.zoom)next[other]={...prior,zoom:v.zoom}
      return next
    })
  }
  function change(keys:Pair,active:Slot){
    if(linked&&!solo)move(old=>{
      const zoom=old[value]?.zoom??1
      return {...old,...Object.fromEntries(keys.map(k=>[k,{...old[k]??start,zoom}]))}
    })
    select(active)
    link(pairPath(id,keys))
  }
  function choose(i:Slot,key:FieldId){change(replaceField(pair,i,key),i)}
  function showStep(keys:Pair){
    enlarge(false)
    conceal(false)
    tool(false)
    highlight(false)
    open(false)
    change(keys,0)
    home.current?.scrollIntoView({block:'start'})
  }
  function switchSolo(i:Slot){
    if(solo&&linked)update(i,views[pair[i]]??start,true)
    select(i)
    enlarge(!solo)
  }
  function reveal(){
    highlight(hidden)
    tool(!hidden)
    conceal(!hidden)
    open(false)
    notify('')
    manual('')
  }
  function restore(row:Entry){
    link(pairPath(id,row.fields))
    move(row.views)
    pin(old=>({...old,...Object.fromEntries(row.fields.map(k=>[k,row.marks[k]]))}))
    conceal(false);connect(false);enlarge(false);open(false);tool(false);select(0)
    highlight(false)
    home.current?.scrollIntoView({block:'start'})
  }
  function commit(list:Entry[]){
    const ok=saveRows(list)
    inMemory=ok?undefined:list
    refresh(list)
    return ok
  }
  async function copy(){
    const uri=new URL('./',location.href).href+reviewURL(id,pair)
    try{
      await navigator.clipboard.writeText(uri)
      notify('비교할 두 자료의 주소를 복사했습니다. 기록과 표시는 포함하지 않습니다.')
    }catch{manual(uri);notify('주소를 선택해 복사하세요.')}
  }
  const jumpToBook=()=>{if(book)open(false);else{conceal(false);open(true)}}
  return <div ref={home} className="as-lesson dx-lesson" data-guide={!!exam&&!hidden} data-tools={tools}>
    <div className="rb-heading">
      <div><h3>{course.title}</h3><span>{assigned?course.sub:'자유 비교 · 두 시야에서 같은 구조를 찾아 대조합니다.'}</span></div>
      {exam&&!hidden&&<button className="ig-tools" aria-expanded={tools} onClick={()=>toggleTools(v=>!v)}><Settings2/>도구</button>}
      <div className="rb-buttons">
        <button aria-pressed={hidden} onClick={reveal}>{hidden?<Eye/>:<EyeOff/>}{hidden?'명칭·해설 보기':'명칭 가리기'}</button>
        <button onClick={jumpToBook} aria-expanded={book}><NotebookPen/>내 메모{count?' '+count:''}</button>
      </div>
    </div>
    {exam&&!hidden&&<>
      <StepBar exam={exam} stage={stage} show={showStep}/>
      <p className="ig-prompt" aria-live="polite">{step?.focus??'비교할 검사 조합을 위에서 선택하세요.'}</p>
    </>}
    <div className="as-sets dx-tools" role="group" aria-label="증례 비교 도구">
      <button aria-pressed={marking} title="각 창에 한 점씩 표시 · 드래그로 이동 · Enter로 중앙 표시" onClick={()=>tool(b=>!b)}><Crosshair/>내 표시</button>
      <button disabled={!marks[value]} title="선택한 시야의 내 표시 지우기" onClick={()=>pin(old=>({...old,[value]:undefined}))}><Trash2/></button>
      {!hidden&&<button aria-pressed={examples} onClick={()=>highlight(!examples)}><LocateFixed/>예시 위치</button>}
      <button onClick={()=>{move({});select(0);enlarge(false);link('')}} title="처음 두 시야와 배율로 돌아가기"><RotateCcw/>처음 조합</button>
      <div className="as-actions">
        <button aria-pressed={linked&&!solo} disabled={solo} onClick={()=>{
          if(!linked)update(focus,views[value]??start,true)
          connect(!linked)
        }} title="맞춤 대비 확대만 연결 · 위치와 각도는 독립">{linked&&!solo?<Link2/>:<Link2Off/>}확대 연동</button>
        <button disabled={solo} title="두 시야 바꾸기" onClick={()=>change([pair[1],pair[0]],focus?0:1)}><ArrowLeftRight/></button>
        <button title="표본 조합 링크 복사" onClick={copy}><Link2/></button>
      </div>
    </div>
    {message&&<div className="dx-message" role="status">{message}{copyUrl&&<input aria-label="두 시야 주소" readOnly value={copyUrl} onFocus={e=>e.target.select()}/>}</div>}
    {(hidden||marking||examples)&&<div className="dx-key">
      {marking&&<span><Crosshair/>한 번 누르면 그 위치에 표시 · 드래그로 이동</span>}
      {examples&&!hidden&&<span><i/>관찰 예시 · 한 가지 위치만 제시</span>}
      {hidden&&<span>명칭과 해설 가림 · 원문 기호는 유지</span>}
    </div>}
    <div className={'as-view'+(solo?' as-one':'')} data-practice={hidden}>
      {([0,1] as const).map(i=>{
        if(solo&&focus!==i)return null
        const key=pair[i]
        return <Field key={key} slot={i} id={key} options={options} selected={i===focus} choose={()=>select(i)} alone={solo}
          select={k=>choose(i,k)} onSize={()=>switchSolo(i)} hidden={hidden} examples={examples} go={go}
          view={views[key]??start} update={v=>update(i,v)} mark={marks[key]} selectExample={()=>highlight(true)} notesHidden={false}
          place={marking?p=>pin(old=>({...old,[key]:p})):undefined}/>
      })}
    </div>
    <div className="as-status">
      {!hidden&&<strong>{connection(pair)}</strong>}
      <span>화면 맞춤 기준 · 사진 간 실제 배율은 다를 수 있습니다.</span>
    </div>
    {exam&&step&&!hidden&&<div className="ig-observation" aria-live="polite"><b>{step.label}</b><span>{step.reason}</span></div>}
    <div className="as-choices dx-picker" aria-label="이 증례의 시야">
      <b>{focus?'B':'A'}창</b>
      {study.fields.map((key,i)=><button key={key} aria-pressed={key===value} onClick={()=>choose(focus,key)}>
        {hidden?'시야 '+(i+1):observations[key].title}
      </button>)}
    </div>
    {hidden?<div className="rb-recall dx-recall">
      <b>명칭과 해설을 가렸습니다.</b>
      <span>표시한 위치는 해설을 열어도 유지됩니다.</span>
      <div className="rb-buttons"><button onClick={reveal}><Check/>해설과 내 표시 비교</button></div>
    </div>:<>
      <div ref={bookRoot} hidden={!book}>
        {book&&<ReviewBook id={id} fields={pair} views={views} marks={marks} rows={rows} commit={commit} restore={restore}/>}
      </div>
      {exam&&protocol&&assigned?<Report exam={exam}/>:
      assigned?<dl className="rb-notes dx-reasons">
        <div><dt>판독 근거</dt><dd>{study.why}</dd></div>
        <div><dt>판단의 한계</dt><dd>{study.limit}</dd></div>
      </dl>:<div className="rb-recall">자유 비교 중입니다. 처음 조합으로 돌아가면 해당 증례의 근거와 판단의 한계를 볼 수 있습니다.</div>}
      <div className="rb-buttons dx-jumps">
        {normalOnly?<button onClick={()=>go('slide/'+course.organ)}><Microscope/>정상 참고 · 전장 표본</button>:
          <button onClick={()=>jump('read',entry.key)}><Microscope/>별도 표본 · {entry.title.split(' · ')[0]}</button>}
        {model&&<button onClick={()=>go('anatomy/'+model)}><Box/>장기 해부</button>}
        {volume&&<button onClick={()=>go(tissuePath(volume.id))}><ScanSearch/>인체 조직 3D</button>}
        {id==='interstitium'&&<button onClick={()=>go('anatomy/barrier')}><ScanSearch/>사구체 EM</button>}
        {course.organ==='pancreas'&&<button onClick={()=>go('anatomy/series/pancreas')}>연속 절편</button>}
        {extras.map(e=><button key={e.id} onClick={()=>jump('stain',e.id)}><FlaskConical/>{e.title}</button>)}
        {pdb&&<button onClick={()=>jump('mol',pdb)} title="이 증례와 별개로 실험한 구조입니다"><Dna/>분자 3D · {pdb}</button>}
      </div>
      <div className="rb-links dx-links">
        <a href="./specimens/cases.html" target="_blank" rel="noreferrer"><BookOpenText/>그림별 출처</a>
        {assigned&&!exam&&study.ref&&<a href={'https://doi.org/'+study.ref[1]} target="_blank" rel="noreferrer">{study.ref[0]}<ExternalLink/></a>}
        <button onClick={()=>go('start/pairs/'+course.organ+(exam?'/lab':'/cases'))}>{chapters[course.organ][0]} 비교 목록</button>
        {next&&<button onClick={()=>jump('cases',next.id)}>같은 장기 · {next.title}<ChevronRight/></button>}
      </div>
    </>}
  </div>
}
