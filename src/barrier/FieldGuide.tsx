import {ChevronLeft,ChevronRight,Eye,EyeOff} from 'lucide-react'
import type {Landmark} from './study'

type Props={
  name:string;lesson:{sites:Landmark[];intro:string};at:number;guide:(i:number)=>void
  blind:boolean;hide:(b:boolean)=>void
}
export function FieldGuide({name,lesson,at,guide,blind,hide}:Props){
  const landmark=lesson.sites[at],n=lesson.sites.length
  return <article>
        <div className="gb-guide">
          <b>관찰 지점</b>
          <button title="이전 관찰 지점" onClick={()=>guide(at<=0?n-1:at-1)}><ChevronLeft/></button>
          <select aria-label={name+' 관찰 지점'} value={at} onChange={e=>guide(+e.target.value)}>
            <option value={-1}>자유 탐색 · {n}곳</option>
            {lesson.sites.map((s,i)=><option key={s.label} value={i}>{i+1}{blind?'번 지점':'　'+s.label}</option>)}
          </select>
          <button title="다음 관찰 지점" onClick={()=>guide((at+1)%n)}><ChevronRight/></button>
          <button title="관찰 지점의 명칭과 설명 표시 전환" aria-pressed={blind} onClick={()=>{hide(!blind);if(!landmark)guide(0)}}>
            {blind?<Eye/>:<EyeOff/>}{blind?'해설':'가리기'}
          </button>
          {landmark&&!blind&&<small>{landmark.term}</small>}
        </div>
        <p>{!landmark?lesson.intro:blind?landmark.question:landmark.read}</p>
      </article>
}
