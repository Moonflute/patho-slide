import {StepSlot} from '../tour/context'
import {dialogBack} from '../dialogBack'
import {memo,useEffect,useMemo,useRef,useState} from 'react'
import {ArrowUpRight,BookOpenText,ChevronLeft,ChevronRight,Columns2,FlaskConical,GraduationCap,Grid2X2,Info,Link2,Link2Off,Map,Minus,PanelLeft,Plus,RotateCcw,RotateCw,Share2,Square,X} from 'lucide-react'
import {initialView,bounded,readPanel,panelPath,type Lens} from './route'
import {markers,technique,label,notes,sets,imageFile,review} from './notes'
import type {Marker} from './fields'
import {FieldView} from './FieldView'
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
export default function Panel({route,close,go}:Props){
  const modal=useRef<HTMLDialogElement>(null)
  const [first]=useState(()=>readPanel(route))
  const [ids,list]=useState(first.ids)
  const [active,select]=useState(first.active),[field,area]=useState(first.field),[only,expand]=useState(first.only)
  const [sync,link]=useState(first.sync),[aligned,align]=useState(first.aligned)
  const [poses,orient]=useState(first.poses)
  const [side,drawer]=useState<'left'|'right'|'none'>(()=>first.q>=0&&matchMedia('(max-width: 990px)').matches?'right':'none')
  const [q,ask]=useState(first.q)
  const [copied,feedback]=useState('')
  const [hideLeft,left]=useState(false),[hideRight,right]=useState(false)
  const id=ids[active],v=poses[active],map=field<0
  useEffect(()=>{
    const el=modal.current!
    const title=document.title
    el.showModal()
    return ()=>{el.close();document.title=title}
  },[])
  useEffect(()=>{
    document.title=label(id)+' · '+(map?'전체 위치도':'시야 '+(field+1))+' · DLBCL 염색 비교 — Patho Slide'
  },[id,field])
  function path(){return panelPath({ids,active,field,only,sync,aligned,q,poses})}
  useEffect(()=>{
    const before=location.hash
    const timer=window.setTimeout(()=>{
      const hash='#'+path()
      if(location.hash===before&&before!==hash&&!(before==='#panel'&&hash==='#panel/cd20'))
        history.replaceState(history.state,'',hash)
    },115)
    return ()=>clearTimeout(timer)
  },[ids,active,field,only,sync,aligned,q,poses])
  useEffect(()=>{
    if(!copied)return
    const t=window.setTimeout(()=>feedback(''),3000)
    return ()=>clearTimeout(t)
  },[copied])
  async function share(){
    const url=new URL(location.href)
    url.hash=path()
    try{
      await navigator.clipboard.writeText(url.href)
      feedback('비교 시야 링크를 복사했습니다.')
    }catch{
      window.prompt('비교 시야 링크 복사',url.href)
    }
  }
  function target(i:number){
    select(i)
    if(only!==-1)expand(i)
  }
  function pose(i:number,view:Lens){
    const v=bounded(view,sync?ids:[ids[i]],aligned)
    orient(old=>old.map((p,k)=>sync||k===i?v:p))
    return v
  }
  function group(next:Marker[],keepById=false){
    const common=bounded(v,next,aligned)
    orient(old=>Array.from({length:4},(_,i)=>{
      if(sync)return common
      const k=next[i]
      return k?bounded(old[keepById?ids.indexOf(k):i]??v,[k],aligned):initialView
    }))
    list(next)
  }
  function replace(k:Marker,i=active){
    const prev=ids.indexOf(k)
    if(prev!==-1&&i===active){target(prev)}
    else{
      const next=[...ids]
      if(prev!==-1)next[prev]=next[i]
      next[i]=k;group(next);target(i)
    }
    drawer('none')
  }
  function openGroup(next:Marker[],index=1,keepById=false){
    group(next,keepById);select(index);expand(-1);drawer('none')
  }
  function layout(n:number){
    if(n===ids.length&&only<0)return
    const next=n===1?[id]:[...ids.slice(0,n)]
    if(!next.includes(id))next[n-1]=id
    for(const k of markers)if(next.length<n&&!next.includes(k))next.push(k)
    openGroup(next,next.indexOf(id),true)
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
      next[i]=id;group(next);target(i)
    }} onLarge={()=>{select(i);expand(only===i?-1:i)}} onField={changeField} onChange={p=>pose(i,p)}/>),
    [ids,field,aligned,active,only,poses,sync])
  return <dialog ref={modal} className="lp-panel" aria-label="림프종 염색 비교" {...dialogBack(()=>{
    if(side!=='none')drawer('none')
    else if(only!==-1)expand(-1)
    else close()
  },close)}>
    <StepSlot/>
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
      <button title="배율과 상대 이동 연동" disabled={ids.length===1} aria-pressed={sync} onClick={()=>{if(!sync)orient(Array(4).fill(bounded(v,ids,aligned)));link(!sync)}}>{sync?<Link2/>:<Link2Off/>}<span>연동</span></button>
      <i/>
      <button disabled={map} title="표본 축소" onClick={()=>pose(active,{...v,scale:Math.max(.12,v.scale/1.25)})}><Minus/></button>
      <button title="원본 픽셀 크기로" disabled={map} onClick={()=>pose(active,{...v,scale:1})}>{map?'전체':Math.round(v.scale*100)+'%'}</button>
      <button disabled={map} title="표본 확대" onClick={()=>pose(active,{...v,scale:Math.min(4,v.scale*1.25)})}><Plus/></button>
      <button disabled={map} title="시계 방향으로 회전" onClick={()=>pose(active,{...v,turn:(v.turn+90)%360})}><RotateCw/></button>
      <span className="lp-break"/>
      <button aria-pressed={aligned} title="조직 윤곽에 맞게 화면 방향 보정" onClick={()=>{align(!aligned);orient(Array(4).fill(initialView))}}>방향 보정</button>
      <i/>
      <button title="전체 조직에서 시야 찾기" aria-pressed={map} onClick={()=>changeField(map?0:-1)}><Map/><span>위치도</span></button>
      {[0,1,2].map(i=><button aria-pressed={field===i} key={i} onClick={()=>changeField(i)}>시야 {i+1}</button>)}
      <div/>
      <button title="비교 시야 링크 복사" onClick={share}><Share2/></button>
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
    {copied&&<output className="lp-copy">{copied}</output>}
    <div className="lp-bottom">
      <span>별도 절편 · 비슷한 구역의 상대 위치를 비교합니다. 개별 세포는 대응하지 않습니다.</span>
      <span>원본 0.2525 µm/px　·　휠 확대　·　Shift + 휠 회전</span>
      <a target="_blank" rel="noreferrer" href={'./specimens/markers.html#'+id}>NCI IDC · CC BY 4.0<ArrowUpRight/></a>
    </div>
  </dialog>
}
