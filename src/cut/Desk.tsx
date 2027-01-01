import Missing from '../Missing'
import {useEffect,useLayoutEffect,useMemo,useRef,useState,type KeyboardEvent} from 'react'
import {Box,Check,Crosshair,Focus,Microscope,Minus,Plus,RotateCcw,Scan,Tags,X} from 'lucide-react'
import {clamp,section,worldPoint,type Camera,type Cut,type Stain,type View} from '../anatomy'
import {useSlide} from '../useSlide'
import {cutExtent} from '../volumeView'
import {volumeEngine} from '../volumeEngine'
import {sameSection} from '../slide'
import {useGestures} from '../barrier/gestures'
import {useBox,useWheel} from '../barrier/useGrid'
import {Coach,Enlarge,Header,Links,names,Plane,type Mode} from './Controls'
import {bounded,cameraFor,fit,fromCamera,inside,navigation,onSlide,outline,place,project,span,type Point,type Size,type UV} from './geometry'
import {block,dyes,make,opening,pathFor,read,valid,type State} from './session'
import {drawSurface,texture,matches,type Surface} from './texture'
import './desk.css'

type Props={path:string;go:(s:string)=>void}
const low=(e:WheelEvent)=>Math.exp(-clamp(e.deltaY*(e.deltaMode?14:1),-190,190)*.0024)
const arrow:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}
function Reticle({point}:{point?:Point}){
  return <svg className="ct-cross" viewBox="0 0 26 26" aria-hidden="true"
    style={{left:point?.x??0,top:point?.y??0}}>
    <path d="M1 13H9 M17 13H25 M13 1V9 M13 17V25" stroke="#151c29" strokeWidth="3"/>
    <path d="M1 13H9 M17 13H25 M13 1V9 M13 17V25" stroke="#ffeb83" strokeWidth="1.5"/>
  </svg>
}
function Scale({width,zoom}:{width:number;zoom:number}){
  const unit=width/(span(zoom)*100)
  const size=[200,100,50,20,10,5,2,1].find(n=>n*unit<Math.min(width*.29,124))??1
  return <div className="ct-scale"><span>{size} µm</span><i style={{width:size*unit}}/></div>
}
function offset(e:WheelEvent,node:HTMLElement){
  const r=node.getBoundingClientRect()
  return {x:e.clientX-r.left,y:e.clientY-r.top}
}
function rotate(c:Camera,dx:number,dy:number,{w,h}:Size):Camera{
  return {...c,yaw:c.yaw-dx*4/w,pitch:clamp(c.pitch+dy*3/h,-Math.PI/2,Math.PI/2)}
}
function changed(view:View,next:UV){return Math.abs(view.u-next.u)+Math.abs(view.v-next.v)>.001}

export default function Desk(props:Props){
  const id=props.path.split('/')[0]
  if(!valid(id)&&id!=='GI-02')return <Missing list="start/cuts" label="절단 목록"/>
  return <Viewer {...props}/>
}
function Viewer({path,go}:Props){
  const [s,set]=useState(()=>read(path))
  const [mode,show]=useState<Mode>('both')
  const [tags,label]=useState(false)
  const [step,coach]=useState(()=>path.endsWith('/guide')?0:-1)
  const [notice,tell]=useState('')
  const [share,manual]=useState('')
  const [hover,point]=useState<UV|null>(null)
  const [shown,display]=useState<Surface>()
  const [still,loaded]=useState('')
  const [failed,fail]=useState(false)
  const [retry,again]=useState(0)
  const model=useRef<HTMLDivElement>(null)
  const optical=useRef<HTMLDivElement>(null)
  const volume=useRef<HTMLCanvasElement>(null)
  const screen=useRef<HTMLCanvasElement>(null)
  const lens=useRef<HTMLCanvasElement>(null)
  const engine=useRef<ReturnType<typeof volumeEngine>|null>(null)
  const size=useBox(model)
  const {cut,topic,variant,camera,stain,view,mark,open}=s
  const source=useMemo(()=>block(topic,variant),[topic,variant])
  const poly=useMemo(()=>outline(cut),[cut])
  const job={...source,...cut,...view,stain,focus:0}
  const {frame,overview,size:scope,tags:regions}=useSlide(lens,job,false,undefined,true)
  const match={...job,w:0,h:0}
  const current=frame&&sameSection(frame.view,match)?frame:null
  const map=overview&&sameSection(overview.view,match)?overview:null
  const base=useMemo(()=>texture(null,map),[map])
  // Keep the section uniform during zoom/pan. The viewport accent is the
  // only thing that moves on a fully sampled cut surface.
  const image=useMemo(()=>map&&map.view.w>=440?base:current?.fine?texture(current,map):base,[current,map,base])
  const first=!shown&&!failed?opening(s):undefined
  const scale=Math.min(size.w/cutExtent.w,size.h/cutExtent.h)
  const pose=useMemo(()=>first&&first===still&&scale>0?
    {...size,...cut,...camera,scale:scale*camera.zoom,stain,open}:undefined,[first,still,scale,size,cut,camera,stain,open])
  const active=shown&&shown.open===open&&matches(shown,job)?shown:pose
  const projection=active?.open?project(active,size):undefined
  const both=mode==='both'
  const target=hover&&inside(poly,hover)?hover:view
  const location3d=worldPoint(section(cut),target.u,target.v)
  const xy=place(scope,view,target)
  const edge=!!projection&&Math.abs(projection.facing)<.045
  const adjust=(patch:Partial<State>)=>set(v=>({...v,...patch}))
  function teach(at:number){
    show('both');coach(at)
    if(at>=0&&at<4)adjust({open:true,mark:true,...(at===2&&edge?{camera:cameraFor(cut)}:{})})
  }
  const done=(at:number)=>{if(step===at)coach(at+1)}
  useEffect(()=>{
    document.title=(names.get(topic)??topic)+' · 3D 조직 절단 — Patho Slide'
  },[topic])
  useEffect(()=>{
    if(!notice)return
    const timer=window.setTimeout(()=>tell(''),2400)
    return ()=>clearTimeout(timer)
  },[notice])
  useEffect(()=>{
    function key(e:globalThis.KeyboardEvent){
      if(e.key==='Escape'){
        if(share)manual('')
        else if(step>=0)coach(-1)
        else if(!both)show('both')
        else point(null)
      }
    }
    document.addEventListener('keydown',key)
    return ()=>document.removeEventListener('keydown',key)
  },[share,step,both])

  useLayoutEffect(()=>{
    const el=volume.current!
    display(undefined);fail(false);point(null)
    el.getContext('2d')!.clearRect(0,0,el.width,el.height)
    const renderer=volumeEngine(el,source,(req,scale)=>{
      if(req&&scale)display({...req,scale})
    },()=>fail(true))
    engine.current=renderer
    return ()=>{renderer.dispose();engine.current=null}
  },[source,retry])
  useLayoutEffect(()=>{
    if(mode!=='scope'&&size.w&&size.h)engine.current?.render({...camera,...cut,open,mask:0,selected:null,stain})
  },[mode,size,camera,cut,stain,open,source,retry])
  useLayoutEffect(()=>{
    drawSurface(screen.current!,active,image,view,size,scope,mark)
  },[active,image,view,scope,size,mark])
  function change(c:Cut,align=false,preserve=false){
    const delta=((c.azimuth??0)-(cut.azimuth??0))*Math.PI/180
    const next=preserve?camera:align||!open?cameraFor(c):delta?{...camera,yaw:camera.yaw+delta}:camera
    adjust({cut:c,open:true,camera:next,view:bounded(outline(c),view)})
    point(null);done(1)
  }
  function face(){
    adjust({open:true,camera:cameraFor(cut,true)})
    point(null)
  }
  function jump(path:string){
    history.replaceState(history.state,'','#'+pathFor(s))
    go(path)
  }
  function reset(){
    set(make(topic));show('both');point(null);label(false);coach(-1);manual('');tell('처음 시야로 돌아왔습니다.')
  }
  async function copy(){
    const url=new URL(location.href)
    url.hash=pathFor(s)
    try{await navigator.clipboard.writeText(url.href);tell('현재 절단면과 배율이 담긴 링크를 복사했습니다.')}
    catch{manual(url.href)}
  }
  function move(drag:Point,ratio=1,dx=0,dy=0){
    set(prev=>({...prev,view:bounded(poly,navigation(scope,prev.view,drag,ratio,dx,dy))}))
    point(null)
    if(ratio>1)done(3)
  }
  function zoom(factor:number){move({x:scope.w/2,y:scope.h/2},factor)}
  function turn(dx:number,dy:number,ratio=1){
    set(prev=>{
      const c=rotate(prev.camera,dx,dy,size)
      return {...prev,camera:{...c,zoom:clamp(c.zoom*ratio,.52,2.8)}}
    })
    point(null)
    if(dx||dy)done(0)
  }
  function pick(p:Point){
    if(!open){adjust({open:true,camera:cameraFor(cut)});tell('단면을 눌러 관찰할 위치를 선택하세요.');return}
    const hit=projection?.hit(p)
    if(!hit){
      if(edge){face();tell('절단면을 정면으로 맞췄습니다.')}
      else tell(active?'모형의 잘린 면 안을 눌러 보세요.':'절단면을 그리고 있습니다.')
      return
    }
    adjust({view:{...view,...hit}})
    point(null);done(2)
    if(mode==='model')show('both')
  }
  function key(e:KeyboardEvent,solid:boolean){
    const delta=arrow[e.key]
    if(!delta&&!['+','=','-','0'].includes(e.key))return
    if(e.altKey||e.ctrlKey||e.metaKey)return
    e.preventDefault()
    if(e.key==='0')return solid?face():adjust({view:fit(poly,scope)})
    if(!delta){
      const factor=e.key==='-'?.8:1.25
      return solid?turn(0,0,factor):zoom(factor)
    }
    const [x,y]=delta
    if(solid)turn(x*size.w*.035,y*size.h*.045)
    else move({x:0,y:0},1,-x*scope.w*.09,-y*scope.h*.09)
  }
  useWheel(model,e=>turn(0,0,low(e)))
  useWheel(optical,e=>move(offset(e,optical.current!),low(e)))
  const drag3d=useGestures({drag:({dx,dy,ratio,multi})=>multi?turn(0,0,ratio):turn(dx,dy),tap:pick})
  const drag2d=useGestures({drag:e=>move(e,e.ratio,e.dx,e.dy),tap:p=>{
    const hit=onSlide(scope,view,p)
    if(inside(poly,hit)){adjust({view:{...view,...hit}});point(null);done(2)}
  }})
  const px=mark&&projection&&!edge&&changed(view,target)?projection.screen(target):undefined
  const togglePane=(opening:Mode)=>{point(null);show(both?opening:'both')}
  return <div className="ct-desk" data-pane={mode} data-step={step} data-topic={topic} data-variant={variant}>
    <Header s={s} go={jump} reset={reset} copy={copy} guide={step>=0}
      help={()=>teach(step>=0?-1:0)} choose={t=>jump('cut/'+t)}
      change={n=>{point(null);adjust({variant:n})}}/>
    {step>=0&&<Coach index={step} move={teach}/>}
    {share&&<div className="ct-copy"><label>시야 링크<input autoFocus readOnly value={share} onFocus={e=>e.target.select()}/></label>
      <button onClick={()=>manual('')} aria-label="링크 닫기"><X/></button></div>}
    <div className="ct-board">
      <section className="ct-left" aria-label="입체 모형">
        <div className="ct-ribbon">
          <strong><Box/>3D 조직</strong>
          <div className="ct-segment">
            <button aria-pressed={!open} title="자르기 전 모형" onClick={()=>adjust({open:false})}>전체</button>
            <button aria-pressed={open} title="절단면과 슬라이드 연결" onClick={()=>{adjust({open:true});done(1)}}>단면</button>
          </div>
          <button title="절단면을 정면에서 보기" className="ct-face" onClick={face}><Focus/>정면</button>
          <div className="ct-grow"/>
          <button title="모형 축소" aria-label="모형 축소" onClick={()=>turn(0,0,.8)}><Minus/></button>
          <button title="시점 초기화" aria-label="시점 초기화" onClick={()=>adjust({camera:cameraFor(cut)})}><RotateCcw/></button>
          <button title="모형 확대" aria-label="모형 확대" onClick={()=>turn(0,0,1.25)}><Plus/></button>
          <Enlarge name="모형" single={!both} toggle={()=>togglePane('model')}/>
        </div>
        <div ref={model} className="ct-volume" tabIndex={0} role="group" aria-label="3D 모형 · 방향키로 회전, 더하기와 빼기로 확대와 축소"
          onKeyDown={e=>key(e,true)} {...drag3d} onPointerLeave={()=>point(null)}
          onMouseMove={e=>{
            if(e.buttons||!projection||!mark||!both)return
            const rect=e.currentTarget.getBoundingClientRect()
            point(projection.hit({x:e.clientX-rect.left,y:e.clientY-rect.top}))
          }}>
          {first&&<img className="ct-still" alt="" src={first} draggable={false}
            style={{width:scale*cutExtent.w,height:scale*cutExtent.h}} onLoad={()=>loaded(first)}/>}
          <canvas aria-label="모의 조직 입체상" ref={volume}/>
          <canvas aria-hidden="true" ref={screen} className="ct-surface"/>
          {px&&<Reticle point={px}/>}
          {!shown&&!pose&&!failed&&<div className="ct-wait">3D 모형을 만드는 중…</div>}
          {failed&&<button className="ct-retry" onClick={()=>again(n=>n+1)}>3D 모형 다시 열기</button>}
          {edge&&<button className="ct-retry" onClick={face}>절단면 정면으로 보기</button>}
          <div className="ct-angle">{open?(projection&&projection.facing<0?'뒷면 · ':'')+cut.angle+'°　'+cut.position+'%':'전체 모형'}</div>
          <div className="ct-volume-hint">{open?'끌어서 회전 · 잘린 면을 눌러 시야 이동':'끌어서 회전 · 단면을 누르면 절편과 연결'}</div>
        </div>
      </section>
      <section className="ct-right" aria-label="가상 현미경">
        <div className="ct-ribbon">
          <strong><Microscope/><span>모의 슬라이드</span></strong>
          <select aria-label="모의 염색" title={'모의 염색 · '+dyes[stain]} value={stain} onChange={e=>adjust({stain:e.target.value as Stain})}>
            {Object.entries(dyes).map(([key,name])=><option key={key} value={key}>{key===name?name:key+' · '+name}</option>)}
          </select>
          <div className="ct-grow"/>
          <div className="ct-zooms">
            <button title="슬라이드 축소" aria-label="슬라이드 축소" onClick={()=>zoom(.8)}><Minus/></button>
            <select aria-label="슬라이드 배율" title="슬라이드 배율" value={view.zoom} onChange={e=>zoom(+e.target.value/view.zoom)}>
              {Array.from(new Set([100,200,400,800,1200,view.zoom])).sort((a,b)=>a-b).map(z=><option value={z} key={z}>{Math.round(z)}×</option>)}
            </select>
            <button title="슬라이드 확대" aria-label="슬라이드 확대" onClick={()=>zoom(1.25)}><Plus/></button>
          </div>
          <button title="절편 전체 맞춤" aria-label="절편 전체 맞춤" onClick={()=>adjust({view:fit(poly,scope)})}><Scan/></button>
          <button title="위치 표시" aria-label="위치 표시" aria-pressed={mark} onClick={()=>adjust({mark:!mark})}><Crosshair/></button>
          <button title="구조 이름" aria-label="구조 이름" aria-pressed={tags} onClick={()=>label(!tags)}><Tags/></button>
          <Enlarge name="슬라이드" single={!both} toggle={()=>togglePane('scope')}/>
        </div>
        <div className="ct-scope" ref={optical} role="group" aria-label="슬라이드 · 방향키로 이동, 더하기와 빼기로 확대와 축소"
          tabIndex={0} {...drag2d} onKeyDown={e=>key(e,false)} onPointerLeave={()=>point(null)}
          onMouseMove={e=>{
            if(e.buttons||!mark||!both)return
            const rect=e.currentTarget.getBoundingClientRect()
            const p=onSlide(scope,view,{x:e.clientX-rect.left,y:e.clientY-rect.top})
            point(inside(poly,p)?p:null)
          }}>
          <canvas ref={lens} aria-label="절단면의 모의 현미경 영상"/>
          {tags&&current?.fine&&regions.map(r=><span className="ct-region" key={r.name} style={{left:r.x*100+'%',top:r.y*100+'%'}}>{r.name}</span>)}
          {mark&&open&&both&&<Reticle point={xy}/>}
          <Scale width={scope.w} zoom={view.zoom}/>
          <div className="ct-scope-hint">끌어서 이동 · 휠 또는 두 손가락으로 확대</div>
        </div>
      </section>
      <Plane cut={cut} adjust={change} align={()=>change(fromCamera(camera,cut),false,true)}/>
    </div>
    <footer className="ct-foot">
      <span>{mark&&open&&both?<><i/>노란 테두리 = 모의 시야</>:'학습용 모의 영상'}<b>{names.get(topic)} · {stain}</b></span>
      <span className="ct-position">X {Math.round(100*location3d.x)}　Y {Math.round(100*location3d.y)}　Z {Math.round(100*location3d.z)} µm</span>
      <span>학습용 모의 영상 · 실제 표본과 차이가 있습니다.</span>
      <Links s={s} go={jump}/>
    </footer>
    {notice&&<div className="ct-notice" role="status"><Check/>{notice}</div>}
  </div>
}
