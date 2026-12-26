import {memo,useEffect,useMemo,useRef,useState} from 'react'
import {ArrowUpRight,BookOpenText,ChevronLeft,ChevronRight,Columns2,FlaskConical,GraduationCap,Grid2X2,Info,Link2,Link2Off,Map,Minus,PanelLeft,Plus,RotateCcw,RotateCw,Square,X} from 'lucide-react'
import {clamp} from '../anatomy'
import {markers,marker,technique,label,notes,sets,imageFile,review} from './notes'
import type {Marker} from './fields'
import {FieldView,initialView,type Lens} from './FieldView'
import './panel.css'

const Topic=memo(function Topic({id,choose,go}:{id:Marker;choose:(k:Marker)=>void;go:(s:string)=>void}){
  const n=notes[id]
  return <div className="lp-detail">
    <h3>{label(id)}<span>{technique(id)}　{n.compartment}</span></h3>
    <p className="lp-role">{n.role}</p>
    <dl>
      <dt>무엇을 볼까</dt><dd>{n.look}</dd>
      <dt>대조할 구조</dt><dd>{n.check}</dd>
      <dt>해석할 때 주의할 점</dt><dd>{n.avoid}</dd>
    </dl>
    <button className="lp-link" onClick={()=>choose(n.partner)}><Columns2/>{label(n.partner)}와 나란히 보기</button>
    <button className="lp-link" onClick={()=>go('anatomy/lymph-node')}><BookOpenText/>림프절 해부 모형</button>
    <button className="lp-link" onClick={()=>go('HEM-01')}><FlaskConical/>림프절 조직 실습</button>
    <div className="lp-links">
      <a target="_blank" rel="noreferrer" href="https://doi.org/10.5045/br.2022.2022037">림프종 면역염색 기초<ArrowUpRight/></a>
      <a target="_blank" rel="noreferrer" href="https://doi.org/10.3390/cancers15082285">WHO 제5판 대형 B세포림프종<ArrowUpRight/></a>
    </div>
  </div>
})
function Question({index,move}:{index:number;move:(i:number)=>void}){
  const [guess,answer]=useState(-1)
  const [title,options,right,reason]=review[index]
  return <div className="lp-detail lp-question">
    <h3>판독 연습<span>{index+1} / {review.length}</span></h3>
    <p>{title}</p>
    {options.map((name,i)=><button key={name} aria-pressed={guess===i} data-correct={guess>=0&&i===right}
      onClick={()=>answer(i)}>{i+1}. {name}</button>)}
    {guess>=0&&<div role="status"><b>{guess===right?'맞았습니다.':(right+1)+'번을 다시 보세요.'}</b><p>{reason}</p></div>}
    <div className="lp-question-nav">
      <button onClick={()=>move((index+review.length-1)%review.length)}><ChevronLeft/>이전</button>
      <button onClick={()=>move((index+1)%review.length)}>다음<ChevronRight/></button>
    </div>
  </div>
}
type Props={route:string;close:()=>void;go:(s:string)=>void}
const start=(id:Marker):Marker[]=>id==='he'?['cd20','he']:['he',id]
export default function Panel({route,close,go}:Props){
  const modal=useRef<HTMLDialogElement>(null)
  const first=marker(route.split('/')[1])
  const [ids,list]=useState<Marker[]>(()=>start(first))
  const [active,select]=useState(1),[field,area]=useState(0),[only,expand]=useState(-1)
  const [sync,link]=useState(true),[aligned,align]=useState(true)
  const [poses,orient]=useState<Lens[]>(Array(4).fill(initialView))
  const [side,drawer]=useState<'left'|'right'|'none'>('none')
  const [q,ask]=useState(-1)
  const [hideLeft,left]=useState(false),[hideRight,right]=useState(false)
  const id=ids[active],v=poses[active],map=field<0
  useEffect(()=>{
    const el=modal.current!
    const title=document.title
    document.title='대형 B세포림프종 · 실제 염색 비교 — Patho Slide'
    el.showModal()
    return ()=>{el.close();document.title=title}
  },[])
  function target(i:number){
    select(i)
    if(only!==-1)expand(i)
  }
  function pose(i:number,v:Lens){orient(old=>old.map((p,k)=>sync||k===i?v:p))}
  function replace(k:Marker,i=active){
    const prev=ids.indexOf(k)
    if(prev!==-1&&i===active){target(prev)}
    else{
      const next=[...ids]
      if(prev!==-1)next[prev]=next[i]
      next[i]=k;list(next);target(i)
    }
    drawer('none')
  }
  function openGroup(next:Marker[],index=1){
    list(next);select(index);expand(-1);drawer('none')
  }
  function layout(n:number){
    if(n===ids.length&&only<0)return
    const next=n===1?[id]:[...ids.slice(0,n)]
    if(!next.includes(id))next[n-1]=id
    for(const k of markers)if(next.length<n&&!next.includes(k))next.push(k)
    orient(old=>[...next.map(k=>old[ids.indexOf(k)]??v),...Array(4-next.length).fill(v)])
    openGroup(next,next.indexOf(id))
  }
  function changeField(i:number){area(i);orient(Array(4).fill(initialView))}
  function reset(){changeField(0);align(true);link(true);expand(-1)}
  function toggle(which:'left'|'right'){
    if(matchMedia('(max-width: 990px)').matches)drawer(side===which?'none':which)
    else if(which==='left')left(!hideLeft)
    else right(!hideRight)
  }
  function quiz(i:number){
    ask(i);right(false)
    if(i>=0){openGroup(sets[i][1]);changeField(0)}
    if(matchMedia('(max-width: 990px)').matches)drawer('right')
  }
  const classes=['lp-body',hideLeft?'no-left':'',hideRight?'no-right':'','open-'+side].join(' ')
  const viewer=useMemo(()=>ids.map((k,i)=><FieldView key={i} id={k} idx={i} field={field} aligned={aligned}
    active={active===i} large={only===i} lens={poses[i]} onPick={()=>target(i)} onSelect={id=>{
      const prev=ids.indexOf(id),next=[...ids]
      if(prev!==-1)next[prev]=next[i]
      next[i]=id;list(next);target(i)
    }} onLarge={()=>{select(i);expand(only===i?-1:i)}} onField={changeField} onChange={p=>pose(i,p)}/>),
    [ids,field,aligned,active,only,poses,sync])
  return <dialog ref={modal} className="lp-panel" aria-label="림프종 염색 비교" onCancel={e=>{
    e.preventDefault()
    if(side!=='none')drawer('none')
    else if(only!==-1)expand(-1)
    else close()
  }}>
    <div className="lp-title"><FlaskConical/><h2>염색 비교</h2><b>DLBCL, NOS</b>
      <span>동일 증례　·　H&E 1　IHC 9　ISH 1</span>
      <button aria-pressed={q>=0} onClick={()=>quiz(q>=0?-1:0)}><GraduationCap/>{q>=0?'설명 보기':'판독 연습'}</button>
      <button title="염색 비교 닫기" onClick={close}><X/></button></div>
    <div className="lp-tools">
      <button title="염색 목록" onClick={()=>toggle('left')}><PanelLeft/></button>
      <button title="염색 보기 초기화" onClick={reset}><RotateCcw/></button>
      <i/>
      {([1,2,4] as const).map((n,i)=>{
        const Icon=[Square,Columns2,Grid2X2][i]
        return <button key={n} aria-pressed={(only===-1?ids.length:1)===n} title={n+'개 화면'} onClick={()=>layout(n)}><Icon/></button>
      })}
      <button title="배율과 상대 이동 연동" disabled={ids.length===1} aria-pressed={sync} onClick={()=>{if(!sync)orient(Array(4).fill(v));link(!sync)}}>{sync?<Link2/>:<Link2Off/>}<span>연동</span></button>
      <i/>
      <button disabled={map} title="표본 축소" onClick={()=>pose(active,{...v,scale:Math.max(.12,v.scale/1.25)})}><Minus/></button>
      <button title="원본 픽셀 크기로" disabled={map} onClick={()=>pose(active,{...v,scale:1})}>{map?'전체':Math.round(v.scale*100)+'%'}</button>
      <button disabled={map} title="표본 확대" onClick={()=>pose(active,{...v,scale:Math.min(4,v.scale*1.25)})}><Plus/></button>
      <button disabled={map} title="시계 방향으로 회전" onClick={()=>pose(active,{...v,turn:(v.turn+90)%360})}><RotateCw/></button>
      <button aria-pressed={aligned} title="조직 윤곽에 맞게 화면 방향 보정" onClick={()=>{align(!aligned);orient(Array(4).fill(initialView))}}>방향 보정</button>
      <i/>
      <button title="전체 조직에서 시야 찾기" aria-pressed={map} onClick={()=>changeField(map?0:-1)}><Map/><span>위치도</span></button>
      {[0,1,2].map(i=><button aria-pressed={field===i} key={i} onClick={()=>changeField(i)}>시야 {i+1}</button>)}
      <div/>
      <button title="판독 도움말" onClick={()=>toggle('right')}><Info/>설명</button>
    </div>
    <div className={classes}>
      {side!=='none'&&<button className="lp-shade" aria-label="서랍 닫기" onClick={()=>drawer('none')}/>}
      <aside className="lp-list">
        <div className="lp-head">표본 목록 <span>{markers.length}</span><button onClick={()=>drawer('none')}>닫기</button></div>
        <select aria-label="염색 조합 선택" value="" onChange={e=>{openGroup(sets[+e.target.value][1]);ask(-1)}}>
          <option value="" disabled>조합으로 열기</option>
          {sets.map(([s],i)=><option key={i} value={i}>{s}</option>)}
        </select>
        <div className="lp-strip">
          {markers.map(k=><button key={k} aria-current={id===k} onClick={()=>replace(k)}>
            <img className="lp-thumb" src={imageFile(k,'thumb')} decoding="async" alt=""/>
            <span><b>{label(k)}</b><small>{notes[k].compartment}</small></span>
            {ids.includes(k)&&<em>{ids.indexOf(k)+1}</em>}
          </button>)}
        </div>
      </aside>
      <main className="lp-board" data-count={ids.length} data-single={only+1}>{viewer}</main>
      <aside className="lp-guide">
        <div className="lp-head">{q<0?'판독 도움말':'연습 문제'}<button onClick={()=>drawer('none')}>닫기</button></div>
        {q<0?<Topic key={id} id={id} choose={k=>openGroup([id,k],0)} go={go}/>:<Question index={q} key={q} move={quiz}/>}
      </aside>
    </div>
    <div className="lp-bottom">
      <span>별도 절편 · 비슷한 구역의 상대 위치를 비교합니다. 개별 세포는 대응하지 않습니다.</span>
      <span>원본 0.2525 µm/px　·　휠 확대　·　Shift + 휠 회전</span>
      <a target="_blank" rel="noreferrer" href={'./specimens/markers.html#'+id}>NCI IDC · CC BY 4.0<ArrowUpRight/></a>
    </div>
  </dialog>
}
