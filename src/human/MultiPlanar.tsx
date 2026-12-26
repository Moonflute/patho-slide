import {useState} from 'react'
import {Box,ChevronLeft,ChevronRight,Crosshair,Layers,Microscope,Minus,Plus,RotateCcw,Scan,Settings2} from 'lucide-react'
import {clamp} from '../anatomy'
import type {ScanKey} from '../wsi'
import {gross} from './atlas'
import {grids,type Vec,type Study} from './grid'
import {allSegments,bronchialTree,brainWindows,chestWindows,indices,limit,missing,offset,physical,windowAt,type Windowing} from './tomogram'
import {useStudy} from './useStudy'
import {planeNames,SlicePanel} from './Slices'
import {RayPanel} from './RayPanel'
import './mpr.css'

const segments=gross('lung-ct').parts
const colors=segments.map(p=>parseInt(p.color,16))
const bit=(n:number)=>1<<(n-1)
type Stop={label:string;pos:Vec;tip:string}
const chestStops:Stop[]=[
  {label:'기관 분기부',pos:[146,128,52],tip:'위아래 절편을 오가며 공기가 든 기관이 양쪽 주기관지로 갈라지는 곳을 찾으세요.'},
  {label:'왼쪽 위엽의 음영',pos:[232,131,56],tip:'주변 공기와 구별되는 고음영의 경계와 내부 저음영을 보세요. H&E 채취 지점과의 대응은 알려져 있지 않습니다.'},
  {label:'오른쪽 중간엽',pos:[74,114,40],tip:'분할선을 켜고 가로면에서 위아래로 이동하세요. 오른쪽 세 엽이 보이는 범위가 어떻게 달라지나요?'},
  {label:'자동 분할이 겹치는 곳',pos:[171,124,34],tip:'두 자동 분할에서 심장과 폐정맥으로 각각 표시한 위치입니다. 위의 구조명을 번갈아 누르고 종격동 창에서 원영상과 비교하세요. 영역이 겹친다고 질병을 뜻하지는 않습니다.'}
]
// LPS coordinates in the SRB template. Locations are viewing aids,
// independent of the separate HRA reference mesh.
const brainStops:Stop[]=[
  {label:'뇌량 몸통',pos:[0,12,24],tip:'정중시상면에서 뇌량의 앞쪽 무릎부터 뒤쪽 팽대까지 따라가며 아래의 뇌실과 구분하세요.'},
  {label:'소뇌',pos:[0,63,-35],tip:'시상면의 밝은 백질이 가는 가지를 내며 퍼집니다. 옆으로 이동해 소뇌의 잎새와 비교하세요.'},
  {label:'가쪽뇌실 부근',pos:[-15,20,18],tip:'가로면에서 양측 뇌실의 윤곽을 확인하고 관상면에서 뇌량의 위치와 연결해 보세요.'}
]
type Props={chest:boolean;link:(id:string)=>void;openSlide:(key:ScanKey,view?:string)=>void}
export default function MultiPlanar({chest,link,openSlide}:Props){
  const [detail,change]=useState(false)
  const study:Study=chest?'chest':detail?'detail':'brain'
  const {ready,progress,error,retry}=useStudy(study,true)
  const grid=grids[study]
  const stops=chest?chestStops:brainStops
  const preset=(i:number)=>chest?physical(grid,stops[i].pos):stops[i].pos
  const [at,locate]=useState<Vec>(()=>preset(0))
  const [zoom,scale]=useState(1),[cross,guide]=useState(true),[tint,overlay]=useState(false)
  const [enabled,filter]=useState(allSegments)
  const [mode,render]=useState(0),[cut,clip]=useState(-1),[reverse,flip]=useState(false)
  const [expanded,expand]=useState(-1),[active,choose]=useState(2),[step,stop]=useState(0)
  const [win,windowing]=useState<Windowing>(()=>windowAt(study,0)),[drawer,settings]=useState(false),[key,reset]=useState(0)
  const cursor=indices(grid,at)
  const point=physical(grid,cursor)
  const data=ready?.data
  const idx=offset(grid.dims,cursor),value=data?.pixels[idx]??missing
  const bits=data?.labels?.[idx]??0
  const parts=segments.filter(p=>!!(bits&bit(p.index)))
  const selection=chest&&mode===0&&tint?enabled:allSegments
  const name=selection===allSegments?'':selection===31?'폐엽':selection===bronchialTree?'기도·폐혈관':segments.find(p=>bit(p.index)===selection)?.ko
  const bounds=chest?[-1000,520,2700]:[0,255,360]
  const setWindow=({width,level}:Windowing)=>windowing({level:clamp(level,bounds[0],bounds[1]),width:clamp(width,4,bounds[2])})
  const move=(p:Vec)=>locate(physical(grid,p))
  const focus=(i:number)=>{
    choose(i)
    if(expanded!==-1)expand(i)
  }
  function setAxis(i:number){
    const p:Vec=[...cursor]
    p[active]=limit(i,grid.dims[active])
    move(p)
  }
  function home(){
    reset(k=>k+1);guide(true);overlay(false);filter(allSegments);scale(1);expand(-1);choose(2);render(0)
    locate(preset(0));stop(0);windowing(windowAt(study,0));clip(-1)
  }
  function inspect(i:number){
    locate(preset(i));stop(i);settings(false);guide(true)
    if(chest&&i===3){render(0);windowing(windowAt(study,1));filter(allSegments);overlay(true)}
  }
  const view=(i:number)=>{expand(expanded===i?-1:i);if(i!==3)choose(i)}
  const model=chest?'lung-ct':'brain'
  const position=expanded===-1?'all':String(expanded)
  return <div className={'mp-desk'+(drawer?' show':'')}>
    <div className="mp-toolbar">
      <button title="초기 위치" onClick={home}><RotateCcw/></button>
      <button title="단면 축소" onClick={()=>scale(Math.max(.65,zoom/1.22))}><Minus/></button>
      <button title="단면 맞춤" onClick={()=>{scale(1);reset(v=>v+1)}}>{Math.round(zoom*100)}%</button>
      <button title="단면 확대" onClick={()=>scale(Math.min(9,zoom*1.22))}><Plus/></button>
      <i/>
      <button aria-pressed={cross} title="십자선 표시" onClick={()=>guide(!cross)}><Crosshair/><span>십자선</span></button>
      {chest&&<button aria-pressed={tint} title="자동 분할선 표시" onClick={()=>overlay(!tint)}><Layers/><span>분할선</span></button>}
      <i/>
      <select aria-label="확대할 단면" value={expanded} onChange={e=>view(+e.target.value)}>
        <option value={-1}>네 화면</option>
        {[...planeNames.map(t=>t+'면'),'3D'].map((t,i)=><option key={t} value={i}>{t}</option>)}
      </select>
      <button className="mp-toggle" aria-pressed={drawer} onClick={()=>settings(!drawer)} title="영상 설정"><Settings2/></button>
      <div>휠로 이동　·　Shift + 드래그로 화면 이동　·　우클릭 드래그로 창 조절</div>
    </div>
    <div className="mp-panels" key={key} data-expanded={position} data-study={ready?study:'loading'}>
      {ready?<>{[2,1,0].map(axis=>
        <SlicePanel key={axis} data={ready.data} axis={axis} cursor={cursor} win={win} colors={tint?colors:undefined} enabled={enabled}
          zoom={zoom} active={active===axis} cross={cross} onWindow={setWindow} large={axis===expanded}
          onZoom={k=>scale(clamp(k,.65,9))} onMove={move} onSelect={()=>choose(axis)} onExpand={()=>view(axis)}/>)}
        <RayPanel chest={chest} worker={ready.worker} at={cut===-1?0:point[cut]} cut={cut} reverse={reverse} mode={mode}
          point={point} cross={cross} data={ready.data} name={name} pick={site=>{guide(true);locate(site)}}
          palette={chest?colors:undefined} enabled={selection} win={cut>=0||mode===2&&chest?win:undefined}
          large={expanded===3} onExpand={()=>view(3)}/></>:
        <div className="mp-loading" role="status">{error?<button onClick={retry}>다시 불러오기</button>:<>
          <Scan/>단면 여는 중 {Math.round(progress*100)}%<progress max={1} value={progress}/></>}
          {detail&&<button onClick={()=>change(false)}>기본 해상도 사용</button>}</div>}
    </div>
    <div className="mp-control">
      <select value={active} onChange={e=>focus(+e.target.value)} aria-label="이동할 단면">
        {planeNames.map((a,k)=><option key={a} value={k}>{a}면</option>)}</select>
      <button title="이전 단면" disabled={cursor[active]<=0} onClick={()=>setAxis(cursor[active]-1)}><ChevronLeft/></button>
      <input aria-label="단면 위치" type="range" min="0" max={grid.dims[active]-1} step="1" value={cursor[active]} onChange={e=>setAxis(+e.target.value)}/>
      <button title="다음 단면" disabled={cursor[active]+1===grid.dims[active]} onClick={()=>setAxis(cursor[active]+1)}><ChevronRight/></button>
      <span>{cursor[active]+1} / {grid.dims[active]}</span>
    </div>
    {drawer&&<button className="mp-shade" aria-label="설정 닫기" onClick={()=>settings(false)}/>}
    <aside className="mp-info">
      <div className="ha-head"><b>{chest?'흉부 CT · CPTAC-LUAD':'기증 뇌 · SRB 2026a'}</b><button title="설정 닫기" className="mp-toggle" onClick={()=>settings(false)}>닫기</button></div>
      <div className="mp-group">
        <div className="mp-row">{grid.dims.join(' × ')}<span>{chest?'0.977 × 0.977 × 3.27':grid.step[0]} mm</span></div>
        {chest?<p>77장의 내부 구조만 표시합니다. 외부는 가려져 있으며 자동 분할은 경계 오류가 있을 수 있습니다.</p>:<>
          <div className="mp-opts">
            <button aria-pressed={!detail} onClick={()=>change(false)}>기본 1 mm</button>
            <button aria-pressed={detail} onClick={()=>change(true)}>0.4 mm · 14.4 MB</button>
          </div><p>기증 뇌 10례의 HiP-CT 평균 영상입니다. 밝기는 상대값이며 3D 표시는 {detail?'0.8':'1'} mm 간격입니다.</p>
        </>}
        <div className="mp-row"><b>{chest?'영상 값':'상대 밝기'}</b>
          <output>{value===missing?'표시 범위 밖':value+(chest?' HU':' / 255')}</output></div>
        {chest?<div className="mp-segments">
          <div className="mp-row"><b>자동 분할{parts.length>1?' · 겹침':''}</b>
            <span>{parts.length?parts.map(({index:i,ko,color})=><button key={i} aria-pressed={tint&&enabled===bit(i)}
              title={ko+' 단면과 3D만 표시'} onClick={()=>{render(0);filter(tint&&enabled===bit(i)?allSegments:bit(i));overlay(true)}}>
              <i style={{background:'#'+color}}/>{ko}</button>):'—'}</span></div>
          <select aria-label="단면 분할선 범위" value={tint?enabled:0} onChange={e=>{
            const mask=+e.target.value
            if(mask){filter(mask);render(0)}
            overlay(!!mask)
          }}>
            <option value={0}>분할선 끄기</option>
            <option value={allSegments}>전체 · 기도와 폐혈관 우선</option>
            <option value={31}>폐엽만</option>
            <option value={bronchialTree}>기도와 폐혈관만</option>
            <optgroup label="구조별 분할선">{segments.map(p=><option key={p.index} value={bit(p.index)}>{p.ko}</option>)}</optgroup>
          </select>
        </div>:
          <div className="mp-row"><b>MNI</b><span>{[-point[0],-point[1],point[2]].map(n=>n.toFixed(1)).join('　')} mm</span></div>}
      </div>
      <div className="ha-head"><b>영상 창</b></div>
      <div className="mp-group">
        <div className="mp-opts">{(chest?chestWindows:brainWindows).map(([key,l,w],i)=>
          <button key={key} aria-pressed={l===win.level&&w===win.width} onClick={()=>windowing(windowAt(study,i))}>{key}</button>)}</div>
        <label>중심값<input type="range" min={bounds[0]} max={bounds[1]} value={win.level} aria-label="창 중심값"
          onChange={e=>setWindow({...win,level:+e.target.value})}/><output>{win.level}</output></label>
        <label>너비<input type="range" min={4} max={bounds[2]} value={win.width} aria-label="창 너비"
          onChange={e=>setWindow({...win,width:+e.target.value})}/><output>{win.width}</output></label>
      </div>
      <div className="ha-head"><b>3D 투영</b><span>같은 영상 좌표</span></div>
      <div className="mp-group">
        <div className="mp-opts">{(chest?['흉부 윤곽','기도·혈관','MIP']:['겉면','고강도','누적 투영']).map((t,i)=>
          <button key={t} aria-pressed={mode===i} onClick={()=>{
            // The maximum-intensity view saturates at the lung window.
            // Use the broad preset on entry when coming from that default.
            if(chest&&i===2&&mode!==2&&win.level===-550&&win.width===1500)windowing(windowAt(study,2))
            render(i)
          }}>{t}</button>)}</div>
        <div className="mp-opts">
          <select value={cut} aria-label="입체 영상 절단" onChange={e=>{const i=+e.target.value;clip(i);flip(i!==2)}}>
            <option value={-1}>전체 표시</option>
            {planeNames.map((n,i)=><option value={i} key={n}>{n}면에서 절단</option>)}
          </select>
          <button disabled={cut<0} onClick={()=>flip(!reverse)}>반대쪽</button>
        </div>
        <p>{mode===2?chest?'광선 경로의 최대 밝기를 투영합니다.':'광선 경로의 상대 밝기를 더해 보여줍니다.':
          chest?mode===0?'분할선의 선택 범위와 같은 구조를 입체로 보여줍니다.':'기관지와 폐혈관의 자동 분할입니다.':'밝기 기준을 달리해 나타낸 입체 표면입니다.'} 절단 위치는 십자선을 따릅니다. 원 표시는 십자선의 투영 위치입니다.</p>
      </div>
      <div className="ha-head"><b>관찰 지점</b></div>
      <div className="mp-group mp-locations">
        {stops.map(({label},i)=><button aria-pressed={at.every((c,k)=>c===preset(i)[k])} key={label} onClick={()=>inspect(i)}><Crosshair/>{label}</button>)}
        <p>{stops[step].tip}</p>
      </div>
      <div className="ha-head"><b>관련 자료</b></div>
      <div className="ha-actions">
        <button onClick={()=>link(model)}><Box/>{chest?'흉부 CT 분할 모형':'뇌 해부 모형 · 별도 자료'}<ChevronRight/></button>
        {chest?<button onClick={()=>openSlide('alveoli','alveoli~luad')}><Microscope/>동일 증례 H&E 두 장<ChevronRight/></button>:
          <button onClick={()=>openSlide('cortex','cortex~cerebellum')}><Microscope/>대뇌와 소뇌 H&E · 별도 자료<ChevronRight/></button>}
      </div>
    </aside>
  </div>
}
