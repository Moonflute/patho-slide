import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ChevronLeft,ChevronRight,ExternalLink,Search,X,BookOpenText} from 'lucide-react'
import {sections} from '../guide'
import {contents,numberOf,pageOf,searchChapters,type Entry} from './index'
import {references} from './references'
import {Illustration} from './Illustration'
import type {Block} from './schema'
import './reader.css'

function Passage({block}:{block:Block}){
  if(block[0]==='figure')return <Illustration kind={block[1]}/>
  if(block[0]==='table'){
    const [,caption,columns,...rows]=block
    return <table>
      <caption>{caption}</caption>
      <thead><tr>{columns.map(x=><th scope="col" key={x}>{x}</th>)}</tr></thead>
      <tbody>{rows.map(([heading,...cells],i)=><tr key={i}>
        <th scope="row">{heading}</th>{cells.map((x,k)=><td key={k}>{x}</td>)}
      </tr>)}</tbody>
    </table>
  }
  const [kind,heading,...parts]=block
  const equation=kind==='math'?parts.shift():null
  return <div className="dt-passage">
    <h3>{heading}</h3>
    {equation&&<div className="dt-equation">{equation}</div>}
    {parts.map((p,i)=><p key={i}>{p}</p>)}
  </div>
}

function ChapterText({entry,compact}:{entry:Entry;compact:boolean}){
  const {id,index,lab,title,question,blocks,review,answer,sources}=entry
  const target=useRef<HTMLDivElement>(null)
  const [shown,show]=useState(false)
  const destination=compact?pageOf(id):'#start/digital/'+id
  const label=compact?'교재에서 열기':lab+' 실습'
  const headings=blocks.flatMap((b,i)=>b[0]==='text' || b[0]==='math'?[{i,title:b[1]}]:[])
  function jump(i:number){
    const el=target.current?.children[i] as HTMLElement|undefined
    if(el){
      el.focus({preventScroll:true})
      el.scrollIntoView({block:'start'})
    }
  }
  return <div className="dt-chapter" data-chapter={id}>
    <div className="dt-bar">
      <span>{sections[Math.floor(index/4)]}　/　{numberOf(index)}장</span>
      <a href={destination}>{label}<ChevronRight/></a>
    </div>
    <div className="dt-main">
      <h2>{title}</h2>
      <p className="dt-case">{question}</p>
      <div className="dt-outline">
        <button aria-expanded={shown} onClick={()=>show(!shown)}><BookOpenText/>이 장의 소제목 {headings.length}개 <span>{shown?'접기':'보기'}</span></button>
        {shown&&<div>{headings.map(({title,i})=><button key={i} onClick={()=>jump(i)}>{title}</button>)}</div>}
      </div>
      <div ref={target}>{blocks.map((block,i)=><div className="dt-block" tabIndex={-1} key={i}><Passage block={block}/></div>)}</div>
      <div className="dt-response"><h3>첫 사례로 돌아가면</h3><p>{answer}</p></div>
      <details className="dt-review"><summary><b>생각해 볼 문제</b>{review[0]}</summary><p>{review[1]}</p></details>
      <div className="dt-sources"><h3>근거와 더 읽을 자료</h3>
        {sources.map(key=>{
          const [title,href]=references[key]
          return <a key={key} href={href} target="_blank" rel="noreferrer">{title}<ExternalLink/></a>
        })}
      </div>
      <div className="dt-actions">
        <button onClick={()=>target.current?.closest('.dt-chapter')?.scrollIntoView({block:'start'})}>맨 위로</button>
        <a href={destination}>{label}<ChevronRight/></a>
      </div>
    </div>
  </div>
}

function Directory({entry}:{entry:Entry}){
  const [query,search]=useState(''),[open,expand]=useState(false)
  const input=useRef<HTMLInputElement>(null)
  const list=useRef<HTMLDivElement>(null)
  const matches=searchChapters(query)
  useLayoutEffect(()=>{
    const node=list.current
    if(!node)return
    const item=node.querySelector<HTMLElement>('[aria-current=page]')
    node.scrollTop=query||!item?0:Math.max(0,item.offsetTop+item.offsetHeight-node.clientHeight+8)
  },[open,entry,query])
  return <aside className="dt-directory" data-open={open}>
    <button className="dt-show" aria-expanded={open} aria-controls="dt-index" onClick={()=>expand(!open)}>
      <BookOpenText/>이론 목차 · {numberOf(entry.index)} {entry.name}<span>{open?'닫기':'보기'}</span>
    </button>
    <div id="dt-index">
      <div className="dt-topline">이론 목차<small>{contents.length}장</small></div>
      <div className="dt-search"><Search/>
        <input ref={input} type="search" aria-label="교재 본문과 용어 검색" placeholder="본문·용어 검색" value={query} onChange={e=>search(e.target.value)}
          onKeyDown={e=>{
            if(e.nativeEvent.isComposing)return
            if(e.key==='Escape')search('')
            if(e.key==='Enter')list.current?.querySelector<HTMLAnchorElement>('a')?.click()
          }}/>
        {!!query&&<button aria-label="검색 지우기" onClick={()=>{search('');input.current?.focus()}}><X/></button>}
      </div>
      {query&&<div role="status">{matches.length?'검색 결과 '+matches.length+'장':'해당하는 장이 없습니다.'}</div>}
      <div ref={list} className="dt-list">
        {sections.map((s,i)=>{
          const group=matches.filter(c=>Math.floor(c.index/4)===i)
          return group.length>0&&<div key={s}>
            <strong>{i+1}부　{s}</strong>
            {group.map(c=><a href={pageOf(c.id)} key={c.id} aria-current={entry===c?'page':undefined}
              onClick={()=>{expand(false);if(c===entry)document.querySelector('.sh-scroll')?.scrollTo(0,0)}}>
              <span>{numberOf(c.index)}</span>{c.name}</a>)}
          </div>
        })}
      </div>
    </div>
  </aside>
}

export default function Reader({chapter,compact=false}:{chapter?:string;compact?:boolean}){
  const entry=contents.find(c=>c.id===chapter)??contents[0]
  const {index}=entry
  useEffect(()=>{
    if(!compact)document.title=entry.name+' · 디지털병리·AI 이론 — Patho Slide'
  },[entry,compact])
  if(compact)return <ChapterText entry={entry} compact/>
  return <div className="dt-layout">
    <Directory entry={entry}/>
    <div className="dt-column">
      <ChapterText entry={entry} compact={false}/>
      <div className="dt-turn">
        {index>0?<a href={pageOf(contents[index-1].id)}><ChevronLeft/>{contents[index-1].name}</a>:<a href="#start/digital"><ChevronLeft/>기초 개념</a>}
        {index+1<contents.length?<a href={pageOf(contents[index+1].id)}>{contents[index+1].name}<ChevronRight/></a>:<a href={pageOf(contents[0].id)}>첫 장으로<ChevronRight/></a>}
      </div>
    </div>
  </div>
}
