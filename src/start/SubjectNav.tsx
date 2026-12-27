import {useLayoutEffect,useRef,useState} from 'react'
import {ChevronDown,ChevronRight,ChevronUp,FolderOpen} from 'lucide-react'
import subjects from '../../PLAN.md?subjects-index'
import {normalize} from '../normalize'
import {loadView} from '../loadView'
import type {Subject} from './subjects'
import type {Leave} from './history'
import './subjects.css'

const tabs=['장기','세포','조직','병리·검사']
const terms=subjects.map(s=>({subject:s,words:[s.name,...s.aliases.split('|')].map(normalize)}))
const sections=tabs.map(tab=>{
  const groups=new Map<string,Subject[]>()
  for(const s of subjects.filter(s=>s.tab===tab)){
    if(!groups.has(s.group))groups.set(s.group,[])
    groups.get(s.group)!.push(s)
  }
  if(tab==='세포')return ['대표 세포','혈액 세포','세포 구조 · 소기관'].map(g=>[g,groups.get(g)!] as const)
  return [...groups.entries()]
})
export const subjectFor=(key:string)=>subjects.find(s=>s.key===key)
export const SubjectView=loadView(()=>import('./SubjectView'),<p role="status" className="sh-busy">주제별 자료를 불러오는 중…</p>)
if(location.hash.startsWith('#start/topic/'))SubjectView.prepare()

export function Suggestions({query,go}:{query:string;go:Leave}){
  const q=normalize(query)
  if(!q)return null
  // A lesson code keeps its direct viewer shortcut even if it also names a subject.
  const code=/^[a-z]+\d+$/i.test(q)
  const matches=terms.map(({subject,words})=>({subject,rank:normalize(subject.name)===q?0:words.includes(q)?1:
    words.some(t=>t.startsWith(q))?2:q.length>1&&words.some(t=>t.includes(q))?3:4}))
    .filter(m=>m.rank<4).sort((a,b)=>a.rank-b.rank).slice(0,6)
  return matches.length?<div className="su-matches"><strong><FolderOpen/>주제별 자료</strong>
    {matches.map(({subject:s,rank})=><button key={s.key} data-exact={rank<=1&&!code} onClick={()=>go('start/topic/'+s.key)}>{s.name}<ChevronRight/></button>)}
  </div>:null
}

export function SubjectNav({active,go}:{active?:Subject;go:Leave}){
  const [tab,select]=useState(tabs.indexOf(active?.tab??'장기'))
  const [open,toggle]=useState(!active)
  const [all,show]=useState(!!active)
  const list=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const root=list.current,button=root?.querySelector<HTMLElement>('[aria-current]')
    if(!root)return
    root.scrollTop=button?Math.max(0,button.offsetTop-root.clientHeight/2):0
  },[tab,open,active])
  return <aside className="su-sidebar" aria-label="주제 선택" data-open={open} data-all={all}>
    {active&&<button className="su-mobile" aria-expanded={open} onClick={()=>toggle(!open)}>
      <span>{active.tab}</span><strong>{active.name}</strong>주제 변경{open?<ChevronUp/>:<ChevronDown/>}
    </button>}
    <div className="su-nav">
      <div className="su-types" role="group" aria-label="주제 분류">
        {tabs.map((name,i)=><button key={name} aria-pressed={i===tab} onClick={()=>{select(i);show(i!==0)}}>{name}</button>)}
      </div>
      <div className="su-directory" ref={list}>
        {sections[tab].map(([heading,entries])=><section key={heading}>
          <h2>{heading}<small>{entries.length}</small></h2>
          <div className={heading==='전장 표본 보유'?'su-common':''}>
            {entries.map(s=><button key={s.key} aria-current={active?.key===s.key?'page':undefined}
              onFocus={SubjectView.prepare} onPointerEnter={SubjectView.prepare}
              onClick={()=>{if(active?.key===s.key)toggle(false);else go('start/topic/'+s.key)}}>
              {s.name}
            </button>)}
          </div>
        </section>)}
      </div>
      {tab===0&&<button className="su-unfold" aria-expanded={all} onClick={()=>show(!all)}>{all?'주요 장기만 보기':'다른 장기·부위 모두 보기'}{all?<ChevronUp/>:<ChevronDown/>}</button>}
    </div>
  </aside>
}
