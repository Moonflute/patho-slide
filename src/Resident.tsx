import {useEffect,useState,type ReactNode} from 'react'
import {BookOpenText,ChevronRight,ExternalLink} from 'lucide-react'
import type {Stain} from './anatomy'
import {usePageBack} from './usePageBack'
import Missing from './Missing'
import './resident.css'

export type Props={path:string;close:()=>void;go:(code:string,stain?:Stain,field?:{point:number;um:number})=>void}
export type Jump=(tab:string,key:string)=>void
export function Source({href,children}:{href:string;children:ReactNode}){
  return <a target="_blank" rel="noreferrer" href={href}>{children}<ExternalLink/></a>
}
export function Heading({title,sub,children}:{title:string;sub:string;children?:ReactNode}){
  return <div className="rb-heading"><div><h3>{title}</h3><span>{sub}</span></div>{children}</div>
}
export function Notes({rows}:{rows:[string,string][]}){
  return <dl className="rb-notes">{rows.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
}

type Article=Props&{
  name:string;list:string;items:readonly {id:string;title:string}[]
  subject?:string;initialTail?:string
  children:(jump:Jump,tail:string,change:(tail:string)=>void)=>ReactNode
}

// Each article imports only its own directory. The path, item picker and
// intra-article view updates behave identically across the five collections.
export default function Resident({path,close,go,name,list,items,subject,initialTail='',children}:Article){
  const [,area,key]=path.split('/')
  const [tail,setTail]=useState(initialTail)
  const current=items.find(i=>i.id===key)
  useEffect(()=>{
    if(current)document.title=current.title+' · '+name+' — Patho Slide'
  },[current?.title,name])
  usePageBack(close)
  if(!current)return <Missing list={'start/'+list} label={name+' 목록'}/>
  function jump(tab:string,id:string){go('atlas/'+tab+'/'+id)}
  function change(next:string){
    setTail(next)
    const to='#atlas/'+area+'/'+key+(next?'/'+next:'')
    if(location.hash!==to)history.replaceState(history.state,'',location.pathname+location.search+to)
  }
  return <main className="resident" aria-label="병리 사전" tabIndex={-1}>
    <nav className="rb-path" aria-label="현재 위치">
      <button onClick={()=>go('atlas')}><BookOpenText/>병리 사전</button>
      <ChevronRight/><button onClick={()=>go('start/'+list)}>{name} 목록</button>
      <ChevronRight/><select aria-label={name+' 항목 선택'} value={key} onChange={e=>jump(area,e.target.value)}>
        {items.map(({id,title})=><option key={id} value={id}>{title}</option>)}
      </select>
      {subject&&<button className="rb-related" onClick={()=>go(subject)}>관련 주제<ChevronRight/></button>}
    </nav>
    <div className="rb-detail">
      <div className="rb-article">{children(jump,tail,change)}</div>
    </div>
    <div className="rb-footer">교육용 자료 · 환자 진단 및 치료 결정에 사용할 수 없습니다.</div>
  </main>
}
