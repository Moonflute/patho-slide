import {useMemo} from 'react'
import {ArrowLeftRight,ChevronLeft,ChevronRight,Lightbulb,Scan} from 'lucide-react'
import {topics} from './Library'
import {PhotoField} from './PhotoField'
import {plate} from './plates'
import {choices,studies,type Study,type StudyID} from './foundations'

const ids=Object.keys(studies) as StudyID[]
const list=ids.map(id=>topics.find(t=>t.id===id)!)
function Diagram({id,index,choose,zoom,setZoom,label}:{
  id:StudyID;index:number;choose:(i:number)=>void;zoom:number;setZoom:(n:number)=>void;label:string
}){
  const source=useMemo(()=>{
    const el=document.createElement('canvas')
    el.width=1200;el.height=900
    const c=el.getContext('2d')!
    c.scale(2,2)
    plate(c,id,index,31)
    return el
  },[id,index])
  const items=choices(id)
  return <section className="work-pane">
    <header><b>{label}</b><select aria-label={label+' 도식 선택'} value={index} onChange={e=>choose(+e.target.value)}>
      {items.map((s,i)=><option value={i} key={s}>{s}</option>)}</select><small>교육용 도식</small></header>
    <PhotoField key={id+index} source={source} zoom={zoom} setZoom={setZoom} caption={id+' · '+items[index]}/>
    <div className="plate-choices">{items.map((name,i)=><button key={i} aria-pressed={i===index} onClick={()=>choose(i)}>{name}</button>)}</div>
  </section>
}
export default function StudyLab({value,set,go}:{value:Study;set:(next:Study)=>void;go:(id:string)=>void}){
  const {id,pair,left,right,zoom}=value
  const at=ids.indexOf(id),topic=list[at]
  const change=(patch:Partial<Study>)=>set({...value,...patch})
  const props={id,zoom,setZoom:(zoom:number)=>change({zoom})}
  return <main className="work-lab study-lab">
    <aside className="lab-side">
      <div className="lab-step">
        <button aria-label="이전 실습" disabled={!at} onClick={()=>go(ids[at-1])}><ChevronLeft/></button>
        <select aria-label="기초 실습 선택" value={id} onChange={e=>go(e.target.value)}>
          {list.map(t=><option key={t.id} value={t.id}>{t.id} · {t.name}</option>)}</select>
        <button aria-label="다음 실습" disabled={at===list.length-1} onClick={()=>go(ids[at+1])}><ChevronRight/></button>
      </div>
      <small>{topic.group}</small><h2>{topic.name}</h2>
      <h3>학습 과제</h3><p>{topic.task}</p>
      <h3>관찰할 구조</h3><p>{topic.structures}</p>
      <div className="lab-note"><h3><Lightbulb/>관찰 포인트</h3><p>{studies[id][1]}</p></div>
    </aside>
    <section className="lab-work">
      <div className="lab-controls">
        <button aria-pressed={!pair} onClick={()=>change({pair:false})}>단일</button>
        <button aria-pressed={pair} onClick={()=>change({pair:true})}>나란히</button>
        <button aria-label="도식 맞바꾸기" disabled={!pair} onClick={()=>change({left:right,right:left})}><ArrowLeftRight/></button>
        <label>확대 <input type="range" aria-label="도식 확대" min="1" max="5" step=".05" value={zoom} onChange={e=>change({zoom:+e.target.value})}/>{Math.round(zoom*100)}%</label>
        <button aria-label="도식 맞춤" onClick={()=>change({zoom:1})}><Scan/></button>
      </div>
      <div className={'work-grid'+(!pair?' single':'')}>
        <Diagram {...props} label="A" index={left} choose={left=>change({left})}/>
        {pair&&<Diagram {...props} label="B" index={right} choose={right=>change({right})}/>}
      </div>
    </section>
  </main>
}
