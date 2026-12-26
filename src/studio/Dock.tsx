import {stainPath} from '../clinical/directory'
import {memo,useEffect,useLayoutEffect,useMemo,useRef,useState,type ReactNode} from 'react'
import {ArrowUpRight,BookOpenText,Box,ChevronDown,ChevronLeft,ChevronRight,Columns2,Dna,Eye,EyeOff,FlaskConical,FolderOpen,LocateFixed,MapPin,Microscope,Plus,Search,Star,Trash2,X,type LucideIcon} from 'lucide-react'
import {readings} from '../reading.ts'
import {scans,pairFor,type ScanKey} from '../wsi.ts'
import {scanKeys,slideName,scanNumber,kind,scanTopic,slidesFor,fields,stainFor,alternative,powerText,type SlidePose} from './optics.ts'
import {center,measurement,toolName,inkTypes,type Mark,type SavedView} from './marks.ts'
import {thumbnail} from './Stage.tsx'
import AnatomyDock from './AnatomyDock'

export const groupNames:Partial<Record<ScanKey,string>>={colon:'대장',stomach:'위',small:'소장',kidney:'신장',cortex:'대뇌',skin:'피부',pancreas:'췌장',thyroid:'갑상샘',prostate:'전립샘',uterus:'자궁',breast:'유방'}
const groups=scanKeys.filter(k=>pairFor(k).first===k)
export function organName(key:ScanKey){const k=pairFor(key).first;return groupNames[k]??scans[k].name}
export const readingFor=(key:ScanKey)=>readings.find(r=>r.key===key)??readings.find(r=>r.key===pairFor(key).other)
const clean=(s:string)=>s.toLowerCase().replaceAll('샘','선').replace(/[\s·&-]/g,'')
const recommended:ScanKey[]=['mucosa','adenoma','coad','wall','colon']
const groupSort=['정상 참고','염증','양성','악성']
const english:Partial<Record<ScanKey,string>>={colon:'colon',stomach:'stomach',small:'small intestine ileum',liver:'liver',kidney:'kidney renal',lung:'lung',breast:'breast',cortex:'cerebral cortex',skin:'skin',thyroid:'thyroid',pancreas:'pancreas',prostate:'prostate',bladder:'bladder',ovary:'ovary',uterus:'uterus',esophagus:'esophagus',cerebellum:'cerebellum',spleen:'spleen'}
const normalized=new Map(scanKeys.map(k=>[k,clean([scans[k].name,scanTopic(k),english[pairFor(k).first],slideName(k),k,organName(k),kind(k),stainFor(k),'PS'+scanNumber(k),...readings.filter(r=>r.key===k).flatMap(r=>[r.title,r.english])].join(' '))]))
export const matchRows=(group:string,filter:string,query:string,stars:ScanKey[])=>scanKeys.filter(k=>
  (!group||pairFor(k).first===group)&&(!filter||(filter==='star'?stars.includes(k):kind(k)===filter))&&normalized.get(k)!.includes(clean(query)))
export const options=groups.map(k=><option key={k} value={k}>{organName(k)} ({slidesFor(k).length})</option>)
export const categoryOptions=<><option value="">전체 분류</option>{groupSort.map(s=><option key={s}>{s}</option>)}<option value="star">즐겨찾기</option></>
export type FileProps={current:ScanKey;other?:ScanKey;open:(key:ScanKey,split?:boolean)=>void;stars:ScanKey[];toggleStar:(key:ScanKey)=>void;masked:boolean}
export function SlideGlass({id}:{id:ScanKey}){
  return <span className="ps-glass"><img src={thumbnail(id)} alt="" loading="lazy" draggable={false}/></span>
}
export const dockTabs=['슬라이드','관찰점','주석'] as const
export type DockTab=typeof dockTabs[number]
export type Navigate={book:(s:string)=>void;go:(s:string)=>void;anatomy:(id:string)=>void}
type Props=FileProps&Navigate&{tab:DockTab;choose:(s:DockTab)=>void;hide:()=>void;files:()=>void
  marks:Mark[];spots:SavedView[];selected:string;showLabels:boolean;labels:()=>void;spot:()=>void
  edit:(id:string,text:string)=>void;rename:(id:string,text:string)=>void;remove:(id:string)=>void;discard:(id:string)=>void
  recall:(v:SlidePose)=>void;locate:(m:Mark)=>void;visit:(n:number)=>void;reveal:()=>void}
function Drawer({title,icon:Icon,children,action,label}:{title:string;icon:LucideIcon;children:ReactNode;action?:()=>void;label?:string}){
  const [fold,collapse]=useState(false)
  return <section className={'ps-drawer'+(fold?' ps-folded':'')}>
    <div className="ps-strip"><button aria-expanded={!fold} onClick={()=>collapse(!fold)}>
      {fold?<ChevronRight/>:<ChevronDown/>}<Icon/>{title}</button>
      {action&&<button onClick={action}>{label}<ArrowUpRight/></button>}
    </div>
    {!fold&&children}
  </section>
}

function Tray({current,open,other,masked,stars,files,toggleStar}:Props){
  const [text,search]=useState(''),[group,setGroup]=useState<string>(pairFor(current).first)
  const [saved,filter]=useState(false)
  const rows=matchRows(text?'':group,saved?'star':'',text,stars).sort((a,b)=>!text&&group==='colon'?recommended.indexOf(a)-recommended.indexOf(b):groupSort.indexOf(kind(a))-groupSort.indexOf(kind(b)))
  const scroller=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if(group&&group!==pairFor(current).first&&!text)setGroup(pairFor(current).first)
    const list=scroller.current,item=list?.querySelector<HTMLElement>('.ps-row.selected')
    if(list&&item&&(item.offsetTop<list.scrollTop||item.offsetTop+item.clientHeight>list.scrollTop+list.clientHeight))
      list.scrollTop=item.offsetTop
  },[current])
  return <div className="ps-tray">
    <div className="ps-query"><Search/><input aria-label="슬라이드 검색" placeholder="장기, 진단명, 표본 번호 검색" value={text}
      onChange={e=>search(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&rows[0])open(rows[0]);if(e.key==='Escape')search('')}}/>
      {text&&<button title="검색 지우기" onClick={()=>search('')}><X/></button>}</div>
    <div className="ps-filter">
      <select aria-label="장기 필터" value={text?'':group} onChange={e=>{setGroup(e.target.value);search('')}}>
        <option value="">모든 장기 ({scanKeys.length})</option>{options}</select>
      <button title="즐겨찾기만 보기" aria-pressed={saved} onClick={()=>{filter(!saved);setGroup('')}}><Star fill={saved?'currentColor':'none'}/></button>
      <button title="전체 표본 열기" onClick={files}><FolderOpen/>전체</button>
    </div>
    <div className="ps-rows" ref={scroller}>
      {rows.map(id=>{
        const active=id===current
        return <div key={id} className={'ps-row'+(active?' selected':other===id?' paired':'')}>
          <button className="ps-load" onClick={()=>open(id)} aria-current={active}>
            <SlideGlass id={id}/><span><b>{masked?'표본 '+scanNumber(id):slideName(id)}</b>
              <small>PS-{scanNumber(id)}<i/>{stainFor(id)}{!masked&&<><i/>{kind(id)}</>}</small>
            </span>
          </button>
          <button className={'ps-row-star'+(stars.includes(id)?' set':'')} aria-pressed={stars.includes(id)} title="표본 즐겨찾기" onClick={()=>toggleStar(id)}><Star fill={stars.includes(id)?'currentColor':'none'}/></button>
          <button title={active?'권장 표본과 비교':'비교 창에서 열기'} disabled={active&&!alternative(id)} onClick={()=>open(active?alternative(id)!:id,true)}><Columns2/></button>
        </div>
      })}
      {!rows.length&&<div className="ps-empty">{saved?'표본 옆 별표를 눌러 즐겨찾기에 넣으세요.':'해당하는 표본이 없습니다.'}</div>}
    </div>
  </div>
}

function Spots({current,visit,spots,spot,recall,rename,discard}:Props){
  return <div className="ps-spots">
    <div className="ps-strip"><strong>권장 관찰점</strong></div>
    {fields(current).map((f,i)=><button key={i} className="ps-focus" onClick={()=>visit(i)}><LocateFixed/><span><b>{f.title}</b>{f.note}</span></button>)}
    <div className="ps-strip"><strong>저장한 시야 ({spots.length})</strong><button onClick={spot}><Plus/>저장</button></div>
    {!spots.length&&<p className="ps-empty">현재 위치와 배율, 회전각을 이 기기에 저장해 다시 관찰할 수 있습니다.</p>}
    {spots.map(s=><div key={s.id} className="ps-line"><button title="이 위치로 이동" onClick={()=>recall(s)}><MapPin/></button>
      <div><input aria-label="관찰점 이름" maxLength={80} value={s.label} onChange={e=>rename(s.id,e.target.value)}/>
        <button onClick={()=>recall(s)}>{slideName(s.key)} · {powerText(s)} · {Math.round(s.angle)}°</button></div>
      <button title="관찰점 삭제" onClick={()=>discard(s.id)}><Trash2/></button></div>)}
  </div>
}

const pageSize=32
function Notes({marks,current:key,selected,locate,edit,remove,showLabels,labels}:Props){
  const rowList=useMemo(()=>marks.filter(m=>m.key===key),[marks,key])
  const current=useRef<HTMLDivElement>(null)
  const [type,filter]=useState('')
  const [page,turn]=useState(0)
  const {rows,total}=useMemo(()=>{
    let total=0
    const rows=rowList.map((m,i)=>({m,number:i+1,count:m.type==='count'?++total:0})).reverse()
    return {rows:type?rows.filter(({m})=>m.type===type):rows,total}
  },[rowList,type])
  const last=Math.max(0,Math.ceil(rows.length/pageSize)-1)
  const index=Math.min(last,page)
  useLayoutEffect(()=>{
    if(!selected)return
    const i=rows.findIndex(({m})=>m.id===selected)
    if(i<0&&type){filter('');turn(Math.max(0,Math.floor((rowList.length-1-rowList.findIndex(m=>m.id===selected))/pageSize)))}
    else if(i>=0)turn(Math.floor(i/pageSize))
  },[selected])
  useEffect(()=>{
    const el=current.current
    if(el){
      el.scrollIntoView({block:'nearest'})
      if(el.dataset.type==='point'&&!el.querySelector('input')?.value)el.querySelector('input')?.focus({preventScroll:true})
    }
  },[selected,index,type])
  return <div className="ps-notes">
    <div className="ps-strip"><strong>주석 {rowList.length}개 · 계수 {total}개</strong>
      <button aria-pressed={showLabels} onClick={labels}>{showLabels?<Eye/>:<EyeOff/>}{showLabels?'표시':'숨김'}</button></div>
    {!rowList.length&&<p className="ps-empty">도구 모음에서 자, 사각형, 다각형, 펜, 메모 또는 계수를 선택하세요.</p>}
    {(rowList.length>pageSize||type)&&<div className="ps-page">
      <select aria-label="주석 종류" value={type} onChange={e=>{filter(e.target.value);turn(0)}}>
        <option value="">전체 도구</option>
        {inkTypes.map(t=><option key={t} value={t}>{toolName[t]}</option>)}
      </select>
      <button title="주석 이전 페이지" disabled={!index} onClick={()=>turn(index-1)}><ChevronLeft/></button>
      <span>{index+1} / {last+1}</span>
      <button title="주석 다음 페이지" disabled={index>=last} onClick={()=>turn(index+1)}><ChevronRight/></button>
    </div>}
    {!!type&&!rows.length&&<p className="ps-empty">선택한 도구로 남긴 주석이 없습니다.</p>}
    {rows.slice(index*pageSize,index*pageSize+pageSize).map(({m,number,count})=>{
      const p=center(m)
      return <div key={m.id} data-type={m.type} ref={selected===m.id?current:null} className={'ps-line'+(selected===m.id?' selected':'')}>
        <button onClick={()=>locate(m)} title="주석으로 이동"><i style={{background:m.stroke}}/>{number}</button>
        <div><button title="주석으로 이동" onClick={()=>locate(m)}>{toolName[m.type]} {measurement(m)||(m.type==='count'?'#'+count:Math.round(p.x)+', '+Math.round(p.y)+' µm')}</button>
          <input aria-label="주석 내용" placeholder="설명 입력" maxLength={140} value={m.label} onChange={e=>edit(m.id,e.target.value)} onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}/></div>
        <button title="주석 삭제" onClick={()=>remove(m.id)}><Trash2/></button>
      </div>
    })}
  </div>
}

const Contents=memo(function Contents(props:Props){
  const {current:id,book,go,anatomy,tab,choose,hide,masked,reveal}=props
  const r=readingFor(id)
  const {credit,link}=pairFor(id)
  const topic=scanTopic(id)
  return <aside className="ps-dock" aria-label="표본 탐색">
    <div className="ps-dock-head">{dockTabs.map(t=><button key={t} aria-pressed={tab===t} onClick={()=>choose(t)}>{t}
      {t==='주석'&&props.marks.some(m=>m.key===id)?' '+props.marks.filter(m=>m.key===id).length:''}</button>)}
      <button title="탐색 패널 닫기" onClick={hide}><X/></button>
    </div>
    <div className="ps-dock-scroll">
      {tab==='슬라이드'?<Tray {...props}/>:tab==='관찰점'?<Spots {...props}/>:<Notes key={id} {...props}/>}
      {masked?<div className="ps-mask"><p>조직의 배열과 핵 모양을 먼저 기술해 보세요.</p><button onClick={reveal}>표본명과 해설 보기</button></div>:
        tab==='슬라이드'&&<>
          <Drawer title="관찰 가이드" icon={BookOpenText} action={()=>book(r?'read/'+r.key:'models/'+topic)} label="사전">
            <div className="ps-guide">
              <p>{kind(id)==='정상 참고'?r?.normal??fields(id)[0].note:r?.low??fields(id)[0].note}</p>
              <div className="ps-locations">{fields(id).map((f,i)=><button key={i} title={f.note} onClick={()=>props.visit(i)}><LocateFixed/>{f.title}</button>)}</div>
            </div>
          </Drawer>
          <Drawer title="3D 해부 · 조직" icon={Box} action={()=>book('models/'+topic)} label="모델 목록">
            <AnatomyDock label={organName(id)} id={id} go={go} anatomy={anatomy}/>
          </Drawer>
          <div className="ps-related">
            <button onClick={()=>book(stainPath(r))}><FlaskConical/>염색·검사</button>
            <button onClick={()=>go('blood')}><Microscope/>혈액도말</button>
            <button onClick={()=>book('mol'+(r?.pdb?'/'+r.pdb:''))}><Dna/>분자기전</button>
          </div>
        </>}
    </div>
    <a className="ps-credit" href={link} target="_blank" rel="noreferrer">표본 출처　{credit}<ArrowUpRight/></a>
  </aside>
})

// Only the active slide, its metadata or its annotations change this panel.
// Keep click handlers current without rebuilding the list on every camera move.
export default function Dock(props:Props){
  const latest=useRef(props)
  useLayoutEffect(()=>{latest.current=props})
  const actions=useMemo<Pick<Props,'open'|'toggleStar'|'choose'|'hide'|'files'|'spot'|'edit'|'remove'|'locate'|'visit'|'recall'|'rename'|'discard'|'reveal'|'labels'|'book'|'go'|'anatomy'>>(()=>({
    open:(...a)=>latest.current.open(...a),
    toggleStar:(...a)=>latest.current.toggleStar(...a),
    choose:(...a)=>latest.current.choose(...a),
    hide:(...a)=>latest.current.hide(...a),
    files:(...a)=>latest.current.files(...a),
    spot:(...a)=>latest.current.spot(...a),
    edit:(...a)=>latest.current.edit(...a),
    remove:(...a)=>latest.current.remove(...a),
    locate:(...a)=>latest.current.locate(...a),
    visit:(...a)=>latest.current.visit(...a),
    recall:(...a)=>latest.current.recall(...a),
    rename:(...a)=>latest.current.rename(...a),
    discard:(...a)=>latest.current.discard(...a),
    reveal:(...a)=>latest.current.reveal(...a),
    labels:(...a)=>latest.current.labels(...a),
    book:(...a)=>latest.current.book(...a),
    go:(...a)=>latest.current.go(...a),
    anatomy:(...a)=>latest.current.anatomy(...a)
  }),[])
  return <Contents {...props} {...actions}/>
}
