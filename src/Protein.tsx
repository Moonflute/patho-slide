import {useEffect,useRef,useState} from 'react'
import {ExternalLink,Minus,Pause,Play,Plus,RotateCcw} from 'lucide-react'
import type {Mechanism} from './molecules'
import type {Specimen} from './sculptCatalog'
import {orbit,type Orbit} from './sculptGL'

const palette:Specimen['materials']=[['4acdc3',1],['ffc277',2],['839eee',3],['89b9ff',2],['ff785c',2],['e6a6ff',2]]
export function Protein({data}:{data:Mechanism}){
  const {pdb,parts}=data
  const ref=useRef<HTMLCanvasElement>(null)
  const view=useRef<Orbit|null>(null)
  const [state,status]=useState<'loading'|'failed'|'ready'|'partial'>('loading')
  const [part,select]=useState(0)
  const [zoom,setZoom]=useState(1)
  const [frame,seek]=useState(0)
  const [playing,play]=useState(false)
  const pick=(i:number)=>select(old=>i===old?0:i)
  const phase=useRef(0)
  function move(t:number){phase.current=t;seek(.5-.5*Math.cos(t*Math.PI*2))}
  useEffect(()=>{
    const spec:Specimen={title:data.title,latin:pdb,hint:data.interaction,view:[-.06,.06,.96],parts,materials:palette}
    try{view.current=orbit(ref.current!,'pdb-'+pdb,spec,{zoom:setZoom,pick,status,labels:()=>{}})}
    catch{status('failed')}
    return ()=>{view.current?.dispose();view.current=null}
  },[data,pdb,parts])
  useEffect(()=>{
    view.current?.set({group:part,cut:null,axis:2,separation:frame})
  },[part,frame])
  useEffect(()=>{
    if(!playing)return
    const start=performance.now(),from=phase.current===1?0:phase.current
    let id=0
    function tick(now:number){
      const t=Math.min(1,from+Math.max(0,now-start)/4200)
      move(t)
      if(t<1)id=requestAnimationFrame(tick)
      else play(false)
    }
    id=requestAnimationFrame(tick)
    return ()=>cancelAnimationFrame(id)
  },[playing])
  return <div className="rb-protein">
    <div className="rb-stage">
      <canvas ref={ref} data-id={pdb} tabIndex={0} aria-label={data.title+' 분자 모형 · 드래그나 방향키로 회전'}/>
      <a target="_blank" rel="noreferrer" href={'https://www.rcsb.org/structure/'+pdb}>PDB {pdb}<ExternalLink/></a>
      <div className="rb-zoom">
        <button aria-label="분자 축소" onClick={()=>view.current?.zoom(.8)}><Minus/></button>{Math.round(100*zoom)}%
        <button aria-label="분자 확대" onClick={()=>view.current?.zoom(1.25)}><Plus/></button>
        <button aria-label="분자 초기화" onClick={()=>{play(false);move(0);select(0);view.current?.reset()}}><RotateCcw/></button>
      </div>
      {state!=='ready'&&<span role="status">{state==='loading'?'구조 읽는 중…':state==='failed'?'구조를 표시할 수 없습니다. 위 PDB 원문에서 확인하세요.':'간이 해상도'}</span>}
    </div>
    <div className="rb-parts">{['전체',...parts].map((p,i)=><button key={p} onClick={()=>pick(i)} aria-pressed={part===i}>
      {!!i&&<i style={{background:'#'+palette[i-1][0]}}/>}{p}</button>)}</div>
    <div className="rb-motion">
      <button aria-label={playing?'분자 일시 정지':'분자 움직임 재생'} disabled={state==='failed'||state==='loading'}
        onClick={()=>{select(0);play(!playing)}}>{playing?<Pause/>:<Play/>}{playing?'정지':'재생'}</button>
      결합<input type="range" min={0} max={100} aria-label="분자 분리" value={Math.round(100*frame)}
        style={{'--pct':100*frame+'%'} as React.CSSProperties}
        onChange={e=>{play(false);select(0);move(Math.acos(1-Number(e.target.value)/50)/(2*Math.PI))}}/>분리
    </div>
    <p>결합 위치는 실험 구조를 따릅니다. 분리·재결합은 접촉면을 보여주는 모식 동작이며 실제 반응 경로나 속도를 나타내지 않습니다.</p>
  </div>
}
