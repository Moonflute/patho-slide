import {useEffect,useLayoutEffect,useRef,useState,type KeyboardEvent,type PointerEvent} from 'react'
import {ArrowLeftRight,BookOpenText,Box,Check,ChevronRight,Columns2,Dna,ExternalLink,Eye,EyeOff,FlaskConical,Link2,Link2Off,Maximize2,Microscope,Minus,Plus,RotateCcw,RotateCw,Scan} from 'lucide-react'
import {credits,sizes,type Plate} from './plates'
import {findStudy,photoURL,studies,type Lesson} from './directory'
import {lessons,openPair,platePath,replacePlate,type Photo,type Study} from './studies'
import {fit,frame,midpoint,nextView,start,type View,type Point} from './photoView'
import {readings} from '../reading'
import {sources} from '../molecules'
import './assay.css'

type Jump=(tab:string,key:string)=>void
type Props={id:Lesson;tail:string;link:(tail:string)=>void;jump:Jump;go:(path:string)=>void}
type PaneProps={
  photo:Photo;list:Photo[];slot:number;selected:boolean;choose:()=>void;alone:boolean
  select:(key:Plate)=>void;onSize:()=>void;explain:boolean;view:View;update:(v:View)=>void
}
const title=(id:Plate)=>{
  const [main,panel]=id.split('-')
  if(main==='muc')return '그림 4'+panel[0]+' ('+panel.slice(1)+')'
  if(main==='fibrosis')return '그림 1 · '+['Masson','H&E','세망섬유'][Math.floor((panel.charCodeAt(0)-65)/4)]
  return (['mmr','artifact','gbm','nst2','ilc2'].includes(main)?'그림 2':main==='mucin'?'그림 4':'그림 1')+panel
}
function Pane({photo,list,slot,selected,choose,alone,select,onSize,explain,view,update}:PaneProps){
  const [key,label,note]=photo,[w,h]=sizes[key]
  const area=useRef<HTMLDivElement>(null)
  const [size,resize]=useState({w:1,h:1})
  const [version,retry]=useState(0)
  const [state,publish]=useState('loading')
  const points=useRef(new Map<number,Point>())
  const live=useRef(view)
  const center={x:size.w/2,y:size.h/2}
  const pose=fit(view,size,w,h)
  const {x,y,scale}=frame(pose,size,w,h)
  const number=(slot+1)+'번 창'
  useLayoutEffect(()=>{
    const node=area.current!
    const observer=new ResizeObserver(()=>{
      const w=node.clientWidth,h=node.clientHeight
      if(w&&h)resize({w,h})
    })
    observer.observe(node)
    resize({w:node.clientWidth||1,h:node.clientHeight||1})
    return ()=>observer.disconnect()
  },[])
  useLayoutEffect(()=>{live.current=pose})
  function change(v:View){
    live.current=v
    update(v)
  }
  function point(event:{clientX:number;clientY:number}){
    const r=area.current!.getBoundingClientRect()
    return {x:event.clientX-r.left,y:event.clientY-r.top}
  }
  function zoom(factor:number,p=center){
    change(nextView(live.current,size,w,h,p,p,factor))
  }
  const wheel=useRef<(e:WheelEvent)=>void>(()=>{})
  useLayoutEffect(()=>{
    wheel.current=e=>{
      e.preventDefault()
      e.stopPropagation()
      const delta=e.deltaY*(e.deltaMode===1?15:e.deltaMode===2?size.h:1)
      zoom(Math.exp(-Math.max(-320,Math.min(320,delta))*.0026),point(e))
    }
  })
  useEffect(()=>{
    const node=area.current!
    const run=(e:WheelEvent)=>wheel.current(e)
    node.addEventListener('wheel',run,{passive:false})
    return ()=>node.removeEventListener('wheel',run)
  },[])
  function down(e:PointerEvent<HTMLDivElement>){
    if(e.button||points.current.size>=2)return
    e.currentTarget.setPointerCapture(e.pointerId)
    points.current.set(e.pointerId,point(e))
    choose()
  }
  function move(e:PointerEvent<HTMLDivElement>){
    const m=points.current
    if(!m.has(e.pointerId))return
    const from=midpoint(m)
    m.set(e.pointerId,point(e))
    const to=midpoint(m)
    change(nextView(live.current,size,w,h,from,to,to.d/from.d))
  }
  function end(e:PointerEvent<HTMLDivElement>){points.current.delete(e.pointerId)}
  function keydown(e:KeyboardEvent){
    if(e.metaKey||e.ctrlKey||e.altKey)return
    const shifts:Record<string,number[]>={ArrowLeft:[38,0],ArrowRight:[-38,0],ArrowUp:[0,38],ArrowDown:[0,-38]}
    const delta=shifts[e.key]
    if(delta)change(nextView(pose,size,w,h,center,{x:center.x+delta[0],y:center.y+delta[1]}))
    else if(e.key==='+'||e.key==='=')zoom(1.4)
    else if(e.key==='-')zoom(1/1.4)
    else if(e.key==='0'||e.key==='Home')change(start)
    else if(e.key.toLowerCase()==='r')change(fit({...pose,turn:pose.turn+1},size,w,h))
    else return
    e.preventDefault();e.stopPropagation()
  }
  const step=(delta:number)=>select(list[(list.indexOf(photo)+delta+list.length)%list.length][0])
  return <section className="as-pane" data-active={selected} data-plate={key} aria-label={number+' '+label} onPointerDownCapture={choose} onFocusCapture={choose}>
    <div className="as-bar">
      <b>{slot+1}</b>
      <select aria-label={number+' 사진'} value={key} onChange={e=>select(e.target.value as Plate)}>
        {list.map(([id,name])=><option key={id} value={id}>{name}</option>)}
      </select>
      <button title={number+' 다음 사진'} onClick={()=>step(1)}><ChevronRight/></button>
      <button title={alone?'두 창으로 복귀':number+'만 보기'} onClick={onSize}>{alone?<Columns2/>:<Maximize2/>}</button>
    </div>
    <div ref={area} className="as-field" data-state={state} style={{touchAction:pose.zoom<=1?'pan-y':'none'}} tabIndex={0} role="group"
      aria-label={label+' 현미경 사진 · 방향키 이동, 더하기와 빼기 확대 축소, R 회전, 0 맞춤'}
      onPointerDown={down} onPointerMove={move} onPointerCancel={end} onPointerUp={end} onLostPointerCapture={end}
      onDoubleClick={e=>{if(pose.zoom>1)change(start);else zoom(2.5,point(e))}} onKeyDown={keydown}>
      <img key={version} src={photoURL(key)} width={w} height={h} draggable="false" alt={label}
        style={{transform:'translate('+x+'px,'+y+'px) rotate('+pose.turn*90+'deg) scale('+scale+')'}}
        onLoad={e=>publish(e.currentTarget.naturalWidth===w&&e.currentTarget.naturalHeight===h?'ready':'error')}
        onError={()=>publish('error')}/>
      {state==='loading'&&<span role="status">사진 불러오는 중…</span>}
      {state==='error'&&<button onPointerDown={e=>e.stopPropagation()} onClick={()=>{publish('loading');retry(v=>v+1)}}>사진 다시 불러오기</button>}
    </div>
    <div className="as-bar as-tools">
      <a target="_blank" rel="noreferrer" href={'./specimens/assays.html#'+key.split('-')[0]} title={w+' × '+h+' px · 원문 출처'}>{title(key)}<ExternalLink/></a>
      <button title={number+' 축소'} disabled={pose.zoom<=1} onClick={()=>zoom(1/1.4)}><Minus/></button>
      <output title="창 맞춤을 기준으로 한 확대 비율">{pose.zoom===1?'맞춤':pose.zoom.toFixed(1)+'×'}</output>
      <button title={number+' 확대'} disabled={pose.zoom>=10} onClick={()=>zoom(1.4)}><Plus/></button>
      <button title={number+' 오른쪽 90° 회전'} onClick={()=>change(fit({...pose,turn:pose.turn+1},size,w,h))}><RotateCw/></button>
      <button title={number+' 원위치'} onClick={()=>change(start)}><Scan/></button>
    </div>
    {explain&&<p className="as-note">{note}</p>}
  </section>
}

function Checkpoint({study,answer,respond}:{study:Study;answer:number;respond:(choice:number)=>void}){
  const [prompt,answers,right,why]=study.check
  return <div className="as-check">
    <strong>{prompt}</strong>
    <div className="rb-buttons">
      {answers.map((v,i)=><button key={v} aria-pressed={answer===i} onClick={()=>respond(i)}>{answer>=0&&right===i&&<Check/>}{v}</button>)}
      {answer>=0&&<button onClick={()=>respond(-1)}><RotateCcw/>다시 풀기</button>}
    </div>
    <div aria-live="polite">{answer>=0&&<p><b>{answer===right?'맞았습니다.':'다시 살펴보세요.'}</b> {why}</p>}</div>
  </div>
}

export default function Assay({id,tail,link,jump,go}:Props){
  const entry=findStudy(id)!,study=lessons[id]
  const [active,pick]=useState(0)
  const [sync,connect]=useState(false)
  const [answer,respond]=useState(-1)
  const [hidden,hide]=useState(false)
  const [saved,remember]=useState<Plate>()
  const [views,setViews]=useState<Partial<Record<Plate,View>>>({})
  const pair=openPair(study,tail)
  const at=Math.min(active,pair.length-1),current=pair[at]
  const solo=pair.length===1
  const viewing=(key:Plate)=>study.photos.find(p=>p[0]===key)!
  const reading=readings.find(r=>r.key===entry.reading)!
  const siblings=studies.filter(row=>row.id!==id&&entry.topic===row.topic)
  const guide=entry.reading==='brca'&&id!=='er-low'?['ASCO/CAP · HER2',sources.breast]:id==='mmr'?['CAP · MMR/MSI',sources.mmr]:study.further
  useEffect(()=>{
    if(tail&&platePath(study,pair)!==tail)link(platePath(study,pair))
  },[tail,study])
  function show(keys:Plate[],selected=0){
    link(platePath(study,keys))
    pick(selected)
    setViews({})
  }
  function change(slot:number,next:Plate){
    const after=replacePlate(pair,slot,next)
    if(pair===after)return
    if(!pair.includes(next))setViews(old=>({...old,[next]:sync&&old[pair[slot]]?{...start,zoom:old[pair[slot]]!.zoom}:start}))
    link(platePath(study,after))
    pick(slot)
  }
  function soloView(slot:number){
    if(solo){
      const other=saved&&saved!==current?saved:study.pairs[0].slice(0,2).find(k=>k!==current) as Plate
      link(platePath(study,[current,other]))
      if(sync)setViews(old=>({...old,[other]:{...old[other]||start,zoom:old[current]?.zoom??1}}))
    }else{
      remember(pair[1-slot])
      link(platePath(study,[pair[slot]]))
    }
    pick(0)
  }
  function update(slot:number,v:View,both=sync){
    pick(slot)
    setViews(old=>{
      const result={...old,[pair[slot]]:v}
      if(both&&!solo){
        const key=pair[1-slot],other=old[key]??start
        if(v.zoom!==other.zoom)result[key]={...other,zoom:v.zoom}
      }
      return result
    })
  }
  return <div className="as-lesson">
    <div className="rb-heading">
      <div><h3>{entry.title}</h3><span>{study.context}</span></div>
      <button onClick={()=>hide(v=>!v)} aria-pressed={hidden}>{hidden?<Eye/>:<EyeOff/>}{hidden?'해설 보기':'해설 가리기'}</button>
    </div>
    <div className="as-sets" aria-label="비교할 시야">
      {study.pairs.map(([a,b,label])=><button key={label} aria-pressed={pair[0]===a&&pair[1]===b} onClick={()=>show([a,b])}>{label}</button>)}
      <div className="as-actions">
        <button title="두 창의 확대 비율만 연결합니다. 서로 다른 사진의 위치는 연동하지 않습니다." disabled={solo} aria-pressed={!solo&&sync} onClick={()=>{
          if(!sync)update(at,views[current]??start,true)
          connect(!sync)
        }}>{!solo&&sync?<Link2/>:<Link2Off/>}확대 연동</button>
        <button title="두 창 순서 교환" disabled={solo} onClick={()=>{link(platePath(study,[pair[1],pair[0]]));pick(1-at)}}><ArrowLeftRight/></button>
        <button title="처음 비교로" onClick={()=>{show(openPair(study,''));connect(false)}}><RotateCcw/></button>
      </div>
    </div>
    <div className={'as-view'+(solo?' as-one':'')}>
      {pair.map((key,i)=><Pane key={key} photo={viewing(key)} list={study.photos} slot={i} selected={at===i} choose={()=>pick(i)}
        alone={solo} select={value=>change(i,value)} onSize={()=>soloView(i)} explain={!hidden}
        view={views[key]??start} update={v=>update(i,v)}/>)}
    </div>
    <div className="as-choices">
      <b>{at+1}번 창</b>
      {study.photos.map(([file,label])=><button key={file} aria-pressed={file===current} onClick={()=>change(at,file)}>{label}</button>)}
    </div>
    <div className="as-status">논문 발췌 · 각 창의 맞춤 크기 기준 · 사진 간 실제 배율과 위치는 다를 수 있습니다.</div>
    <Checkpoint study={study} answer={answer} respond={respond}/>
    {!hidden&&<dl className="rb-notes">
      <div><dt>대조 확인</dt><dd>{study.control}</dd></div>
      <div><dt>판독 근거</dt><dd>{study.interpret}</dd></div>
    </dl>}
    <div className="rb-buttons">
      {siblings.map(s=><button key={s.id} onClick={()=>jump('stain',s.id)}><FlaskConical/>{s.title}</button>)}
      {id==='membrane'||id==='crescent'?<>
        <button onClick={()=>go('anatomy/barrier/wall')}><Microscope/>여과장벽 · 생쥐 EM</button>
        <button onClick={()=>go('model/GU-01')}><Box/>사구체 단면</button>
        <button onClick={()=>go('slide/kidney')}><Microscope/>신장 H&amp;E</button>
      </>:<button onClick={()=>jump('read',reading.key)}><BookOpenText/>다른 증례 · {reading.title}</button>}
      {entry.reading==='brca'&&<button onClick={()=>jump('mol','1N8Z')}><Dna/>HER2 구조</button>}
      {id==='pulmonary'&&<button onClick={()=>jump('mol','1M17')}><Dna/>EGFR 구조</button>}
      {id==='mmr'&&<button onClick={()=>jump('mol','1UWH')}><Dna/>BRAF 구조</button>}
    </div>
    <div className="rb-links">
      {[...new Set(study.photos.map(([file])=>file.split('-')[0]))].map((k,index)=>
        <a key={k} href={'./specimens/assays.html#'+k} target="_blank" rel="noreferrer">사진 출처{study.photos.some(([file])=>!file.startsWith(k+'-'))?' '+(index+1):''} · {credits[k]}<ExternalLink/></a>)}
      {guide&&<a href={guide[1]} target="_blank" rel="noreferrer">{guide[0]}<ExternalLink/></a>}
      <button onClick={()=>go('panel')}>림프종 염색 비교<ChevronRight/></button>
    </div>
  </div>
}
