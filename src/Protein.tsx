import {lazy,Suspense,useEffect,useRef,useState} from 'react'
import {Atom,Focus,Waypoints,GitCompareArrows,Orbit as OrbitIcon,Pause,Play} from 'lucide-react'
import type {Mechanism} from './molecules'
import type {Specimen} from './sculptCatalog'
import {orbit,type Orbit,type Frame} from './sculptGL'
import {palette,pockets} from './molecular/pockets'
import {structures,type Pdb} from './molecular/structures'
import {Details,Provenance,SiteList,Zoom,type Mode,type ModeLink} from './molecular/Controls'
import {comparison} from './molecular/comparison'
import {lengthStep} from './molecular/marks'
import './molecular/workbench.css'

const Pathway=lazy(()=>import('./molecular/Pathway'))
const Atoms=lazy(()=>import('./molecular/Atoms'))
export function moleculePath(pdb:Pdb,tail:string){
  const [mode,n,kind]=tail.split('/')
  if(mode==='pathway')return 'pathway/'+(/^[1234]$/.test(n)?n:'1')+(kind==='variant'?'/variant':'')
  if(mode!=='ribbon'&&mode!=='atoms'&&!(mode==='compare'&&comparison(pdb)))return ''
  return mode+'/'+(/^[123]$/.test(n)?n:mode==='compare'?'2':'1')
}

function Ribbon({data,site,open}:{data:Mechanism;site:number;open:ModeLink}){
  const {pdb,parts}=data
  const ref=useRef<HTMLCanvasElement>(null)
  const reticle=useRef<HTMLButtonElement>(null),scaleBar=useRef<HTMLDivElement>(null)
  const view=useRef<Orbit|null>(null)
  const [state,status]=useState<'loading'|'failed'|'ready'|'partial'>('loading')
  const [part,select]=useState(0)
  const [zoom,setZoom]=useState(1)
  const [frame,seek]=useState(0)
  const [playing,play]=useState(false)
  const [pin,showPin]=useState(true)
  const phase=useRef(0),which=useRef(site),shown=useRef<Frame|null>(null)
  function move(t:number){phase.current=t;seek(.5-.5*Math.cos(t*Math.PI*2))}
  function pick(i:number){select(old=>i===old?0:i)}
  function project(frame:Frame){
    shown.current=frame
    const info=structures[pdb],target=info.targets[which.current]
    const {matrix:m,transform:t,pxPerUnit}=frame
    const dot=(i:number)=>m[i]*target[0]+m[i+3]*target[1]+m[i+6]*target[2]
    if(reticle.current){
      reticle.current.style.left=50*(1+t[0]*dot(0)+t[2])+'%'
      reticle.current.style.top=50*(1-t[1]*dot(1)-t[3])+'%'
    }
    if(scaleBar.current&&ref.current){
      const px=pxPerUnit*info.scale
      const n=lengthStep(px,ref.current.clientWidth)
      scaleBar.current.style.width=px*n+'px'
      scaleBar.current.dataset.length=n+' Å'
    }
  }
  useEffect(()=>{
    const spec:Specimen={title:data.title,latin:pdb,hint:data.interaction,view:pockets[pdb].view,parts,materials:palette}
    const ext=pockets[pdb].extent
    const fit=ext?(w:number,h:number,offset:number)=>Math.min(.91*w/(ext[0]+offset*.69),.926*h/(ext[1]+offset*.14)):undefined
    try{view.current=orbit(ref.current!,'pdb-'+pdb,spec,{zoom:setZoom,pick,status,fit,labels:()=>{},submitted:project})}
    catch{status('failed')}
    return ()=>{view.current?.dispose();view.current=null}
  },[data,pdb,parts])
  useEffect(()=>{
    which.current=site
    if(shown.current)project(shown.current)
  },[site,pdb])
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
  function inspect(i:number){
    play(false);move(0);select(0);showPin(true);open('ribbon',i)
    const [x,y,z]=structures[pdb].targets[i]
    view.current?.orient({pivot:[x,y,z],zoom:Math.max(1.68,Math.min(3.5,.055/structures[pdb].scale)),x:0,y:0})
  }
  return <>
    <div className="ma-grid">
      <div className="ma-left">
        <div className="rb-stage">
          <canvas ref={ref} data-id={pdb} tabIndex={0} aria-label={data.title+' 분자 모형 · 드래그나 방향키로 회전'}/>
          <button className="ma-focus" aria-pressed={pin} aria-label="관찰 지점 표시" title="관찰 지점 표시" onClick={()=>showPin(!pin)}><Focus/></button>
          <button ref={reticle} className="ma-reticle" aria-label="표시한 원자쌍 확대" hidden={!pin||!!part||frame>.0001||state==='failed'||state==='loading'}
            title={pockets[pdb].labels[site]+' · 원자 보기'} onClick={()=>open('atoms',site)}><i>{site+1}</i></button>
          <div className="ma-bar" ref={scaleBar}/>
          <Zoom factor={zoom} zoom={factor=>view.current?.zoom(factor)} reset={()=>{play(false);move(0);select(0);view.current?.reset()}}/>
          {state!=='ready'&&<span role="status">{state==='loading'?'구조 읽는 중…':state==='failed'?'표시 오류 · PDB 원문을 확인하세요.':'간이 해상도'}</span>}
        </div>
        <div className="rb-parts">{['전체',...parts].map((p,i)=><button key={p} onClick={()=>pick(i)} aria-pressed={part===i}>
          {!!i&&<i style={{background:'#'+palette[i-1][0]}}/>}{p}</button>)}</div>
      </div>
      <SiteList id={pdb} selected={site} choose={inspect}>
        <Details id={pdb} site={site} open={open}/>
        <p className="ma-help">번호를 선택하면 그 원자쌍을 중심으로 회전합니다.</p>
      </SiteList>
    </div>
    <div className="rb-motion">
      <button aria-label={playing?'분자 일시 정지':'분자 움직임 재생'} disabled={state==='failed'||state==='loading'}
        onClick={()=>{select(0);play(!playing)}}>{playing?<Pause/>:<Play/>}{playing?'정지':'재생'}</button>
      결합<input type="range" min={0} max={100} aria-label="분자 분리" value={Math.round(100*frame)}
        style={{'--pct':100*frame+'%'} as React.CSSProperties}
        onChange={e=>{play(false);select(0);move(Math.acos(1-Number(e.target.value)/50)/(2*Math.PI))}}/>분리
    </div>
    <p className="ma-caption">결합한 모습은 X선 결정 구조를 따릅니다. 분리와 재결합은 접촉면을 보기 위한 모식 동작입니다.</p>
  </>
}

export function Protein({data,tail,link}:{data:Mechanism;tail:string;link:(tail:string)=>void}){
  const id=data.pdb
  const [mode,n,kind]=(moleculePath(id,tail)||'ribbon/1').split('/')
  const site=Number(n)-1
  const open:ModeLink=(next,i)=>link(next+'/'+(i+1))
  const views:[Mode,string,typeof Atom][]=[['ribbon','전체 구조',OrbitIcon],['atoms','원자·거리',Atom]]
  if(comparison(id))views.push(['compare','두 상태 비교',GitCompareArrows])
  views.push(['pathway','신호 경로',Waypoints])
  return <>
    <div className="ma-tools">
      {views.map(([key,title,Icon])=><button key={key} aria-pressed={mode===key}
        onClick={()=>{if(mode!==key)open(key,key==='pathway'?0:key==='compare'&&(mode==='pathway'||site===0)?1:mode==='pathway'?0:site)}}><Icon/>{title}</button>)}
      <Provenance id={id}/>
    </div>
    <div className="rb-protein" data-mode={mode}>
      <Suspense fallback={<div className="ma-wait" role="status">자료 읽는 중…</div>}>
        {mode==='pathway'?<Pathway id={id} step={site} alternate={kind==='variant'} link={link}/>:
          mode==='ribbon'?<Ribbon data={data} site={site} open={open}/>:
          <Atoms key={mode} id={id} site={site} open={open} linked={mode==='compare'}/>}
      </Suspense>
    </div>
    {pockets[id].numbering&&<p className="ma-number">{pockets[id].numbering}</p>}
  </>
}
