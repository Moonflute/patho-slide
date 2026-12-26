import {StepSlot} from './tour/context'
import {useEffect,useRef,useState,type ReactNode} from 'react'
import {ArrowUpRight,BookOpenText,Box,Droplet,ChevronLeft,ChevronRight,Columns2,Dna,ExternalLink,Eye,EyeOff,FlaskConical,Microscope,Search,Star,X} from 'lucide-react'
import {sections,byID,terms,normalize,flagKey} from './residentIndex'
import {readLocal,writeLocal} from './plane'
import {normalForReading,pairFor,scans,scanNotes,type ScanKey} from './wsi'
import {dyes} from './stainLab'
import {stains} from './gallery'
import {hasSculpt} from './SculptLink'
import {categories as filters} from './modelIndex'
import {forScan,hasUnit} from './human/route'
import {staining,windowTiles} from './atlasIndex'
import {readings,type Reading} from './reading'
import {molecules,sources} from './molecules'
import {moleculePath} from './molecular/route'
import type {Stain} from './anatomy'
import {studies,findStudy,type Lesson} from './clinical/directory'
import {findCase,type Course} from './cases/directory'
import {caseEntry} from './cases/topics'
import {forProtein,isInvestigation} from './cases/investigations'
import './resident.css'

import {loadView} from './loadView'
const Protein=loadView(async()=>({default:(await import('./Protein')).Protein}),<p role="status">분자 구조 불러오는 중…</p>)
const CaseViewer=loadView(()=>import('./cases/CaseViewer'),<p role="status">증례 비교 불러오는 중…</p>)
if(/^#atlas\/cases(?:$|\/)/.test(location.hash))CaseViewer.prepare()
const Assay=loadView(()=>import('./clinical/Assay'),<p role="status">염색 비교 불러오는 중…</p>)
if(location.hash.startsWith('#atlas/stain/')&&findStudy(location.hash.split('/')[2]))Assay.prepare()
const Hematology=loadView(()=>import('./marrow/Hematology'),<p>혈액·골수 자료 불러오는 중…</p>)
if(/^#atlas\/hem(?:$|\/)/.test(location.hash))Hematology.prepare()

type Props={path:string;close:()=>void;go:(code:string,stain?:Stain,field?:{point:number;um:number})=>void}
type Jump=(tab:string,key:string)=>void
function Source({href,children}:{href:string;children:ReactNode}){
  return <a target="_blank" rel="noreferrer" href={href}>{children}<ExternalLink/></a>
}
function Field({code,um,point,go,label,hide}:{hide:boolean;code:ScanKey;um:number;point:number;go:Props['go'];label:string}){
  const {credit,link}=pairFor(code)
  const [error,failed]=useState(false)
  function visit(){
    const scan=scans[code],[x,y]=scan.points[point]
    const w=document.querySelector('.ps-pane.current .ps-field')?.clientWidth||Math.max(290,innerWidth-(innerWidth>800?285:0))
    go('slide/'+[code,x*scan.mpp,y*scan.mpp,um/w,0].join('/'))
  }
  return <div className="rb-scan">
    <button className="rb-field" aria-label={label+' 전장 표본 열기'} onClick={visit}>
      {windowTiles(code,um,point).map(t=><img key={t.src} {...t} alt="" draggable="false" onError={()=>failed(true)}/>)}
      <strong>{label}</strong><span>{um/4} µm</span>
      {error&&<em>일부 타일 누락 · 전장에서 확인</em>}
    </button>
    <div><Source href={link}>{credit}</Source><button onClick={visit}>전장 열기<ArrowUpRight/></button></div>
    {!hide&&<p>{scanNotes[code][point]}</p>}
  </div>
}
function Heading({title,sub,children}:{title:string;sub:string;children?:ReactNode}){
  return <div className="rb-heading"><div><h3>{title}</h3><span>{sub}</span></div>{children}</div>
}
function Notes({rows}:{rows:[string,string][]}){
  return <dl className="rb-notes">{rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
}
function Compare({entry:r,go,jump}:{entry:Reading;go:Props['go'];jump:Jump}){
  const [width,setWidth]=useState(800)
  const [point,place]=useState(0)
  const [hide,toggle]=useState(false)
  const [stored,saved]=useState(()=>readLocal<string[]>(flagKey,[]))
  const [error,fail]=useState(false)
  const flagged=stored.includes(r.key)
  const base=pairFor(r.key).first
  const model=forScan(r.key)
  const first=normalForReading(r.key)
  function pair(){
    const pane=document.querySelector('.ps-pane.current .ps-field')
    const w=innerWidth<=800?innerWidth:Math.max(240,(pane?.clientWidth??(innerWidth-285))/(document.querySelector('.ps-stack.paired')?1:2))
    go('slide/'+([first,r.key] as ScanKey[]).map(k=>{
      const scan=scans[k],[x,y]=scan.points[point]
      return [k,x*scan.mpp,y*scan.mpp,width/w,0].join('/')
    }).join('~'))
  }
  function mark(){
    const list=flagged?stored.filter(x=>x!==r.key):[...stored,r.key]
    if(writeLocal(flagKey,list))saved(list)
    else fail(true)
  }
  return <>
    <Heading title={r.title} sub={r.english}>
      <div className="rb-buttons">
        <button aria-pressed={flagged} onClick={mark} title="이 브라우저에서 복습할 항목으로 표시"><Star fill={flagged?'currentColor':'none'}/>복습</button>
        <button aria-pressed={hide} onClick={()=>toggle(!hide)}>{hide?<Eye/>:<EyeOff/>}{hide?'해설 보기':'해설 가리기'}</button>
      </div>
    </Heading>
    {error&&<p role="alert">브라우저에 복습 목록을 저장할 수 없습니다.</p>}
    <div className="rb-optics">
      <strong>H&amp;E <span>· 실제 표본</span></strong>
      <div className="rb-segment">
        {[0,1].map(i=><button key={i} aria-pressed={point===i} onClick={()=>place(i)}>시야 {i+1}</button>)}
      </div>
      <div className="rb-segment">
        {[800,200].map(w=><button key={w} aria-pressed={width===w} onClick={()=>setWidth(w)}>{w===800?'구조':'세포'} {w} µm</button>)}
      </div>
    </div>
    <div className="rb-pair">
      <Field key={first+width+point} code={first} label={r.key==='myoma'?'자궁 내막 참고':'정상 참고'} um={width} point={point} go={go} hide={hide}/>
      <Field key={r.key+width+point} code={r.key} label="병변 표본" um={width} point={point} go={go} hide={hide}/>
    </div>
    <p className="rb-caption">각 창의 폭은 {width} µm입니다. 서로 다른 스캔이며 병명은 원자료의 분류입니다. 아래는 질환의 전형적인 소견으로, 이 시야의 진단이나 검사 결과가 아닙니다.</p>
    {hide?<div className="rb-recall">넓은 시야에서 배열과 경계를, 좁은 시야에서 핵과 세포질을 비교하세요. 감별할 병변 한 가지와 필요한 대조군을 떠올려 보세요.</div>:
      <Notes rows={[[r.key==='myoma'?'정상 근층':'정상 기준',r.normal],['저배율',r.low],['고배율',r.high],['감별 함정',r.pitfall],['보조검사',r.panel],['분자 소견',r.genetics]]}/>}
    <div className="rb-buttons">
      <button onClick={pair}><Microscope/>두 전장 표본 비교</button>
      {caseEntry[base]&&<button onClick={()=>jump('cases',caseEntry[base]!)}><Columns2/>증례 비교</button>}
      {model&&<button onClick={()=>go('anatomy/'+model)}><Box/>장기 해부</button>}
      {model&&hasUnit(model)&&<button onClick={()=>go('anatomy/unit/'+model)}>조직 도해</button>}
      {base==='kidney'&&<button onClick={()=>go('anatomy/barrier')}><Microscope/>여과장벽 · 생쥐 EM</button>}
      {(base==='colon'||base==='pancreas')&&<button onClick={()=>go('anatomy/series/'+base)}><Microscope/>다른 표본 · 연속 절편</button>}
      <button onClick={()=>go(r.topic)}><Box/>{r.topic} 절편 실습</button>
      {hasSculpt(r.topic)&&<button onClick={()=>go('model/'+r.topic)}>정밀 해부</button>}
      {studies.filter(s=>s.reading===r.key).map(s=>
        <button key={s.id} onClick={()=>jump('stain',s.id)}><FlaskConical/>{s.title}</button>)}
      {r.stain&&<button onClick={()=>jump('stain',r.stain!)}><FlaskConical/>{stains.find(s=>s[0]===r.stain)?.[1]}</button>}
      {r.pdb&&<button onClick={()=>jump('mol',r.pdb!)}><Dna/>{molecules.find(m=>m.pdb===r.pdb)?.title}</button>}
    </div>
    <div className="rb-links">
      <Source href={r.source}>관련 문헌·자료</Source><Source href={sources.normal}>HPA 정상 조직</Source>
      <Source href={sources.who}>WHO 종양 분류</Source>
      {r.key==='coad'&&<Source href={sources.mmr}>CAP MMR 지침</Source>}
    </div>
  </>
}
function Staining({id,go,jump}:{id:string;go:Props['go'];jump:Jump}){
  const [key,title,by,note,topic]=stains.find(s=>s[0]===id)!
  const her=key==='her'||key==='fish'
  return <>
    <Heading title={title} sub={staining[key][0]}>
      <button onClick={()=>go('panel')}><FlaskConical/>림프종 염색 비교</button>
      <button onClick={()=>go('stain/'+id)}><Microscope/>실제 사진 확대</button>
    </Heading>
    <button className="rb-slide" onClick={()=>go('stain/'+id)}><img src={'./lesions/'+key+'.webp'} alt={note}/></button>
    <div className="rb-links"><Source href={key==='9'?'./wsi/lesions.html#case9':'./wsi/extra.html#'+key}>{by}</Source>
      <Source href={her?sources.breast:sources.stain}>{her?'CAP · HER2':'WebPath · 특수염색'}</Source></div>
    <Notes rows={[[topic+' 관찰',note],['판독과 대조',staining[key][1]]]}/>
    {her&&<div className="rb-buttons"><button onClick={()=>jump('stain',key==='her'?'fish':'her')}>HER2 {key==='her'?'FISH':'IHC'} 사진</button>
      <button onClick={()=>jump('mol','1N8Z')}><Dna/>HER2 분자 구조</button></div>}
    <div className="rb-buttons rb-more">{studies.filter(s=>(s.related as readonly string[]).includes(id)).map(s=>
      <button key={s.id} onClick={()=>jump('stain',s.id)}><FlaskConical/>{s.title}</button>)}</div>
    <h4>모의 절편에서 염색 연습</h4>
    <p>선택한 염색을 대장 점막 모형에 적용합니다. 실제 사진과 전장 스캔의 색은 유지됩니다.</p>
    <div className="rb-buttons">{(Object.keys(dyes) as Stain[]).map(s=>
      <button key={s} onClick={()=>go('GI-01',s)} title={dyes[s][1]}>{dyes[s][0]}</button>)}</div>
  </>
}
function Molecular({id,jump,go,tail,setTail}:{id:string;go:Props['go'];jump:Jump;tail:string;setTail:(t:string)=>void}){
  const data=molecules.find(m=>m.pdb===id)!
  const pair=readings.find(r=>r.key===data.pair)
  const examples=forProtein(id)
  return <>
    <Heading title={data.title} sub={data.subtitle}>
      {data.related&&<button onClick={()=>jump('mol',data.related!)}>{molecules.find(m=>m.pdb===data.related)?.title}<ChevronRight/></button>}
    </Heading>
    <Protein key={data.pdb} data={data} tail={tail} link={setTail}/>
    {examples.length>0&&<div className="rb-buttons rb-workups" role="group" aria-label="조직에서 검사 판독">
      <strong>검사 판독</strong>
      {examples.map(([code,,title])=><button key={code} onClick={()=>jump('cases',code)}><Microscope/>{title}</button>)}
    </div>}
    <Notes rows={[[ '결합 부위',data.interaction],['분자기전',data.biology],['판독 연결',data.reading]]}/>
    <div className="rb-buttons">{pair&&<button onClick={()=>jump('read',pair.key)}><Microscope/>{pair.title} 소견 비교</button>}
      {(id==='2HYY'||id==='2GQG')&&<>
        <button onClick={()=>jump('hem','cml-cp')}><BookOpenText/>CML 만성기 소견</button>
        <button onClick={()=>jump('hem','cml-bp')}>CML 모세포기 소견</button>
        <button onClick={()=>go('marrow/cml')}><Microscope/>골수도말 보기</button>
      </>}
      {id==='1N8Z'&&<button onClick={()=>jump('stain','lobular')}>소엽암 · IHC와 FISH</button>}
      {id==='1M17'&&<button onClick={()=>jump('stain','pulmonary')}>폐 · 분화 표지자</button>}
      {id==='1UWH'&&<button onClick={()=>jump('stain','mmr')}>대장 · MMR</button>}
      {id==='1N8Z'&&<button onClick={()=>jump('stain','her')}>HER2 IHC</button>}</div>
    <div className="rb-links"><Source href={data.url}>관련 자료</Source><Source href="./specimens/sculpt.html#pdb">실험 구조 · 원저와 모델 범위</Source></div>
  </>
}
export default function Resident({path,close,go}:Props){
  const dialog=useRef<HTMLDialogElement>(null)
  const [,initial,key,...rest]=path.split('/')
  const [tail,setTail]=useState(()=>{
    if(initial==='cases'&&findCase(key)&&rest.length===1&&rest[0].length<=60)return rest[0]
    if(initial==='stain'&&findStudy(key)&&rest.length===1&&rest[0].length<=50)return rest[0]
    const m=initial==='mol'&&molecules.find(e=>e.pdb===key)
    return m?moleculePath(m.pdb,rest.join('/')):''
  })
  const [tab,choose]=useState(initial||'read')
  const [item,select]=useState(key)
  const [detail,open]=useState(!!key)
  const [query,search]=useState('')
  const [filter,refine]=useState(0)
  const [assignments,narrow]=useState(initial==='cases'&&isInvestigation(key)?'assays':'')
  const [stars,star]=useState(false)
  const scroller=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const el=dialog.current!
    el.showModal()
    return ()=>el.close()
  },[])
  const section=sections.find(s=>s.id===tab)??sections[0]
  const q=normalize(query)
  const results=sections.map(s=>s.rows.filter(r=>!q||terms.get(r)?.includes(q)))
  const index=sections.indexOf(section)
  const marked=stars?readLocal<string[]>(flagKey,[]):[]
  const rows=results[index].filter(r=>{
    if(section.id==='cases'&&assignments)return isInvestigation(r.id)===(assignments==='assays')
    if(section.id==='read'&&stars)return marked.includes(r.id)
    if(section.id!=='models'||!filter)return true
    const m=byID.get(r.id)!
    return m.type===filters[filter]
  })
  if(section.id==='models'&&item&&!q&&!filter){
    const rank=(id:string)=>byID.get(id)?.topic===item||id===item?0:1
    rows.sort((a,b)=>rank(a.id)-rank(b.id))
  }
  const current=rows.find(r=>r.id===item)??rows[0]
  useEffect(()=>{
    const old=document.title
    const selected=section.id!=='models'&&current
    document.title=(selected?selected.title+' · ':'')+section.label+' — Patho Slide'
    return ()=>{document.title=old}
  },[section,current])
  useEffect(()=>{
    // Keep an explicit selection addressable. Typing a search must not
    // replace the linked entry or reveal partial search text in the URL.
    if(!/^#atlas(?:\/|$)/.test(location.hash))return
    const link='#atlas/'+section.id+(item&&detail?'/'+item+((section.id==='mol'||section.id==='stain'||section.id==='cases')&&tail?'/'+tail:''):'')
    if(location.hash!==link)history.replaceState(history.state,'',location.pathname+location.search+link)
  },[section,item,detail,tail])
  useEffect(()=>{if(scroller.current)scroller.current.scrollTop=0},[section.id,current?.id])
  useEffect(()=>{
    dialog.current?.querySelector('.rb-index button[aria-current=true]')?.scrollIntoView({block:'nearest'})
  },[section.id,current?.id,detail])
  const switchSection=(id:string,key?:string)=>{
    choose(id);select(key??'');setTail('');open(!!key);refine(0);star(false)
    narrow(id==='cases'&&key&&isInvestigation(key)?'assays':'')
    if(key)search('')
  }
  const grid=section.id==='models'
  return <dialog className="resident" aria-label="병리 사전" ref={dialog} onCancel={e=>{e.preventDefault();close()}}>
    <StepSlot/>
    <div className="rb-header">
      <h2><BookOpenText/>병리 사전</h2>
      <label><Search/><input type="search" placeholder="장기, 영문명, 유전자, 코드 검색" value={query} aria-label="사전 검색"
        onChange={e=>{search(e.target.value);star(false);narrow('');open(false)}}/></label>
      <button className="rb-gross" onClick={()=>go('anatomy/list')} title="장기·조직·세포 아틀라스"><Box/><span>해부 아틀라스</span></button>
      <button className="icon-button" onClick={close} aria-label="사전 닫기"><X/></button>
    </div>
    <div className="rb-tabs">{sections.map(({id,label,icon:Icon},i)=><button key={id} aria-pressed={section.id===id}
      onClick={()=>switchSection(id)}><Icon/>{label}<span>{results[i].length}</span></button>)}</div>
    {grid?<div className="rb-grid-body">
      <div className="rb-buttons">{filters.map((f,i)=><button key={f} aria-pressed={filter===i} onClick={()=>refine(i)}>{f}</button>)}<span>{rows.length}개 항목</span></div>
      <div className="rb-cards" key={filter+q}>
        {rows.map(row=>{
          const m=byID.get(row.id)!
          return <button key={m.id} data-type={m.type} title={m.name+' · '+m.description} onClick={()=>go(m.path)}>
            <img src={m.poster} loading="lazy" decoding="async" alt=""/>
            <span><small>{m.source}</small><b>{m.name}</b>
            <em>{m.description}</em></span>
          </button>
        })}
        {!rows.length&&<p>이 조건에 맞는 모델이 없습니다.</p>}
      </div>
    </div>:<div className={'rb-body'+(detail&&current?' show-detail':'')}>
      <div className="rb-index">
        {section.id==='cases'&&<div className="rb-choice">
          <select aria-label="증례 분류" value={assignments} onChange={e=>{narrow(e.target.value);select('');setTail('');open(false)}}>
            <option value="">전체 증례</option>
            <option value="compare">형태 비교</option>
            <option value="assays">검사 판독</option>
          </select>
          <span>{rows.length}개</span>
        </div>}
        {section.id==='read'&&<button aria-pressed={stars} onClick={()=>star(!stars)}><Star/>복습할 항목만 보기</button>}
        {rows.map((row,i)=><button key={row.id} aria-current={current?.id===row.id} onClick={()=>{select(row.id);setTail('');open(true)}}>
          <small>{section.id==='mol'?row.id:String(i+1).padStart(2,'0')}</small>
          <span>{row.title}<em>{row.sub}</em></span><ChevronRight/>
        </button>)}
        {!rows.length&&<p>{stars?'복습할 항목에 별표를 눌러 두세요.':'일치하는 항목이 없습니다. 다른 탭의 검색 결과도 확인하세요.'}</p>}
      </div>
      <div className="rb-detail" ref={scroller}>
        {current?<div className="rb-article" key={section.id+current.id}>
          <button className="rb-back" onClick={()=>open(false)}><ChevronLeft/>목록으로</button>
          {section.id==='read'?<Compare entry={readings.find(r=>r.key===current.id)!} jump={switchSection} go={go}/>:
            section.id==='cases'?<CaseViewer id={current.id as Course} jump={switchSection} go={go}
              tail={current.id===item?tail:''} link={next=>{select(current.id);setTail(next);open(true)}}/>:
            section.id==='hem'?<Hematology id={current.id} go={go} jump={id=>switchSection('hem',id)}/>:
            section.id==='stain'&&findStudy(current.id)?<Assay id={current.id as Lesson} jump={switchSection} go={go}
              tail={current.id===item?tail:''} link={next=>{select(current.id);setTail(next);open(true)}}/>:
            section.id==='mol'?<Molecular id={current.id} jump={switchSection} go={go} tail={current.id===item?tail:''} setTail={next=>{select(current.id);setTail(next);open(true)}}/>:<Staining id={current.id} jump={switchSection} go={go}/>}
        </div>:<div className="rb-buttons">{sections.map((s,i)=>!!results[i].length&&s!==section&&
          <button key={s.id} onClick={()=>switchSection(s.id)}>{s.label} {results[i].length}건<ChevronRight/></button>)}</div>}
      </div>
    </div>}
    <div className="rb-footer"><span>Patho Slide</span> 전공의 학습용 · 전문의 검토 전 · 환자 진단 및 치료 결정에 사용할 수 없습니다.</div>
  </dialog>
}
