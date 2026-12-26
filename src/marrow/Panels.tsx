import {useEffect,useRef,useState} from 'react'
import {ArrowUpRight,ChevronLeft,ChevronRight,Dna,ExternalLink,Search,X} from 'lucide-react'
import {directory} from '../blood/directory'
import {branches,featureAt,lexicon,peripheral} from './atlas'
import {keys} from './dictionary'
import {cases,references} from './cases'
import {diagnoses,fields,labels} from './fields'
import {advance,byClass,consensus,defaults,describe,exemplars,firstOf,name,noAgreement,pad,sites,tally,tracks,unresolved,varied,
  type Filter,type Site} from './catalog'
import {Crop} from './Crop'

type Pick=(s:Site,filter?:Filter)=>void
const clean=(s:string)=>s.toLowerCase().replace(/[·\s_.:\-/]/g,'')

export function Film({at,select}:{at:Site;select:Pick}){
  const {field:f,index}=at
  const list=byClass[at.kind].filter(s=>s.index===index)
  // If the current label has few local examples, show adjacent annotations.
  const same=list.length>=4
  const set=same?list:sites.filter(s=>s.index===index)
  const first=clampIndex(set.indexOf(at)-3,set.length-7)
  const subset=set.slice(first,first+7)
  return <div className="mr-film">
    <div><strong>{same?'같은 분류':'주변 주석'}</strong><small>시야 {pad(index+1)}</small></div>
    {subset.map(s=><button key={s.id} aria-pressed={s===at} title={name(s.kind)+' · '+describe(s)}
      aria-label={name(s.kind)+' '+s.ordinal} onClick={()=>select(s)}>
      <Crop s={s} um={Math.max(18,1.55*Math.max(s.box[2]*f.step[0],s.box[3]*f.step[1]))}/>
      <span>{s.ordinal}</span>
    </button>)}
  </div>
}
const clampIndex=(x:number,max:number)=>Math.max(0,Math.min(max,x))
export function Ladder({at,index,set,select,close}:{at:Site;index:number;set:(i:number)=>void;select:Pick;close:()=>void}){
  const track=tracks[index]
  return <div className="mr-ladder">
    <div className="mr-row"><strong>성숙 단계</strong>
      <select aria-label="성숙 계열" value={index} onChange={e=>set(+e.target.value)}>
        {tracks.map((v,i)=><option value={i} key={v.title}>{v.title}</option>)}
      </select>
      <small>각 폭 {track.um} µm · 서로 다른 세포</small>
      <button title="단계 비교 닫기" aria-label="단계 비교 닫기" onClick={close}><X/></button>
    </div>
    <div className="mr-steps">
      {track.members.map((s,i)=><button key={s.id} aria-pressed={s===at} onClick={()=>select(s,'field')}
        title={name(s.kind)+' · '+describe(s)}><Crop s={s} um={track.um}/><span>{i+1}. {name(s.kind)}</span></button>)}
    </div>
    <p>{track.cue}</p>
  </div>
}

type SearchProps={at:Site;filter:Filter;select:Pick;visit:(n:number)=>void;close:()=>void;visible:boolean}
export function SearchPanel({at,filter,select,visit,close,visible}:SearchProps){
  const [kind,tab]=useState(false),[query,search]=useState('')
  const nav=useRef<HTMLDivElement>(null)
  const q=clean(query)
  const slides=fields.map((f,i)=>({f,i,title:featureAt(f.id)[0],note:cases[f.group]}))
    .filter(({title,note,i,f})=>!q||clean([pad(i+1),title,note.ko,note.abbr,diagnoses[f.group],note.genetics].join(' ')).includes(q))
  const groups=branches.map(({name,types})=>({name,entries:types.map(firstOf).filter(k=>{
    const t=lexicon(k)
    return !q||clean([name,t.ko,t.en,t.key].join(' ')).includes(q)
  })})).filter(g=>g.entries.length)
  useEffect(()=>{
    const el=nav.current
    if(!el||!visible)return
    const active=el.querySelector<HTMLButtonElement>('[aria-current=true]')
    if(active&&!query)active.scrollIntoView({block:'nearest'})
    else if(query)el.scrollTop=0
  },[at.index,at.kind,visible,query,kind])
  return <aside className="bf-families mr-nav">
    <div className="bf-head">
      <button aria-pressed={!kind} onClick={()=>tab(false)}>시야 {fields.length}</button>
      <button aria-pressed={kind} onClick={()=>tab(true)}>분류 {labels.length}</button>
      <button title="목록 닫기" aria-label="목록 닫기" onClick={close}><X/></button>
    </div>
    <label className="mr-search"><Search/><input type="search" value={query} onChange={e=>search(e.target.value)}
      aria-label="골수도말 검색" placeholder={kind?'세포명 · 한글 / 영문':'진단명 · 유전자 · 시야'}/></label>
    <div className="mr-list" ref={nav}>
      {!kind&&slides.map(({f,i,title,note},j)=><div key={i}>
        {slides[j-1]?.f.group!==f.group&&<h4 title={note.ko}>{note.abbr}<span>{note.ko}</span></h4>}
        <button aria-current={i===at.index} title={note.ko+' · '+title} onClick={()=>visit(i)}>
          <small>{pad(i+1)}</small><span>{title}</span><em>{f.boxes.length}</em>
        </button>
      </div>)}
      {kind&&groups.map(g=><div key={g.name}>
        <h4>{g.name}</h4>{g.entries.map(i=><button key={i} aria-current={i===at.kind}
          onClick={()=>select(i===at.kind&&filter===i?at:exemplars.get(i)!,i)}>
          <span>{name(i)}<small>{lexicon(i).en}</small></span><em>{byClass[i].length}</em>
        </button>)}
      </div>)}
      {!(kind?groups:slides).length&&<div className="bf-dataset">검색 결과가 없습니다.
        {!!(kind?slides:groups).length&&<button className="bf-link" onClick={()=>tab(!kind)}>{kind?'시야':'분류'} 검색 결과 보기</button>}
      </div>}
      <div className="bf-dataset">
        <strong>골수 흡인 도말 · Pappenheim</strong>
        <p>소아 백혈병 20표본의 발췌 시야입니다. 숫자는 표시된 주석 수이며 전체 세포 수나 질환 빈도와 다릅니다.</p>
        <button className="bf-link" onClick={()=>select(unresolved[0],'unresolved')}>합의 미도달 {unresolved.length}곳<ChevronRight/></button>
      </div>
    </div>
  </aside>
}

type GuideProps={at:Site;select:Pick;visit:(n:number)=>void;close:()=>void;go:(s:string)=>void;visible:boolean}
export function Guide({at,select,visit,close,go,visible}:GuideProps){
  const panel=useRef<HTMLElement>(null)
  const {kind,field,box}=at,{ko,en,look,pitfall}=lexicon(kind)
  const info=cases[field.group],pbc=peripheral(kind)
  const [diagnosis,view]=useState(false)
  const session=tally(at)
  const missing=kind===noAgreement
  useEffect(()=>{if(visible&&panel.current)panel.current.scrollTop=0},[at,visible,diagnosis])
  return <aside ref={panel} className="bf-guide mr-guide">
    <div className="bf-head">
      <button aria-pressed={!diagnosis} onClick={()=>view(false)}>세포 소견</button>
      <button aria-pressed={diagnosis} onClick={()=>view(true)}>증례 · 유전</button>
      <button onClick={close} title="해설 닫기" aria-label="해설 닫기"><X/></button>
    </div>
    {diagnosis?<article>
      <h3>{info.ko}<small>{diagnoses[field.group]}</small></h3>
      <p>{info.observe}</p>
      <h4>분자유전 · 분류</h4>
      <p>{info.genetics}</p>
      <div className="bf-caveat">진단명은 원자료의 증례 단위 기록입니다. 각 세포의 분류 및 일부 시야만으로 진단을 재구성할 수 없습니다.</div>
      <button className="bf-link" onClick={()=>visit(info.compare)}><ArrowUpRight/>비교 · {cases[fields[info.compare].group].abbr}</button>
      <button className="bf-link" onClick={()=>go('atlas/hem/'+keys[field.group])}><ArrowUpRight/>사전 · {info.abbr}</button>
      {field.group<=1&&<button className="bf-link" onClick={()=>go('atlas/mol/2HYY/pathway/1/variant')}><Dna/>BCR::ABL1 융합 기전</button>}
      <button className="bf-link" onClick={()=>go('HEM-03')}><ArrowUpRight/>골수 조직 단면 실습</button>
      <h4>원자료와 분류 참고 문헌</h4>
      {references.map(([text,doi])=><a key={doi} href={'https://doi.org/'+doi} target="_blank" rel="noreferrer">{text}<ExternalLink/></a>)}
    </article>:<article>
      <div className="mr-id"><span>원자료 주석</span><span>{pad(at.index+1)} / {at.ordinal}</span></div>
      <h3>{ko}<small>{en}</small></h3>
      <p>{look}</p>
      <div className="bf-caveat"><b>감별할 때</b><p>{pitfall}</p></div>
      <h4>개별 판독 기록 <small>총 {box.length-5}건</small></h4>
      <div className="mr-votes">
        {session.map(([k,n])=><div key={k} title={lexicon(k).en}><span>{name(k)}</span>
          <i>{Array.from({length:box.length-5},(_,idx)=><b key={idx} className={idx<n?'on':''}/>)}</i>
          <em>{n}건</em></div>)}
      </div>
      <p className="mr-explain">{missing?'연구팀이 최종 분류를 남기지 않은 지점입니다.':
        consensus(at)?'모든 기록이 최종 분류와 일치합니다.':'개별 기록과 최종 분류가 다릅니다. 최종 분류는 원본 합의 기록을 따릅니다.'}
        {' '}재검토를 포함해 집계한 건수입니다. 독립 판독이나 진단 확률을 뜻하지 않습니다.</p>
      {!missing&&<button className="bf-link" disabled={byClass[kind].length<2} onClick={()=>select(advance(byClass[kind],at,1),kind)}>
        <ChevronRight/>같은 분류 {byClass[kind].length}곳</button>}
      <button className="bf-link" onClick={()=>select(advance(unresolved,at,1),'unresolved')}><ChevronRight/>합의 미도달 {unresolved.length}곳</button>
      <h4>함께 보기</h4>
      <button className="bf-link" onClick={()=>view(true)}><ChevronRight/>{info.abbr} · 증례와 유전</button>
      <button className="bf-link" onClick={()=>go('blood'+(pbc?'/'+pbc+'/model':''))}><ArrowUpRight/>
        {pbc?'말초혈액 · '+directory[pbc].ko+' 3D':'말초혈액 도말 · 8개 군'}</button>
      <button className="bf-link" onClick={()=>go('atlas/hem/'+labels[kind])}><ArrowUpRight/>사전 · {ko}</button>
      <h4>시야 정보</h4>
      <small>표시 영역　{(1024*field.cols*field.step[0]).toFixed(1)} × {(1024*field.rows*field.step[1]).toFixed(1)} µm<br/>
        가로　{field.step[0].toFixed(5)} µm/px<br/>세로　{field.step[1].toFixed(5)} µm/px</small>
      <p className="mr-explain">상자는 원자료에서 지정한 위치입니다. 실제 세포 경계나 직경을 표시하지 않습니다.</p>
    </article>}
    <a className="mr-source" href="./specimens/marrow.html" target="_blank" rel="noreferrer">원본·선택 기준과 라이선스 <ExternalLink/></a>
  </aside>
}

export function Counter({at,filter,move,change}:{at:Site;filter:Filter;move:(n:number)=>void;change:(f:Filter)=>void}){
  const cls=typeof filter==='number'?filter:at.kind
  const list=filter==='field'?at.field.boxes:filter==='varied'?varied:filter==='unresolved'?unresolved:byClass[filter]
  const pos=filter==='field'?at.ordinal:(list as Site[]).indexOf(at)+1
  return <>
    <select aria-label="탐색 범위" value={filter} onChange={e=>{
      const choice=e.target.value
      change(choice==='field'||choice==='varied'||choice==='unresolved'?choice:+choice)
    }}>
      <option value="field">이 시야</option><option value="varied">판독 차이</option>
      <option value="unresolved">미합의</option><option value={cls}>같은 분류</option>
    </select>
    <button aria-label="이전 주석" title="이전 주석 ([)" disabled={list.length<2} onClick={()=>move(-1)}><ChevronLeft/></button>
    <output>{pos} / {list.length}</output>
    <button aria-label="다음 주석" title="다음 주석 (])" disabled={list.length<2} onClick={()=>move(1)}><ChevronRight/></button>
  </>
}
