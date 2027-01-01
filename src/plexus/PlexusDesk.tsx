import {lazy,Suspense,useRef} from 'react'
import {Box,Columns2,FlaskConical,Microscope} from 'lucide-react'
import {itemPath,sampleFor,specimens,source,type Specimen} from './directory'
import {dims} from './grid'
import {fields} from './fields'
import type {Cache} from './useField'
import Confocal from './Confocal'
import './plexus.css'

const Slides=lazy(()=>import('./Slides'))
type Props={id:Specimen;start?:string;link:(place:string)=>void;go:(path:string)=>void}
export function tabFor(start=''){
  return start==='compare'?'compare':/^wall(?:-|$)/.test(start)?'wall':/^biopsy(?:-|$)/.test(start)?'biopsy':'scan'
}
const names=[
  ['scan','3D와 단면',Box],['compare','네 시야 비교',Columns2],
  ['wall','근육층 비교',Microscope],['biopsy','직장 생검',FlaskConical]
] as const

function Compare({id,link}:Pick<Props,'id'|'link'>){
  return <div className="px-compare">
    <div className="px-comparison-grid">
      {specimens.map(s=>{
        const grid=fields[s.id],[w,h,d]=dims(s.id)
        const [x,y,z]=grid.origin
        return <button key={s.id} aria-pressed={id===s.id} onClick={()=>link('plexus/'+s.id)} title={s.label+' · 표시 영역을 입체로 열기'}>
          <header><strong>{s.label}</strong><span>{grid.native[2]}층 투영</span></header>
          <div className="px-box"><img src={source(s.id+'.webp')} alt={s.label+'의 전체 최대강도 투영'}/>
            <svg viewBox="0 0 900 900" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
              <rect x={x} y={y} width={w*2} height={h*2} fill="none" stroke="#0c1827" strokeWidth={6}/>
              <rect x={x} y={y} width={w*2} height={h*2} fill="none" stroke="#fff" strokeWidth={3}/>
              <path d="M32 845v10h127v-10" stroke="#fff" strokeWidth={5} fill="none"/>
              <text x="32" y="830" fill="white" fontSize={31}>100 μm</text>
            </svg>
          </div>
          <footer>테두리 안 {z+1}–{z+d}층 · 3D 열기 <Box/></footer>
        </button>
      })}
    </div>
    <section className="px-summary"><strong>같은 크기로 촬영한 네 위치</strong>
      <p>대조군 외 세 시야는 한 히르슈스프룽병 검체입니다. 눌러서 테두리 안을 3D로 여세요.</p>
      <p>채널별 최대강도 투영입니다. 깊이와 표시 범위가 달라 밝기나 세포 수는 비교할 수 없습니다.</p>
    </section>
  </div>
}

export default function PlexusDesk({id,start,link,go}:Props){
  const cache=useRef<Cache>(new Map())
  const last=useRef<{id:Specimen;slug:string}|null>(null)
  const section=tabFor(start)
  const select=(key:typeof section)=>{
    if(key===section)return
    const slug=key==='scan'?(last.current?.id===id?last.current.slug:''):key
    link('plexus/'+id+(slug?'/'+slug:''))
  }
  return <div className="px-desk">
    <div className="px-tabs" role="group" aria-label="대장 신경총">
      {names.map(([key,name,Icon])=><button key={key} data-mode={key} aria-pressed={section===key} onClick={()=>select(key)}><Icon/>{name}</button>)}
      <span className="px-fill"/>
      <span className="px-study-title">{section==='scan'?sampleFor(id).en:section==='compare'?'소아 결장 · 공초점 촬영':section==='wall'?'결장벽 종단면 · 별도 연구':'직장 생검 · 별도 연구'}</span>
      <button className="px-guide-link" title="병리 사전에서 장벽과 장신경총 보기" onClick={()=>go('start/topic/colon/GI-11')}>장벽·신경총 자료</button>
    </div>
    {section==='compare'?<Compare id={id} link={link}/>:section==='scan'?
      <Confocal key={id+':'+start} id={id} start={start} link={link} cache={cache.current} remember={slug=>{last.current={id,slug}}}/>:
      <Suspense fallback={<p className="px-note">현미경 사진 여는 중…</p>}>
        <Slides key={section} tab={section} path={itemPath(id)} start={start!} link={link} go={go}/>
      </Suspense>}
  </div>
}
