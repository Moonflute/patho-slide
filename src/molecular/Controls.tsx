import type {ReactNode} from 'react'
import {ChevronRight,ExternalLink,Minus,Plus,RotateCcw} from 'lucide-react'
import {pockets,pairText} from './pockets'
import {comparison} from './comparison'
import {structures,type Pdb} from './structures'

export type Mode='ribbon'|'atoms'|'compare'|'pathway'
export type ModeLink=(mode:Mode,site:number)=>void
export function Zoom({factor,zoom,reset}:{factor:number;zoom:(n:number)=>void;reset:()=>void}){
  return <div className="rb-zoom">
    <button aria-label="분자 축소" onClick={()=>zoom(.8)}><Minus/></button>
    <output>{Math.round(100*factor)}%</output>
    <button aria-label="분자 확대" onClick={()=>zoom(1.25)}><Plus/></button>
    <button aria-label="분자 초기화" onClick={reset}><RotateCcw/></button>
  </div>
}

export function SiteList({id,selected,choose,children,linked=false}:{
  id:Pdb;selected:number;choose:(i:number)=>void;children?:ReactNode;linked?:boolean
}){
  const detail=pockets[id],table=structures[id],study=linked?comparison(id):undefined
  return <aside className="ma-index" aria-label="분자 관찰 지점">
    <div className="ma-title">{linked?'같은 방향에서 비교':'관찰 지점'}<span>{study?study.ligands.join(' / '):'원자 중심 간 거리'}</span></div>
    {detail.labels.map((title,i)=><button key={i} onClick={()=>choose(i)} aria-pressed={i===selected}>
      <b>{i+1}</b>
      <strong>{study?.codes[0]==='4OBE'&&i===2?'Switch II · 인산기':title}</strong>
      <output>{study?study.codes.map(k=>structures[k].targets[i][3].toFixed(2)).join(' / '):table.targets[i][3].toFixed(2)} Å</output>
      {!linked&&<small>{pairText(table.labels[i])}</small>}
    </button>)}
    <div className="ma-inspect">{children}</div>
  </aside>
}
export function Details({id,site,open}:{id:Pdb;site:number;open?:ModeLink}){
  return <>
    <p>{pockets[id].notes[site]}</p>
    {open&&<button className="ma-go" onClick={()=>open('atoms',site)}>원자쌍 확대<ChevronRight/></button>}
  </>
}
export function Provenance({id}:{id:Pdb}){
  const info=structures[id]
  return <a href={'https://www.rcsb.org/structure/'+id} target="_blank" rel="noreferrer"
    title={'X선 결정 구조 · 선택 범위의 비수소 원자 '+info.count.toLocaleString('en-US')+'개'}>
    PDB {id} · {info.resolution.toFixed(2)} Å <ExternalLink/>
  </a>
}
