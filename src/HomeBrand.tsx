import {useState,type ReactNode} from 'react'
import {ChevronLeft} from 'lucide-react'

// The viewer URL remains shareable. Only this history entry remembers
// which subject opened it, and direct links keep their usual home action.
export function HomeBrand({children}:{children:ReactNode}){
  const [origin]=useState(()=>history.state?.psSubject)
  if(!origin||typeof origin.name!=='string'||typeof origin.key!=='string'||!/^[A-Za-z0-9-]+$/.test(origin.key))return children
  return <div className="ps-origin">
    <a aria-label="홈으로" title="홈으로" href="#start"><img src="./mark.svg" width="22" height="22" alt=""/></a>
    <a aria-label={origin.name+' 자료로 돌아가기'} title={origin.name+' 자료로 돌아가기'} href={'#start/topic/'+origin.key}>
      <ChevronLeft/><span>{origin.name}</span>
    </a>
  </div>
}
