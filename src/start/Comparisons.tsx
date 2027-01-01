import {ChevronRight} from 'lucide-react'
import type {Leave} from './history'
import type {Row} from './menu'
import {readPair,compare,interpretation} from './groups'
import {useThumbnails} from '../useThumbnails'

type Site={key:string;name:string}
const groups=[readPair,compare,interpretation]
const titles=['정상과 병변','증례 비교','검사 판독']
const guidance=[
  '같은 장기의 참고 표본과 병변을 같은 폭에서 대조',
  '감별에 도움이 되는 두 시야와 판단 근거',
  '검사 조합별 결과와 대조군, 해석 한계'
]
export function Criteria({rows}:{rows:Row[]}){
  const count=(filter:(row:Row)=>boolean)=>new Set(rows.filter(filter).map(r=>r.topic)).size
  return <details className="cp-info"><summary>비교 자료 선정 기준</summary>
    <ul>
      <li><b>정상과 병변</b> 정상 참고와 병변 전장 표본을 함께 제공하는 {count(r=>!!r.paired)}개 장기입니다. 서로 다른 검체를 시야 폭 800 또는 200 µm로 맞춥니다. 자궁 평활근종의 참고 사진은 자궁내막입니다.</li>
      <li><b>증례 비교</b> 공개 문헌의 사진에서 형태·분포·침윤 범위 등 감별의 근거를 나란히 볼 수 있는 사례를 골랐습니다.</li>
      <li><b>검사 판독</b> 염색이나 분자검사 결과를 다른 절편, 블록 또는 검사법과 대조할 수 있는 사례입니다. 증례 비교와 검사 판독은 총 {count(r=>!r.paired)}개 장기에 수록되어 있습니다.</li>
    </ul>
    <p>질환의 빈도나 중요도에 따른 순위는 없습니다. 빈칸은 이 앱에 해당 조합이 없다는 뜻입니다. 각 상세 화면에 검체 관계와 출처가 표시됩니다.</p>
  </details>
}

export function ComparisonTable({sites,rows,go}:{sites:Site[];rows:Row[];go:Leave}){
  const thumbs=useThumbnails()
  return <div className="cp-scroll" ref={thumbs}>
    <table className="cp-table" aria-label="장기별 비교 자료">
      <thead><tr><th scope="col">장기</th>
        {titles.map((title,i)=><th key={title} scope="col">{title}<small>{guidance[i]}</small></th>)}
      </tr></thead>
      <tbody>{sites.map(site=>{
        const items=rows.filter(row=>row.topic===site.key)
        if(!items.length)return null
        return <tr key={site.key}>
          <th scope="row"><button onClick={()=>go('start/topic/'+site.key)}>{site.name}<ChevronRight/></button></th>
          {groups.map((group,i)=>{
            const list=items.filter(row=>row.group===group)
            return <td key={group} data-empty={!list.length}>
              <span className="cp-title">{titles[i]}</span>
              <div>{list.length?list.map(r=><button key={r.key} className="cp-link" data-id={r.key} onClick={()=>go(r.path)} title={r.note}>
                {r.paired&&<span className="cp-thumb"><img alt="" data-src={r.poster}/><img alt="" data-src={r.paired}/></span>}
                {r.title.replace(site.name+' · ','')}<ChevronRight/>
              </button>):<span className="cp-empty" aria-label="자료 없음">—</span>}</div>
            </td>
          })}
        </tr>
      })}</tbody>
    </table>
  </div>
}
