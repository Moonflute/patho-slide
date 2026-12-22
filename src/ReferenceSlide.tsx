import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { ArrowUpRight, Link2, Link2Off, Maximize, Minimize, Minus, Plus, Scan, X, RotateCw } from 'lucide-react'
import {descriptions,isLibraryKey} from './scanLibrary'
import {planeBox} from './plane'
import {Ink} from './Ink'
import { clamp } from './anatomy'
import { bounded, nearby,scanNotes, pairFor, landmark, nativeWidth, scanFor, tilePlan, type Reference } from './wsi'

const path=(key:string)=>'./wsi/'+key+'/'
function tileViewer(canvas:HTMLCanvasElement,failed:(error:boolean)=>void,scan:ReturnType<typeof scanFor>) {
  const ctx=canvas.getContext('2d',{alpha:false})!
  const cache=new Map<string,HTMLImageElement>()
  const pending=new Map<string,HTMLImageElement>()
  const errors=new Set<string>()
  const base=new Image()
  const small=matchMedia('(max-width:800px), (pointer:coarse)').matches
  const connection=(navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string}}).connection
  const preload=!connection?.saveData&&!/2g|3g/.test(connection?.effectiveType??'')
  let capacity=small?22:48
  let idle=0,moved=false
  let raf=0,disposed=false
  let view:Reference
  function schedule(){
    if(!raf && !disposed) raf=requestAnimationFrame(paint)
  }
  function request(key:string,speculative=false){
    const image=new Image()
    image.decoding='async'
    if(speculative)image.fetchPriority='low'
    pending.set(key,image)
    image.onload=()=>{
      pending.delete(key)
      cache.set(key,image)
      while(cache.size>capacity) cache.delete(cache.keys().next().value!)
      if(!speculative||view!==origin)schedule()
    }
    const origin=view
    image.onerror=()=>{
      pending.delete(key)
      if(!speculative)errors.add(key)
      if(!speculative||view!==origin)schedule()
    }
    image.src=path(scan.key)+key+'.webp'
  }
  function paint(){
    raf=0
    if(!view || !canvas.clientWidth || !canvas.clientHeight) return
    const ratio=Math.min(devicePixelRatio,small?1.46:1.7,(small?1030:1600)/canvas.clientWidth,(small?1080:1480)/canvas.clientHeight)
    const w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio)
    if(canvas.width!==w) canvas.width=w
    if(canvas.height!==h) canvas.height=h
    const plan=tilePlan(view,w,h)
    const {left,top,scale,quality,tiles}=plan
    capacity=Math.max(tiles.length+6,small?22:48)
    ctx.fillStyle='#e7e9e9'
    ctx.fillRect(0,0,w,h)
    const px=(x:number)=>Math.round((x-left)*scale)
    const py=(y:number)=>Math.round((y-top)*scale)
    if(base.naturalWidth) ctx.drawImage(base,px(0),py(0),px(scan.width)-px(0),py(scan.height)-py(0))
    let missing=0,broken=false
    // Keep the overview visible during a fling. Only the newest viewport
    // supplies work to the bounded download queue, with the centre first.
    for(const {x,y,key,stride} of tiles){
      const image=cache.get(key)
      if(!image){
        missing++
        if(errors.has(key)) broken=true
        else if(!pending.has(key) && pending.size<5) request(key)
        continue
      }
      cache.delete(key)
      cache.set(key,image)
      ctx.drawImage(image,px(x),py(y),px(Math.min(x+stride,scan.width))-px(x),py(Math.min(y+stride,scan.height))-py(y))
    }
    canvas.dataset.quality=broken?'error':missing?'preview':'fine'
    canvas.dataset.tiles=String(tiles.length)
    canvas.dataset.level=quality
    if(scan.key!=='colon')canvas.title=quality==='detail'?'약 '+(scan.mpp/4).toFixed(2)+' µm/픽셀':quality==='mixed'?'고해상도 영역 경계':'전체 스캔 · 약 '+scan.mpp.toFixed(2)+' µm/픽셀'
    clearTimeout(idle)
    if(!missing&&view.zoom&&preload&&moved){
      idle=window.setTimeout(()=>{
        if(disposed||document.hidden||pending.size)return
        for(const key of nearby(scan.key,plan,small?2:4)){
          if(!cache.has(key)&&!pending.has(key)&&!errors.has(key))request(key,true)
        }
      },small?440:230)
    }
    failed(broken)
  }
  base.onload=schedule
  base.src=path(scan.key)+'0/0/0.webp'
  const observer=new ResizeObserver(schedule)
  observer.observe(canvas)
  return {
    set(r:Reference){
      if(view&&(view.x!==r.x||view.y!==r.y||view.zoom!==r.zoom))moved=true
      clearTimeout(idle);view=r;schedule()
    },
    retry(){errors.clear();schedule()},
    dispose(){
      disposed=true;clearTimeout(idle);base.onload=null
      cancelAnimationFrame(raf)
      observer.disconnect()
      for(const img of pending.values()){img.onload=img.onerror=null;img.removeAttribute('src')}
      cache.clear()
    },
  }
}

type Props={
  value:Reference; update:(r:Reference)=>void; modelZoom:number
  jump:(long:boolean)=>void; close:()=>void
}
export default function ReferenceSlide({value,update,modelZoom,jump,close}:Props) {
  const canvas=useRef<HTMLCanvasElement>(null)
  const engine=useRef<ReturnType<typeof tileViewer> | null>(null)
  const [failed,setFailed]=useState(false)
  const [full,expand]=useState(false)
  const [hint,describe]=useState<number|null>(null)
  function visit(n:number){describe(n);jump(n===1)}
  const [size,resize]=useState({w:1,h:1})
  const pointers=useRef(new Map<number,{x:number;y:number}>())
  const scan=scanFor(value.organ)
  const {other,extra,credit,link}=pairFor(scan.key)
  const preview=path(scan.key)+'0/0/0.webp'
  const span=value.zoom ? nativeWidth(value.zoom,value.organ) : Math.max(scan.width,scan.height*size.w/size.h)
  const high=span*size.h/size.w
  const microns=span*scan.mpp
  const bar=[5000,2000,1000,500,200,100,50,25,20,10,5].find(n=>n*size.w/microns<=Math.min(150,size.w*.27))??5
  useLayoutEffect(()=>{
    const el=canvas.current!
    engine.current=tileViewer(el,setFailed,scan)
    const check=()=>resize({w:Math.max(1,el.clientWidth),h:Math.max(1,el.clientHeight)})
    const observer=new ResizeObserver(check)
    observer.observe(el)
    check()
    return ()=>{observer.disconnect();engine.current?.dispose()}
  },[])
  useLayoutEffect(()=>engine.current?.set(value),[value])
  useEffect(()=>{
    if(!full)return
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.stopPropagation();expand(false)}}
    window.addEventListener('keydown',key,true)
    return ()=>window.removeEventListener('keydown',key,true)
  },[full])
  function fit(){
    describe(null)
    update({...value,x:scan.width/2,y:scan.height/2,zoom:0,linked:false})
  }
  function fitTissue(){
    describe(null)
    // Fractions of the original scan bounds. For multi-fragment specimens,
    // centre the fragment containing the first observation point.
    const [x,y,w,h]=isLibraryKey(scan.key)?descriptions[scan.key].fit:{
      coad:[.5,.48,.91,.92],stad:[.49,.49,.79,.79],ileum:[.25,.22,.25,.32],
      lihc:[.34,.33,.54,.56],ccrcc:[.49,.56,.55,.5],luad:[.52,.49,.68,.47],brca:[.5,.48,.89,.93],
      colon:[.51,.44,.68,.76],stomach:[.52,.5,.83,.79],small:[.72,.79,.36,.32],
      liver:[.26,.71,.43,.55],kidney:[.53,.78,.22,.37],lung:[.51,.5,.72,.76],breast:[.56,.5,.76,.7],
    }[scan.key]
    const visible=Math.max(scan.width*w,scan.height*h*size.w/size.h)
    update({...value,x:x*scan.width,y:y*scan.height,zoom:82000/(scan.mpp*visible),linked:false})
  }
  function zoom(factor:number,x=0,y=0) {
    const n=clamp((value.zoom||12.5)*factor,value.zoom&&value.zoom<12.5?1:12.5,800)
    if(factor<1&&value.zoom&&value.zoom<12.5)return fit()
    if(n===value.zoom && factor<1 && n===12.5) return fit()
    const distance=span-nativeWidth(n,value.organ)
    update(bounded({...value,x:value.x+x*distance,y:value.y+y*distance,zoom:n,linked:value.linked&&n>=100}))
  }
  function pan(dx:number,dy:number){
    if(!value.zoom)return
    update(bounded({...value,x:value.x+dx*span,y:value.y+dy*span}))
  }
  const zoomRef=useRef(zoom)
  zoomRef.current=zoom
  useEffect(()=>{
    const el=canvas.current!
    let total=0,last=0
    const wheel=(e:WheelEvent)=>{
      if(e.ctrlKey||e.metaKey)return
      describe(null)
      e.preventDefault()
      if(e.timeStamp-last>160 || Math.sign(total)!==Math.sign(e.deltaY)) total=0
      last=e.timeStamp
      total+=e.deltaY*(e.deltaMode?40:1)
      if(Math.abs(total)<45)return
      const rect=planeBox(el)
      zoomRef.current(total>0?.5:2,...rect.offsets(rect.point(e)))
      total=0
    }
    el.addEventListener('wheel',wheel,{passive:false})
    return ()=>el.removeEventListener('wheel',wheel)
  },[])
  function navigate(e:PointerEvent<HTMLImageElement>){
    describe(null)
    const el=e.currentTarget
    const rect=el.getBoundingClientRect()
    el.setPointerCapture(e.pointerId)
    const move=(p:{clientX:number;clientY:number})=>update(bounded({...value,linked:false,
      zoom:value.zoom||100,x:(p.clientX-rect.left)/rect.width*scan.width,y:(p.clientY-rect.top)/rect.height*scan.height}))
    move(e)
    el.onpointermove=move
    el.onlostpointercapture=()=>{el.onpointermove=null}
  }
  const toggle=()=>update({...value,zoom:value.linked?value.zoom:modelZoom,linked:!value.linked})
  const point=(e:PointerEvent<HTMLCanvasElement>)=>planeBox(e.currentTarget).point(e)
  return <section className={'reference'+(full?' reference-full':'')} aria-label={'실제 '+scan.name+' 전장 슬라이드'}>
    <header className="pair-head"><strong>실제 표본</strong><span>{scan.name} · H&amp;E</span>
      <button title="시야 폭과 이동 거리 연동" aria-label="실제 표본 연동" aria-pressed={value.linked} onClick={toggle}>
        {value.linked?<Link2/>:<Link2Off/>}{value.linked?'연동':'독립'}</button>
      <button aria-label={full?'실제 표본 축소':'실제 표본 전체 화면'} onClick={()=>expand(!full)}>{full?<Minimize/>:<Maximize/>}</button>
      <button aria-label="실제 표본 닫기" onClick={close}><X/></button>
    </header>
    <div className="viewport">
      <canvas ref={canvas} tabIndex={0} aria-label={scan.name+' H&E 조직 영상. 방향키로 이동하고 더하기와 빼기로 확대하거나 축소합니다.'}
        onKeyDown={e=>{
          if(e.key.startsWith('Arrow')){
            e.preventDefault()
            pan(e.key==='ArrowRight'?.1:e.key==='ArrowLeft'?-.1:0,e.key==='ArrowDown'?.1:e.key==='ArrowUp'?-.1:0)
          }
          if(['+','='].includes(e.key))zoom(2)
          if(e.key==='-')zoom(.5)
          if(e.key==='Home')fit()
        }}
        onPointerDown={e=>{
          if(e.button!==0)return
          describe(null)
          e.currentTarget.setPointerCapture(e.pointerId)
          pointers.current.set(e.pointerId,point(e))
        }}
        onPointerMove={e=>{
          const touches=pointers.current,old=touches.get(e.pointerId)
          if(!old)return
          const p=point(e)
          if(touches.size===2){
            const second=[...touches.values()].find(q=>q!==old)!
            const ratio=Math.hypot(p.x-second.x,p.y-second.y)/Math.hypot(old.x-second.x,old.y-second.y)
            if(ratio<1.32 && ratio>.76)return
            const rect=planeBox(e.currentTarget)
            zoom(ratio>1?2:.5,...rect.offsets({x:(p.x+second.x)/2,y:(p.y+second.y)/2}))
          } else pan((old.x-p.x)/size.w,(old.y-p.y)/size.w)
          touches.set(e.pointerId,p)
        }}
        onLostPointerCapture={e=>pointers.current.delete(e.pointerId)}
        onDoubleClick={e=>{const b=planeBox(e.currentTarget);zoom(2,...b.offsets(b.point(e)))}}/>
      <Ink scan canvas={canvas} center={{u:value.x*scan.mpp/100,v:value.y*scan.mpp/100}} span={microns/100} scale={bar/100} caption={scan.name+' · H&E'}
        credit={credit+' · '+new URL(link,location.href).href}/>
      <div className="navigator scan-map">
        <img alt="실제 표본 전체 지도" src={preview} draggable={false} onPointerDown={navigate}/>
        <i style={{left:(value.x-span/2)*100/scan.width+'%',top:(value.y-high/2)*100/scan.height+'%',
          width:span*100/scan.width+'%',height:high*100/scan.height+'%'}}/>
      </div>
      {hint!==null&&<button className="scan-note" onClick={()=>describe(null)} aria-label="관찰점 안내 닫기">
        <strong>관찰점 {hint+1}</strong>{scanNotes[scan.key][hint]}<X/>
      </button>}
      <span className="scale"><b>{bar} µm</b><i style={{width:bar*size.w/microns}}/></span>
      <div className="view-tools">
        <button className="tissue-fit" onClick={fitTissue} title="주요 조직 조각에 맞추기">조직 맞춤</button>
        <button onClick={fit} aria-label="실제 표본 전체 보기" title="전장 보기"><Scan/></button>
        <button onClick={()=>zoom(.5)} disabled={!value.zoom} aria-label="표본 배율 낮추기"><Minus/></button>
        <button onClick={()=>zoom(2)} disabled={value.zoom===800} aria-label="표본 배율 높이기"><Plus/></button>
      </div>
      {failed&&<button className="retry" onClick={()=>engine.current?.retry()}><RotateCw/>타일 다시 불러오기</button>}
    </div>
    <div className="scan-info">
      {other!==scan.key&&<button className="other-scan" title="같은 장기의 다른 전장 표본" onClick={()=>update({...landmark(false,value.zoom||200,other==='colon'?undefined:other),linked:false})}>{extra&&pairFor(scan.key).first!==scan.key?'기준 표본':other==='ileum'?'회장 2':'종양 표본'}</button>}
      <button onClick={()=>visit(0)}>{value.organ?'관찰점 1':'가로 샘'}</button><button onClick={()=>visit(1)}>{value.organ?'관찰점 2':'세로 샘'}</button>
      <a href={link} target="_blank" rel="noreferrer" title="표본 출처 및 라이선스">{credit}<ArrowUpRight/></a>
    </div>
  </section>
}
