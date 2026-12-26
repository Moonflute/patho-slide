import {useState} from 'react'
import {Download,LocateFixed,Save,Trash2} from 'lucide-react'
import {type Entry,roles,issues,keepEntry,reviewBundle,type PositionLog,type ViewLog} from './record'
import type {Course} from './directory'
import {observations} from './observations'
import type {Pair} from './studies'
type Props={
  id:Course;fields:Pair;views:ViewLog;marks:PositionLog;rows:Entry[]
  commit:(rows:Entry[])=>boolean;restore:(row:Entry)=>void
}
function exportRows(rows:Entry[]){
  const base=new URL('./',location.href).href
  const blob=new Blob([JSON.stringify(reviewBundle(rows,base),null,2)],{type:'application/json'})
  const a=document.createElement('a'),url=URL.createObjectURL(blob)
  a.href=url
  a.download='patho-slide-cases-'+new Date().toISOString().slice(0,10)+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),2500)
}
export default function ReviewBook({id,fields,views,marks,rows,commit,restore}:Props){
  const [role,declare]=useState<Entry['role']>(roles[0])
  const [issue,assess]=useState<Entry['issue']>(issues[0])
  const [evidence,describe]=useState('')
  const [limitation,flag]=useState('')
  const [msg,status]=useState('')
  const [remove,confirm]=useState<Entry>()
  const current=rows.filter(item=>item.id===id)
  function record(){
    if(!evidence.trim()){status('두 시야에서 직접 본 근거를 적으세요.');return}
    if(issue!=='근거 확인'&&!limitation.trim()){status('판단의 한계나 수정할 지점을 함께 적으세요.');return}
    if(rows.length>=240){status('기록 240건을 모두 사용했습니다. 내보내고 필요 없는 기록을 선택해 지워 주세요.');return}
    const time=new Date().toISOString()
    let entry:Entry
    try{entry=keepEntry({time,id,fields,views,marks,role,issue,evidence,limitation})}
    catch{status('글자 수와 특수 문자를 확인하세요.');return}
    const ok=commit([entry,...rows])
    status(ok?'두 시야와 근거를 이 브라우저에 저장했습니다.':'이 창에서만 보입니다. 닫기 전에 JSON으로 내보내세요.')
    describe('')
    flag('')
    confirm(undefined)
  }
  return <section className="dx-record" aria-label="증례 검토 기록">
    <div className="rb-buttons">
      <strong>검토 기록</strong>
      <span>이 과제 {current.length}건 · 전체 {rows.length}건</span>
      <button disabled={!rows.length} onClick={()=>exportRows(rows)}><Download/>전체 기록 JSON</button>
    </div>
    <p>현재 두 시야와 표시 위치, 작성 시각이 함께 저장됩니다. 이름과 환자 정보는 적지 마세요. 역할은 본인이 선택하며 검수 인증으로 쓰이지 않습니다.</p>
    <div className="dx-form">
      <label>검토자 역할<select value={role} onChange={e=>declare(e.target.value as Entry['role'])}>{roles.map(r=><option key={r}>{r}</option>)}</select></label>
      <label>검토 결과<select value={issue} onChange={e=>assess(e.target.value as Entry['issue'])}>{issues.map(r=><option key={r}>{r}</option>)}</select></label>
      <label>관찰 근거<textarea rows={2} maxLength={480} value={evidence} onChange={e=>describe(e.target.value)} placeholder="어느 시야의 어떤 구조가 근거인가요?"/></label>
      <label>한계와 수정 의견<textarea rows={2} maxLength={480} value={limitation} onChange={e=>flag(e.target.value)} placeholder="해상도, 표본 범위, 감별에 더 필요한 정보"/></label>
    </div>
    <div className="rb-buttons"><button onClick={record}><Save/>검토 저장</button><span role="status">{msg}</span></div>
    {current.map(r=><article key={r.time}>
      <div className="rb-buttons"><b>{r.issue}</b><small>{r.role} · {new Date(r.time).toLocaleString('ko-KR')}</small>
        <button title="저장한 두 시야 열기" onClick={()=>restore(r)}><LocateFixed/>시야 복원</button>
        {remove===r?<><button onClick={()=>{
          const ok=commit(rows.filter(o=>o!==r))
          status(ok?'선택한 기록을 지웠습니다.':'저장소를 갱신할 수 없습니다.')
          confirm(undefined)
        }}>삭제 확인</button><button onClick={()=>confirm(undefined)}>취소</button></>:<button title="이 검토 삭제" onClick={()=>confirm(r)}><Trash2/></button>}
      </div>
      <small>{r.fields.map((k,i)=>(i?'B':'A')+' · '+observations[k].title).join('　')}</small>
      <p>{r.evidence}</p>
      {r.limitation&&<p>검토 의견　{r.limitation}</p>}
    </article>)}
  </section>
}
