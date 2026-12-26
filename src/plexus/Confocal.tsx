import {useEffect,useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {ChevronLeft,ChevronRight,Copy,Crosshair,Info,Minus,Pause,Play,Plus,RotateCcw,Ruler,Scan,X} from 'lucide-react'
import {rotate,zoomTo} from '../molecular/camera'
import {fields} from './fields'
import {itemPath,sampleFor,source,specimens,type Specimen} from './directory'
import {bounded,clamp,colors,defaultDisplay,depthAxis,dims,isMono,planeAxes,scale,sectionRange,values,type Axis,type Vec} from './grid'
import {initial,address,channels as fluor,observations,open,type DisplayState,type Mode} from './learning'
import {resetView,type Model,type View} from './raster'
import {fit,type Flat} from './panes'
import {Optical,Volume} from './Canvases'
import {useField,type Cache} from './useField'

type Props={id:Specimen;start?:string;cache:Cache;link:(path:string)=>void;remember:(slug:string)=>void}
type Page='two'|'three'
const axes=[2,1,0] as const
const modeInfo:Record<Mode,string>={
  surface:'밝기 기준으로 계산한 표면입니다. 세포의 해부학적 경계를 뜻하지 않습니다.',
  volume:'깊이에 따라 신호를 반투명하게 쌓고 음영을 더했습니다.',
  mip:'채널별 최대강도를 겹칩니다. 겹친 신호의 실제 깊이는 다를 수 있습니다.'
}
const compact='(max-width: 875px), (max-height: 525px)'
function useNarrow(){
  const [value,set]=useState(()=>matchMedia(compact).matches)
  useEffect(()=>{
    const m=matchMedia(compact)
    const read=()=>set(m.matches)
    read();m.addEventListener('change',read)
    return ()=>m.removeEventListener('change',read)
  },[])
  return value
}
function Zoom({name,zoom,fit,children}:{name:string;zoom:(factor:number)=>void;fit:()=>void;children?:ReactNode}){
  return <span className="px-zoom">
    <button onClick={()=>zoom(1/1.23)} title={name+' 축소'}><Minus/></button>
    <button onClick={fit} title={name+' 맞춤'}><Scan/></button>
    <button onClick={()=>zoom(1.23)} title={name+' 확대'}><Plus/></button>
    {children}
  </span>
}
function Spin({on,click,title}:{on:boolean;click:()=>void;title:string}){
  return <button onClick={click} title={title+(on?' 정지':' 시작')} aria-pressed={on}>{on?<Pause/>:<Play/>}</button>
}
export default function Confocal({id,start,link,cache,remember}:Props){
  const narrow=useNarrow()
  const [page,tab]=useState<Page>('two')
  const [opening]=useState(()=>open(id,start))
  const [target,pick]=useState(opening.target)
  const [state,set]=useState<DisplayState>(opening.state)
  const [view,camera]=useState<View>(opening.view)
  const [image,lens]=useState<Flat>(fit)
  const [jump,pointTo]=useState(0)
  const [spin,rotateAuto]=useState(false),[running,play]=useState(false)
  const [markDots,mark]=useState<Vec[]>([]),[measure,ruler]=useState(false)
  const [cross,markPoint]=useState(true),[showOptions,options]=useState(false)
  const [alert,announce]=useState(''),[url,offer]=useState('')
  const show2D=!narrow||page==='two',show3D=!narrow||page==='three'
  const {data,result,worker,error,retry}=useField(id,cache,show3D)
  const {axis,p,mode,threshold,channels,gain,trim,radius,plane}=state
  const max=dims(id)[axis]-1,at=p[axis]
  const [first,last]=sectionRange({id,axis,at,radius})
  const readings=data?values(id,data,p):null
  const grid=fields[id],sample=sampleFor(id),spots=observations[id]
  const field:Model={...state,...view,id,at,surface:mode==='surface'?Math.round(threshold*2.55):0,projection:mode==='mip'}
  const selected=spots[target]
  const stepMicron=scale(id)[axis]
  const stop=()=>{rotateAuto(false);play(false)}
  const patch=(part:Partial<DisplayState>)=>set(s=>({...s,...part}))
  const reference=useRef(remember)
  reference.current=remember
  useLayoutEffect(()=>{reference.current(address(state,view))},[state,view])
  useEffect(()=>{
    if(!alert)return
    const timer=window.setTimeout(()=>announce(''),2100)
    return ()=>clearTimeout(timer)
  },[alert])
  useEffect(()=>{
    if(!running)return
    const timer=window.setInterval(()=>{
      if(document.hidden)return
      set(s=>{
        const point=[...s.p] as Vec
        point[axis]=(point[axis]+1)%(max+1)
        return {...s,p:point}
      })
    },trim?144:107)
    return ()=>clearInterval(timer)
  },[running,axis,max,trim])
  useEffect(()=>{
    if(!spin||!show3D)return
    const timer=window.setInterval(()=>{
      if(!document.hidden)camera(v=>({...v,matrix:rotate(v.matrix,.022,0)}))
    },42)
    return ()=>clearInterval(timer)
  },[spin,show3D])
  useEffect(()=>{stop()},[narrow])

  function locate(point:Vec){
    stop();mark([]);markPoint(true);ruler(false)
    patch({p:bounded(id,point)})
  }
  function follow(point:Vec){
    locate(point)
    // Follow the selected voxel to one plane, preserving camera and axis.
    patch({radius:0})
    pointTo(i=>i+1)
    if(narrow)tab('two')
  }
  function depth(n:number){
    const point=[...p] as Vec
    point[axis]=n;locate(point)
  }
  function chooseAxis(value:Axis){
    stop();mark([]);lens(fit);ruler(false);patch({axis:value,radius:0})
  }
  function spot(i:number){
    stop();mark([]);ruler(false);markPoint(true);pick(i);camera(resetView());lens(fit)
    set({...initial(id),channels:spots[i].mask,p:spots[i].p})
  }
  function reset(){
    stop();mark([]);ruler(false);markPoint(true);pick(0);camera(resetView());lens(fit)
    set(initial(id))
  }
  function toggle(i:number){
    const n=channels^(1<<i)
    if(n)patch({channels:n})
    else announce('한 채널은 켜 둡니다. 다른 채널을 먼저 선택하세요.')
  }
  async function copy(){
    stop()
    const path=new URL(location.href)
    path.hash=itemPath(id)+'/'+address(state,view)
    offer('')
    try{await navigator.clipboard.writeText(path.href);announce('위치 링크를 복사했습니다.')}
    catch{offer(path.href)}
  }
  const depthRow=<div className="px-step">
    <Spin title="연속 절단면 재생" on={running} click={()=>{rotateAuto(false);mark([]);ruler(false);play(!running)}}/>
    <button title="이전 단면" onClick={()=>depth(at-1)} disabled={!at}><ChevronLeft/></button>
    <input aria-label={depthAxis[axis]+' 위치'} type="range" min={0} max={max} value={at}
      onChange={e=>depth(e.target.valueAsNumber)}/>
    <button title="다음 단면" onClick={()=>depth(at+1)} disabled={at===max}><ChevronRight/></button>
    <output>{radius&&show2D?first+1+'–'+(last+1):at+1} / {max+1}</output>
  </div>

  return <div className="px-main">
    <aside className="px-sidebar" aria-label="공초점 시야와 표지">
      <h3>소아 결장 · 근층간신경총</h3>
      <div className="px-samples">
        {specimens.map((s,i)=><div key={s.id}>
          {i===1&&<h4>히르슈스프룽병 · 동일 절제 검체</h4>}
          <button aria-pressed={id===s.id} onClick={()=>{if(id!==s.id)link('plexus/'+s.id)}} title={s.topic}>
            <img width={52} height={50} src={source(s.id+'-thumb.webp')} alt=""/>
            <span><strong>{s.label}</strong><small>{dims(s.id)[2]}층 · 간격 {fields[s.id].pitch[2].toFixed(2)} μm</small></span>
          </button>
        </div>)}
      </div>
      <div className="px-small-switch">
        <select aria-label="공초점 표본 선택" value={id} onChange={e=>link('plexus/'+e.target.value)}>
          {specimens.map(s=><option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
        <button aria-pressed={page==='two'} onClick={()=>{stop();tab('two')}}>단면</button>
        <button aria-pressed={page==='three'} onClick={()=>{stop();tab('three')}}>3D 회전</button>
        <span className="px-fill"/>
        <button title="위치 복사" onClick={copy}><Copy/></button>
      </div>
      <h3>형광 채널 <button title="표시 범위와 표지 설명" aria-expanded={showOptions} onClick={()=>options(!showOptions)}><Info/></button></h3>
      <div className="px-channels">
        {fluor.map((c,i)=><button className="px-channel" key={c.name} aria-pressed={!!(channels&(1<<i))} onClick={()=>toggle(i)} aria-label={c.name} title={c.note}>
          <i style={{background:'rgb('+colors[i].join(',')+')'}}/><span>{c.name}<small>{c.caption}</small></span>
          {readings&&<output>{readings[i]}</output>}
        </button>)}
        <button className="px-opt" aria-pressed={showOptions} onClick={()=>options(!showOptions)} title="대비와 채널 설명" aria-expanded={showOptions}><Info/></button>
      </div>
      <div className="px-quant">십자선 위치 · 2×2 평균 밝기</div>
      <div className="px-sidebar-actions">
        <button title="모든 채널과 기본 밝기" onClick={()=>patch(defaultDisplay)}>모두 켜기</button>
        <button aria-pressed={showOptions} onClick={()=>options(!showOptions)}>표시 설정</button>
      </div>
      <p className="px-hint">시야마다 대비가 다릅니다. 형광의 밝기를 서로 비교할 수 없습니다.</p>
    </aside>
    <div className="px-tools">
      <strong>{sample.label}</strong>
      <span>{grid.dims[0]} × {grid.dims[1]} × {grid.dims[2]} · Z 간격 {grid.pitch[2].toFixed(3)} μm</span>
      <span className="px-fill"/>
      <button onClick={()=>markPoint(!cross)} aria-pressed={cross}><Crosshair/>십자선</button>
      <button onClick={reset}><RotateCcw/>초기화</button>
      <button onClick={copy}><Copy/>위치 복사</button>
    </div>
    {data?<div className="px-pair">
      <section hidden={!show2D} className="px-device px-two" aria-label="공초점 단면과 측정">
        <div className="px-tool">
          <strong>{axis===2?'광학 단면':'직교 재구성'}</strong>
          {axes.map(a=><button key={a} aria-pressed={axis===a} onClick={()=>chooseAxis(a)}>{planeAxes[a]}</button>)}
          <span className="px-fill"/>
          <Zoom name="단면" zoom={factor=>lens(v=>zoomTo({...v,matrix:[]},factor))} fit={()=>lens(fit)}/>
        </div>
        <Optical {...{state,id,data,running,jump,view:image,set:lens,step:n=>depth(at+n),locate,cross,measure,marks:markDots,mark,active:show2D}}/>
        {show2D&&depthRow}
        <div className="px-tool px-secondary">
          <button onClick={()=>{stop();mark([]);ruler(!measure);patch({radius:0})}} aria-pressed={measure} title="이 단면에서 두 점 사이의 거리"><Ruler/>거리</button>
          <select aria-label="투영 범위" value={radius} onChange={e=>{ruler(false);mark([]);patch({radius:+e.target.value})}}>
            <option value={0}>한 층</option><option value={2}>최대 5층</option><option value={5}>최대 11층</option>
          </select>
          <span className="px-fill"/>
          <small>{stepMicron.toFixed(3)} μm 간격</small>
          <button className="px-opt" title="십자선" aria-pressed={cross} onClick={()=>markPoint(!cross)}><Crosshair/></button>
        </div>
      </section>
      <section hidden={!show3D} className="px-device px-three" aria-label="신경총 입체 관찰">
        <div className="px-tool">
          <select aria-label="입체 표시 방식" value={mode} onChange={e=>patch({mode:e.target.value as Mode})}>
            <option value="surface">3D 신호 표면</option><option value="volume">반투명 형광</option><option value="mip">최대강도 투영</option>
          </select>
          <Spin title="자동 회전" on={spin} click={()=>{play(false);rotateAuto(!spin)}}/>
          <button aria-pressed={plane} onClick={()=>patch({plane:!plane})} title="선택된 단면 위치 표시">단면선</button>
          <span className="px-fill"/>
          <Zoom name="입체" zoom={factor=>camera(v=>zoomTo(v,factor))} fit={()=>{stop();camera(resetView())}}/>
        </div>
        {error==='renderer'?<div className="px-loading-error">입체 화면을 열 수 없습니다.<button onClick={retry}>다시 시도</button></div>:
          <Volume {...{state,id,result,worker,model:field,set:camera,locate:follow,cross,stop,active:show3D}}/>}
        {show3D&&narrow?depthRow:<div className="px-tool px-secondary">
          <span>선택 위치로 자르기</span>
          {([0,-1,1] as const).map((v,i)=><button key={v} aria-pressed={trim===v} onClick={()=>patch({trim:v})}>
            {['전체',depthAxis[axis]+' ≤ '+(at+1),depthAxis[axis]+' ≥ '+(at+1)][i]}</button>)}
        </div>}
        <div className="px-tool px-secondary">
          <select className="px-opt" aria-label="단면을 기준으로 자르기" value={trim} onChange={e=>patch({trim:+e.target.value as 0|1|-1})}>
            <option value="0">전체</option><option value="-1">앞쪽</option><option value="1">뒤쪽</option>
          </select>
          {mode==='surface'?<label className="px-slider">표면 기준<input aria-label="표면 기준" type="range" min="8" max="75" value={threshold}
            onChange={e=>patch({threshold:e.target.valueAsNumber})}/><output>{threshold}%</output></label>:
            <span className="px-brief">{mode==='volume'?'반투명 합성 · 깊이 음영':'채널별 최대강도 · 깊이 중첩'}</span>}
          <button className="px-axis-reset" onClick={()=>{camera(v=>({...v,matrix:[1,0,0,0,1,0,0,0,1]}));stop()}} title="XY에 수직으로 보기">정면</button>
        </div>
      </section>
    </div>:<div className="px-loading-error">
      {error?'시야를 열 수 없습니다.':sample.label+' · 공초점 '+grid.dims[2]+'층 여는 중…'}
      {error&&<button onClick={retry}>다시 시도</button>}
    </div>}
    <div className="px-lessons">
      <div className="px-prompts">
        <div className="px-tool"><strong>관찰점</strong>
          {spots.map((s,i)=><button key={i} title={s.name+' · 추천 위치와 채널로 이동'} aria-pressed={i===target&&s.p.every((x,j)=>x===p[j])} onClick={()=>spot(i)}>{i+1}<span>{s.name}</span></button>)}
          <button className="px-opt" onClick={reset} title="초기화"><RotateCcw/></button>
        </div>
        <p>{narrow&&show3D?<><strong>드래그로 회전 · 신호를 눌러 단면으로 이동</strong> {modeInfo[mode]}</>:selected?.task??'공유한 단면입니다. 위 관찰점을 누르면 추천 위치와 채널로 이동합니다.'}</p>
      </div>
      <div className="px-action-notes">
        <strong>{show3D?'드래그로 회전 · 신호를 누르면 해당 단면으로 이동':'드래그로 이동 · 두 손가락으로 확대'}</strong>
        <p>{show3D?modeInfo[mode]:'슬라이더를 움직여 연속된 층에서 같은 위치를 확인하세요.'}</p>
      </div>
    </div>
    {alert&&<div className="px-notice" role="status">{alert}</div>}
    {url&&<div className="px-notice"><input readOnly value={url} autoFocus onFocus={e=>e.target.select()} aria-label="위치 링크"/><button onClick={()=>offer('')} title="링크 닫기"><X/></button></div>}
    {showOptions&&<section className="px-options" aria-label="채널과 표시 설정">
      <div className="px-tool"><strong>표시 설정 · {sample.label}</strong><span className="px-fill"/>
        <button onClick={()=>options(false)} title="설정 닫기"><X/></button></div>
      <p>채널별 기준 범위는 8비트 원신호 기준입니다. 한 표지만 보려면 해당 이름을 선택하세요.</p>
      {fluor.map((c,i)=><div key={c.name}>
        <button aria-pressed={channels===1<<i} onClick={()=>patch({channels:1<<i})}>{c.name}만</button>
        <span>형광 {c.dye} · 범위 {grid.windows[i].join('–')} · 현재 {readings?.[i]??'…'}</span>
        <p>{c.note}</p>
      </div>)}
      <label className="px-slider">표시 밝기<input aria-label="표시 밝기" type="range" min="40" max="240" step="5" value={Math.round(100*gain)} onChange={e=>patch({gain:e.target.valueAsNumber/100})}/><output>{Math.round(gain*100)}%</output></label>
      <div className="px-tool">
        <button aria-pressed={state.smooth} onClick={()=>patch({smooth:!state.smooth})}>XY 잡음 완화</button>
        <button disabled={![1,2,4].includes(channels)} title="한 채널을 선택한 경우 사용" aria-pressed={isMono(state)} onClick={()=>patch({mono:!state.mono})}>흑백</button>
        <button onClick={()=>patch(defaultDisplay)}>모두 켜기</button>
      </div>
      <p>추천 위치에 멈추면 해당 XY 단면을 원래 간격(0.787 μm)으로 불러옵니다. 네 시야에 걸쳐 총 11층입니다. 다른 층과 입체는 가로·세로 2 × 2픽셀의 평균입니다. 깊이 간격은 원본과 같습니다. 십자선 수치는 현재 한 층의 2 × 2 평균값으로, 표시 밝기와 잡음 완화를 적용하기 전 값입니다.</p>
      <p>{modeInfo[mode]} XY는 광학 단면이며 XZ와 YZ는 재구성 영상입니다. 거리는 촬영 좌표 기준이며 조직 처리에 따른 변형은 보정하지 않았습니다.</p>
    </section>}
  </div>
}
