import {memo} from 'react'
import {ArrowUpRight,BookOpen,Box,ChevronLeft,ChevronRight,Columns2,ExternalLink,Grid3X3,RotateCcw,ScanLine,Star,Tags,X} from 'lucide-react'
import {directory,families,poster} from './directory'
import {cell,id,imagePath,label,list,number,partner,step,type Cell,type Ledger,type Mode} from './study'
import {notes,sources} from './notes'
import {traces} from './traces'

type ListProps={c:Cell;ledger:Ledger;choose:(c:Cell)=>void}
type PaneProps=ListProps&{hide:()=>void}
export function Families({c,ledger,choose,hide}:PaneProps){
  return <aside className="bf-families" aria-label="세포 분류 목록">
    <div className="bf-head"><b>세포 분류</b><span>8종　320장</span><button title="분류 목록 접기" onClick={hide}><X/></button></div>
    {families.map(kind=>{
      const entry=directory[kind],seen=list(kind).filter(a=>ledger[id(a)]?.attempts).length
      return <button className="bf-type" key={kind} onClick={()=>choose(cell(kind))} aria-pressed={c.kind===kind}>
        <img src={poster(kind)} alt=""/>
        <span>{entry.ko}<small>{entry.en}</small></span>
        <small title={'분류 연습 '+seen+' / 40'}>{seen?seen+'/':''}40</small>
      </button>
    })}
    <div className="bf-index-title">표본 정보</div>
    <div className="bf-dataset">
      <strong>말초혈액 도말</strong>
      <p>May–Grünwald–Giemsa<br/>CellaVision DM96<br/>Hospital Clínic de Barcelona</p>
      <p>원본 360 × 363 px<br/>화면 확대율은 원본 픽셀 기준입니다. 실제 길이는 보정되지 않았습니다.</p>
      <a href="./specimens/blood.html" rel="noreferrer" target="_blank">Acevedo, 2020 · CC BY 4.0 <ExternalLink/></a>
    </div>
  </aside>
}

type RailProps=ListProps&{grid?:boolean;expand?:()=>void}
export const Rail=memo(function Rail({c,ledger,choose,grid,expand}:RailProps){
  const tiles=list(c.kind),base=grid?0:Math.max(0,Math.min(33,c.i-3))
  return <div className={grid?'bf-grid':'bf-reel'} aria-label={directory[c.kind].ko+' 사진 목록'}>
    {!grid&&<button aria-label="사진 목록 이전" className="bf-page" onClick={()=>choose(step(c,-7))}><ChevronLeft/></button>}
    {tiles.slice(base,base+(grid?40:7)).map(t=>{
      const r=ledger[id(t)]
      return <button className="bf-frame" key={id(t)} aria-label={label(t)} onClick={()=>choose(t)} aria-pressed={t.i===c.i}>
        <img alt="" src={imagePath(t)} loading={grid?'lazy':'eager'} decoding="async" fetchPriority="low"/>
        <span>{number(t)}</span>
        {r?.star&&<Star className="star"/>}{r?.retry&&<RotateCcw className="retry"/>}
      </button>
    })}
    {!grid&&<>
      <button aria-label="사진 목록 다음" className="bf-page" onClick={()=>choose(step(c,7))}><ChevronRight/></button>
      <button aria-label="사진 40장 펼치기" title="사진 40장 펼치기" className="bf-page" onClick={expand}><Grid3X3/></button>
    </>}
  </div>
})

export type Mark={on:boolean;index:number}
type GuideProps={
  c:Cell;mode:Mode;mark:Mark;tag:(index:number)=>void;hide:()=>void
  pair:(a:Cell,b:Cell)=>void;open:(mode:Mode)=>void;go:(path:string)=>void
}
export function Guide({c,mode,mark,tag,hide,pair,open,go}:GuideProps){
  const k=c.kind,d=directory[k],n=notes[k],section=mode==='section'
  const ref=mode==='model'||section
  return <aside key={k} className="bf-guide" aria-label="혈구 관찰 가이드">
    <div className="bf-head"><b>관찰 가이드</b><span>{ref?'대표 사진 01':number(c)+' / 40'}</span><button title="가이드 접기" onClick={hide}><X/></button></div>
    <article>
      <h3>{d.ko}<small>{d.en}</small></h3>
      {section?<div className="bf-caveat">
        <b>같은 절단면에서 찾기</b>
        <p>깊이 0%는 모형 중심입니다. 축과 각도를 고르고 단면을 누르면 3D에 같은 위치가 표시됩니다. 뒤로 돌리면 가려질 수 있습니다.</p>
        <p>단면은 모형에 색을 입힌 도해입니다. 도말 사진은 세포 두께가 겹쳐 보입니다.</p>
      </div>:<>
        <p>{n.look}</p>
        <h4>대표 사진 01의 관찰점</h4>
        {traces[k].points.map(([x,y,name,text],i)=><button className="bf-point" key={name} aria-pressed={!c.i&&mark.on&&mark.index===i}
          onClick={()=>tag(i)}><b>{i+1}</b><span>{name}{!c.i&&mark.on&&mark.index===i&&<small>{text}</small>}</span></button>)}
        <button className="bf-link" onClick={()=>tag(-1)}><Tags/>{c.i?'01에서 윤곽 확인':mark.on?'윤곽과 번호 숨기기':'윤곽과 번호 보이기'}</button>
      </>}
      {ref&&<div className="bf-caveat"><b>재구성 범위</b>
        <p>사진 01에서 세포와 {k==='platelet'?'과립의 분포':'핵의 윤곽'}를 참고했습니다. {k==='basophil'?'가려진 핵의 윤곽은 추정입니다. ':''}두께와 주름, 과립의 수와 위치는 교육용으로 설정했습니다.</p>
      </div>}
      {section&&<p>{n.look}</p>}
      <h4>무엇과 비교할까</h4><p>{n.compare}</p>
      <button className="bf-link" onClick={()=>pair(c,partner(c))}><Columns2/>{directory[d.pair].ko}와 나란히</button>
      <h4>해석할 때</h4><p>{n.context}</p>
      <p>{n.trap}</p>
      <h4>연계 실습</h4>
      {mode!=='model'&&<button className="bf-link" onClick={()=>open('model')}><Box/>대표 사진과 3D 모형</button>}
      {!section&&<button className="bf-link" onClick={()=>open('section')}><ScanLine/>세포 단면 실습</button>}
      <button className="bf-link" onClick={()=>go(d.lab)}><BookOpen/>{d.lab} · 연계 조직 실습</button>
      {k==='lymphocyte'&&<button className="bf-link" onClick={()=>go('panel')}><Columns2/>림프종 염색 비교</button>}
      <button className="bf-link" onClick={()=>go('atlas/hem/pbc-'+k)}><BookOpen/>사전 · {d.ko}</button>
      <h4>자료와 참고 문헌</h4>
      <p>8개 분류에서 각각 40장씩 선별했습니다. 실제 말초혈액의 분포와 다릅니다.</p>
      <a href={'./specimens/blood.html#'+id(c)} target="_blank" rel="noreferrer">Acevedo · CC BY 4.0 <ArrowUpRight/></a>
      {sources.map(([name,href])=><a href={href} key={href} target="_blank" rel="noreferrer">{name}<ArrowUpRight/></a>)}
    </article>
  </aside>
}
