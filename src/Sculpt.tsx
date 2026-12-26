import {tileFile} from './tileFile.ts'
import {useEffect,useRef,useState} from 'react'
import {ExternalLink,Layers3,Microscope,Minus,Plus,RefreshCcw,ScanLine,Tags} from 'lucide-react'
import {SculptLink} from './SculptLink'
import {scans} from './wsi'
import {bloodTypes,specimens,type Specimen} from './sculptCatalog'
import {MeshSection} from './MeshSection'
import {orbit,type Orbit,type MeshData,type Pose} from './sculptGL'
import type {Anchor} from './atlasLabels'
import './sculpt.css'

function Reference({spec}:{spec:Specimen}){
  const {scan,smear}=spec
  const [x,y]=scan?scans[scan].points[0]:[0,0]
  const u=x/128,v=y/128
  const [failed,fail]=useState(false)
  const error=()=>fail(true)
  return <aside className="micro-photo">
    <div><Microscope/>{scan?'H&E 조직 절편':'말초혈액 도말'}
      <a href={scan&&['cerebellum','thyroid','goiter'].includes(scan)?'./wsi/library.html#'+scan:scan?'./wsi/source.html#gtex':'./wsi/library.html#blood'} target="_blank" rel="noreferrer">
        {scan?'GTEx · CC BY 4.0':'Makysm · CC0'}<ExternalLink/>
      </a>
    </div>
    <div className="micro-field">
      {failed?<span>표본을 불러오지 못했습니다.</span>:scan?<div>
        {Array.from({length:16},(_,i)=>{
          const col=Math.round(u)-2+i%4,row=Math.round(v)-2+Math.floor(i/4)
          return <img key={i} onError={error} alt="" src={'./wsi/'+scan+'/'+tileFile(scan,'detail/'+row+'/'+col)}
            style={{left:(col-u+1.5)*100/3+'%',top:(row-v+1.5)*100/3+'%'}}/>
        })}
        <span style={{width:10000/(scans[scan].mpp*384)+'%'}}>100 µm</span>
      </div>:<img onError={error} alt={spec.title+' 실제 현미경 사진'} src={'./lesions/'+smear+'.webp'}/>}
    </div>
    <p>{scan?scans[scan].name:spec.title} · 별도 표본으로 모형과 배율·위치가 다릅니다.</p>
  </aside>
}

function Leader({mark,label,choose}:{mark:Anchor;label:string;choose:()=>void}){
  const left=mark.side==='left'
  const start=left?10:90
  return <div className="micro-leader">
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={[start,mark.row*100,left?21:79,mark.row*100,mark.x*100,mark.y*100].join(' ')}/>
    </svg>
    <i style={{left:mark.x*100+'%',top:mark.y*100+'%'}}/>
    <button onClick={choose} aria-label={label+' 위치에서 분리'}
      style={{[mark.side]:'5%',top:mark.row*100+'%'}}>{label}</button>
  </div>
}

type Props={id:string;choose?:(i:number)=>void;linked:()=>void}
export default function Sculpt({id:base,choose,linked}:Props){
  const [change,variant]=useState(false)
  const id=base+(change?'-change':'')
  const spec=specimens[id]
  const [compare,showCompare]=useState(false)
  const [slice,setSlice]=useState(false)
  const [named,showNames]=useState(true)
  return <div className="micro">
    <div className="micro-head">
      <div><SculptLink name={spec.title}/><em>{spec.latin}</em></div>
      {specimens[base+'-change']&&<div className="micro-types">
        <button aria-pressed={!change} onClick={()=>variant(false)}>기본</button>
        <button aria-pressed={change} onClick={()=>{variant(true);showCompare(false)}}>{base==='TH-03'?'중격 소실':'콜로이드성 확장'}</button>
      </div>}
      {choose&&<div className="micro-types">{bloodTypes.map((name,i)=>
        <button key={name} aria-pressed={id==='L-06-'+i} onClick={()=>choose(i)}>{name}</button>)}</div>}
      <div>
        <button onClick={()=>showNames(!named)} aria-pressed={named} aria-label="구조명 표시"><Tags/><span>구조명</span></button>
        <button onClick={()=>{setSlice(!slice);showCompare(false)}} aria-pressed={slice}><ScanLine/>단면 대조</button>
        {(spec.scan||spec.smear)&&<button onClick={()=>{showCompare(!compare);setSlice(false)}} aria-pressed={compare}><Microscope/>표본 대조</button>}
      </div>
    </div>
    <Scene key={base.startsWith('L-')?id:base} {...{spec,id,named,compare,linked,slice,setSlice}}/>
  </div>
}

function Scene({id,spec,named,compare,linked,slice,setSlice}:Props&{spec:Specimen;named:boolean;compare:boolean;slice:boolean;setSlice:(on:boolean)=>void}){
  const [mesh,setMesh]=useState<MeshData|null>(null)
  const canvas=useRef<HTMLCanvasElement>(null)
  const viewer=useRef<Orbit|null>(null)
  const pose=useRef<Pose|undefined>(undefined)
  const [marks,labels]=useState<Anchor[]>([])
  const [group,isolate]=useState(0)
  const [cut,section]=useState<number|null>(null)
  const [axis,setAxis]=useState(2)
  const [zoom,setZoom]=useState(1)
  const [state,status]=useState<'loading'|'failed'|'ready'|'partial'>('loading')
  const pick=(part:number)=>isolate(old=>old===part?0:part)
  useEffect(()=>{
    try{
      status('loading')
      setMesh(null)
      setZoom(pose.current?.zoom??1)
      viewer.current=orbit(canvas.current!,id,spec,{pose:pose.current,mesh:setMesh,labels,pick,status,zoom:setZoom})
    }catch{status('failed')}
    return ()=>{pose.current=viewer.current?.pose();viewer.current?.dispose();viewer.current=null}
  },[spec,id])
  useEffect(()=>{if(slice&&cut===null)section(0)},[slice,cut])
  useEffect(()=>{viewer.current?.set({group,cut,axis})},[group,cut,axis,id])
  function reset(){
    isolate(0)
    setSlice(false)
    section(null)
    setAxis(2)
    viewer.current?.reset()
  }
  const failed=state==='failed'
  return <>
    <div className={'micro-grid'+(compare||slice?' comparing':'')}>
      <div className="micro-stage">
        <img className="micro-poster" src={'./specimens/'+id+'-sculpt.webp'} alt=""/>
        <canvas key={id} ref={canvas} data-id={id} tabIndex={0} aria-label={spec.title+' 정밀 모형 · 방향키로 회전, 더하기와 빼기로 확대 및 축소'}/>
        {failed?<div className="micro-fail">
          <p>정밀 3D를 표시할 수 없습니다.</p>
          <button onClick={linked}>절편 연동 모델 열기</button>
        </div>:<>
          {named&&!group&&marks.map(m=><Leader key={m.id} mark={m} label={spec.parts[m.id-1]} choose={()=>pick(m.id)}/>)}
          {state!=='ready'&&<span role="status">{state==='loading'?'정밀 모델 불러오는 중…':'경량 모델로 표시 중'}</span>}
          <div className="micro-camera">
            <button aria-label="모형 축소" onClick={()=>viewer.current?.zoom(.8)}><Minus/></button>
            <output>{Math.round(zoom*100)}%</output>
            <button aria-label="모형 확대" onClick={()=>viewer.current?.zoom(1.25)}><Plus/></button>
            <button aria-label="모형 초기화" title="모형 초기화" onClick={reset}><RefreshCcw/></button>
          </div>
          <div className="micro-help">드래그 회전 · 휠 확대 · Shift + 드래그 이동</div>
        </>}
      </div>
      {slice&&(state==='failed'||state==='partial')?<aside className="micro-photo"><p>정밀 단면 자료를 불러오지 못했습니다. 모형을 다시 열어 주세요.</p></aside>:slice&&<MeshSection key={id} {...{spec,mesh,axis,group}} cut={cut??0}/>}
      {compare&&<Reference key={id} spec={spec}/>}
    </div>
    <div className="micro-foot">
      {!failed&&<div className="micro-tools">
        <div className="micro-parts">
          <button aria-pressed={!group} onClick={()=>pick(0)}><Layers3/>전체</button>
          {spec.parts.map((name,i)=><button key={name} aria-pressed={group===i+1} onClick={()=>pick(i+1)}>
            <i style={{background:'#'+spec.materials.find(m=>m[1]===i+1)?.[0]}}/>{name}
          </button>)}
        </div>
        <div className="micro-cut">
          <button aria-pressed={cut!==null} onClick={()=>{if(cut!==null)setSlice(false);section(cut===null?0:null)}}><ScanLine/>절단</button>
          {cut!==null&&<>
            {['X','Y','Z'].map((name,i)=><button onClick={()=>setAxis(i)} aria-pressed={axis===i} key={i}>{name}</button>)}
            <input type="range" aria-label="절단 깊이" min={-1} max={1} step={.01} value={cut} onChange={e=>section(+e.target.value)}/>
          </>}
        </div>
      </div>}
      <div className="micro-info"><span>{spec.hint}</span>
        {id==='GU-01'?<a target="_blank" rel="noreferrer" href="./specimens/sculpt.html">HuBMAP · Heidi Schlehlein · CC BY 4.0 · 가공 <ExternalLink/></a>
          :<a target="_blank" rel="noreferrer" href="./specimens/sculpt.html">교육용 재구성 · 출처 <ExternalLink/></a>}
      </div>
    </div>
  </>
}
