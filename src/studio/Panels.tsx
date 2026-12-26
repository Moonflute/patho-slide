import {useEffect,useRef,useState,type ReactNode} from 'react'
import {ArrowRight,ArrowUpRight,BookOpenText,Check,ChevronLeft,ChevronRight,Columns2,CornerDownLeft,Dna,Eye,FlaskConical,Microscope,RotateCcw,Search,Star,X} from 'lucide-react'
import {pairFor,scans,type ScanKey} from '../wsi.ts'
import {categoryOptions,matchRows,options,organName,readingFor,SlideGlass,type FileProps} from './Dock'
import {kind,limits,scanKeys,scanNumber,slideName,stainFor} from './optics'
import {original,type Adjustment} from './Stage'

export function Window({title,close,children,wide=false}:{title:string;close:()=>void;children:ReactNode;wide?:boolean}){
  const ref=useRef<HTMLDialogElement>(null)
  useEffect(()=>{
    const dlg=ref.current!;dlg.showModal()
    return ()=>dlg.close()
  },[])
  return <dialog className={'ps-window'+(wide?' large':'')} ref={ref} aria-label={title} onCancel={close} onClick={e=>{
    if(e.target===ref.current&&!(e.target as HTMLDialogElement).matches(':hover'))close()
  }}>
    <div className="ps-win-head"><b>{title}</b><button aria-label="닫기" onClick={close}><X/></button></div>
    {children}
  </dialog>
}
export function Files({current,open,stars,toggleStar,close}:FileProps&{close:()=>void}){
  const [group,set]=useState(''),[filter,refine]=useState(''),[text,search]=useState(''),[picked,pick]=useState(current)
  const rows=matchRows(group,filter,text,stars)
  const id=rows.includes(picked)?picked:rows[0],entry=readingFor(id??current)
  const chosen=useRef<HTMLTableRowElement>(null)
  useEffect(()=>{chosen.current?.scrollIntoView({block:'nearest'})},[id])
  return <Window title="전장 슬라이드 보관함" wide close={close}>
    <div className="ps-archive">
      <div className="ps-file-filter">
        <div className="ps-query"><Search/><input autoFocus aria-label="표본 검색" placeholder="장기, 진단명, 표본 번호" value={text} onChange={e=>search(e.target.value)}
          onKeyDown={e=>{
            if(e.key==='Enter'&&id)open(id)
            if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();pick(rows[rows.indexOf(id)+(e.key==='ArrowDown'?1:-1)]??id)}
          }}/>{text&&<button title="검색 지우기" onClick={()=>search('')}><X/></button>}</div>
        <select aria-label="장기" value={group} onChange={e=>set(e.target.value)}><option value="">모든 장기</option>{options}</select>
        <select aria-label="분류" value={filter} onChange={e=>refine(e.target.value)}>{categoryOptions}</select>
        <span>{rows.length} / {scanKeys.length}</span>
      </div>
      <div className="ps-records">
        <div className="ps-table">
          <table><thead><tr><th>관심</th><th>번호</th><th>슬라이드</th><th>분류</th><th>염색</th></tr></thead><tbody>
            {rows.map(k=><tr ref={k===id?chosen:null} key={k} data-picked={k===id} onClick={()=>pick(k)} onDoubleClick={()=>open(k)}>
              <td><button title="즐겨찾기" className={stars.includes(k)?'set':''} aria-pressed={stars.includes(k)} onClick={e=>{e.stopPropagation();toggleStar(k)}}><Star fill={stars.includes(k)?'currentColor':'none'}/></button></td>
              <td>PS-{scanNumber(k)}</td>
              <td><button onClick={()=>pick(k)} onKeyDown={e=>{if(e.key==='Enter'&&id===k)open(k)}}><SlideGlass id={k}/>{slideName(k)}</button></td>
              <td>{kind(k)}</td><td>{stainFor(k)}</td></tr>)}
          </tbody></table>
          {!rows.length&&<p className="ps-empty">조건에 맞는 표본이 없습니다.</p>}
        </div>
        {id&&<div className="ps-selected-file">
          <img src={'./wsi/'+id+'/0/0/0.webp'} alt={slideName(id)}/>
          <h3>{slideName(id)}　{stainFor(id)}</h3><span>{organName(id)} · {kind(id)}</span>
          <dl>
            <dt>전체 영역</dt><dd>{(limits(id).w/1000).toFixed(2)} × {(limits(id).h/1000).toFixed(2)} mm</dd>
            <dt>개요 해상도</dt><dd>{scans[id].mpp.toFixed(3)} µm/px</dd>
            {id!=='colon'&&<><dt>두 관찰점</dt><dd>{(scans[id].mpp/4).toFixed(3)} µm/px</dd></>}
            <dt>자료 출처</dt><dd><a target="_blank" rel="noreferrer" href={pairFor(id).link}>{pairFor(id).credit}<ArrowUpRight/></a></dd>
          </dl>
          <p>{kind(id)==='정상 참고'?entry?.normal:entry?.low}</p>
        </div>}
      </div>
      <div className="ps-win-buttons"><span>두 번 클릭해 열기</span><button onClick={close}>취소</button>
        <button disabled={!id||id===current} onClick={()=>open(id,true)}><Columns2/>현재와 비교</button>
        <button className="ps-ok" disabled={!id} onClick={()=>open(id)}>열기<CornerDownLeft/></button></div>
    </div>
  </Window>
}

export function Help({close}:{close:()=>void}){
  return <Window title="슬라이드 뷰어 사용법" close={close}>
    <div className="ps-help">
      <h3>슬라이드 탐색</h3>
      <dl>{[
        ['휠 · 두 손가락','포인터를 기준으로 확대하거나 축소합니다.'],
        ['드래그 · 방향키','조직을 이동합니다. 주석 도구를 사용 중이면 오른쪽 버튼으로 드래그하세요.'],
        ['Shift + 휠','포인터를 중심으로 회전합니다.'],
        ['0 · 1 – 6','전체 영역 · 2×, 4×, 10×, 20×, 40×, 80×'],
        ['B · L','두 표본 비교 · 배율과 이동 거리 연동'],
        ['F · M','전체 화면 · 탐색도 켜기'],
        ['O · D','전장 슬라이드 보관함 · 병리 사전'],
        ['G · H','관찰점 저장 · 주석 표시 전환'],
      ].map(([a,b])=><div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
      <h3>측정과 기록</h3>
      <dl>{[
        ['V · A','이동 · 주석 선택. 선택한 주석은 드래그해 옮깁니다.'],
        ['R · T','길이 · 사각 면적을 드래그해 측정합니다.'],
        ['P','다각형 꼭짓점을 찍고 시작점이나 완료를 누릅니다.'],
        ['N · C · E','메모 · 계수 · 펜'],
        ['Ctrl Z · Ctrl Y','실행 취소 · 다시 실행'],
        ['Esc · Delete','현재 작업 취소 · 선택한 주석 삭제'],
      ].map(([a,b])=><div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>
      <h3>해상도와 판독 범위</h3>
      <p>배율 표시는 40×를 화면 한 픽셀당 0.25 µm로 정한 상대값입니다. 모니터의 물리적 배율과 다를 수 있습니다. 측정은 스캔에 기록된 픽셀 간격을 사용합니다.</p>
      <p>대장 점막 표본은 전체를 고해상도로 볼 수 있습니다. 다른 표본은 개요와 고해상도 관찰점 두 곳을 제공합니다. 디지털 확대는 추가 조직 정보를 만들지 않습니다.</p>
      <p>두 창은 각 표본의 기준 위치에서 상대 이동 거리를 맞춥니다. 서로 다른 검체는 조직학적으로 정합되지 않습니다. 일반 소견, 모델, 분자기전은 학습용 설명이며 해당 환자의 검사 결과가 아닙니다.</p>
      <p>주석과 관찰점은 이 브라우저에만 저장됩니다. 개인정보는 기록하지 마세요. 파일 메뉴의 내보내기로 보관하세요. 교육 전용이며 임상 진단에 사용할 수 없습니다.</p>
    </div>
    <div className="ps-win-buttons"><button className="ps-ok" onClick={close}>확인</button></div>
  </Window>
}

export function Display({value,set,close}:{value:Adjustment;set:(n:Adjustment)=>void;close:()=>void}){
  return <div className="ps-display">
    <div className="ps-strip"><strong>영상 표시 설정</strong><button aria-label="닫기" onClick={close}><X/></button></div>
    <div>{(['brightness','contrast','saturation'] as const).map((k,i)=><label key={k}>
      {['밝기','대비','채도'][i]}<input type="range" min={i===2?0:40} max={170} value={value[k]} onChange={e=>set({...value,[k]:+e.target.value})}/>
      <output>{value[k]}%</output></label>)}
      <button onClick={()=>set(original)}><RotateCcw/>원본으로</button>
    </div>
  </div>
}

const answers=['정상 참고','염증','양성','악성']
export function Guide({id,masked,reveal,book,start,close,next,visit}:{visit:(n:number)=>void;id:ScanKey;masked:boolean;reveal:()=>void;book:(s:string)=>void;start:()=>void;close:()=>void;next:()=>void}){
  const r=readingFor(id)
  const [answer,set]=useState(''),[step,change]=useState(0)
  const assessment=kind(id)
  const steps=['구조','세포','보조 검사']
  useEffect(()=>{set('');change(0)},[id,masked])
  return <div className="ps-inspector">
    <div className="ps-strip"><strong><Microscope/>{masked?'표본 분류 연습':'판독 가이드'}</strong><button title="가이드 닫기" onClick={close}><X/></button></div>
    {masked?<div className="ps-challenge">
      <p>조직 구조와 세포의 변화를 관찰하세요. 전체 표본에 붙은 교육용 분류를 예측해 보세요.</p>
      <div className="ps-locations"><button onClick={()=>visit(0)}>관찰점 1</button><button onClick={()=>visit(1)}>관찰점 2</button></div>
      {answers.map(a=><button key={a} aria-pressed={answer===a} onClick={()=>set(a)}>{a}{answer===a&&<Check/>}</button>)}
      <p>선택한 시야가 병변을 대표하지 않을 수 있습니다. 저배율부터 두 관찰점을 함께 확인하세요.</p>
      {answer&&<div className="ps-answer">
        <b>{assessment===answer?'자료의 분류와 일치합니다.':'자료의 분류는 '+assessment+'입니다.'}</b>
        <p>{assessment==='정상 참고'?r?.normal:r?.low}</p>
      </div>}
      <button onClick={reveal}><Eye/>표본명과 해설 보기</button>
      <button onClick={next}>다음 표본<ArrowRight/></button>
    </div>:<>
      <div className="ps-teach">
        <h3>{slideName(id)}</h3>
        <div className="ps-category">{organName(id)} · {assessment} · {stainFor(id)}</div>
        {r&&<>
          <div className="ps-steps">{steps.map((s,i)=><button key={s} aria-pressed={i===step} onClick={()=>change(i)}>{s}</button>)}</div>
          <h4>정상 구조</h4><p>{r.normal}</p>
          <h4>비교 병변　{r.title}</h4>
          {!step?<><b>저배율</b><p>{r.low}</p></>:step===1?<><b>고배율</b><p>{r.high}</p><b>감별할 때</b><p>{r.pitfall}</p></>:<>
            <b>염색과 판독</b><p>{r.panel}</p><b>분자유전학</b><p>{r.genetics}</p>
          </>}
          <div className="ps-step-nav"><button title="이전 단계" disabled={!step} onClick={()=>change(step-1)}><ChevronLeft/></button>
            <span>{step+1} / 3</span><button title="다음 단계" disabled={step===2} onClick={()=>change(step+1)}><ChevronRight/></button></div>
          <button onClick={()=>book('read/'+r.key)}><BookOpenText/>사전에서 두 조직 비교</button>
          {r.pdb&&<button onClick={()=>book('mol/'+r.pdb)}><Dna/>관련 분자기전</button>}
        </>}
        <button onClick={()=>book('stain'+(r?.stain?'/'+r.stain:''))}><FlaskConical/>염색·검사 자료</button>
        <p className="ps-disclosure">질환별 대표 소견을 설명합니다. 보고 있는 시야의 진단이나 해당 검체의 검사 결과를 의미하지 않습니다.</p>
      </div>
      <button className="ps-practice" onClick={start}>다른 표본으로 분류 연습<ArrowRight/></button>
    </>}
  </div>
}
