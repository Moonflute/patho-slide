import {HomeBrand} from '../HomeBrand'
import type {CSSProperties} from 'react'
import {ArrowRight,Check,ChevronLeft,CircleHelp,Copy,House,Maximize2,Minimize2,Moon,RotateCcw,Sun,X} from 'lucide-react'
import topics from '../../PLAN.md?topics'
import {isOrgan,regionChange} from '../atlasCatalog'
import type {Cut} from '../anatomy'
import {organs} from '../start/shelfData'
import {colon,pathFor,valid,type Topic,type State} from './session'

const list=topics.filter(t=>valid(t.id))
export const names=new Map(list.map(t=>[t.id,t.name]))
function displayName(id:string,name:string){
  const organ=organs.find(o=>o.model===id)?.name
  return organ&&!name.startsWith(organ)?organ+' · '+name:name
}
const groups=Array.from(new Set(list.map(t=>t.group)),group=>
  <optgroup key={group} label={group}>
    {list.filter(t=>t.group===group).map(t=><option key={t.id} value={t.id}>{displayName(t.id,t.name)} · {t.id}</option>)}
  </optgroup>)
type HeaderProps={
  s:State;dark:boolean;toggle:()=>void;go:(path:string)=>void;
  reset:()=>void;help:()=>void;guide:boolean;copy:()=>void;
  choose:(t:Topic)=>void;change:(n:number)=>void
}
export function Links({s,go}:Pick<HeaderProps,'s'|'go'>){
  const t=s.topic
  const reference=organs.find(o=>o.model===t)
  return <div className="ct-jump">
    {reference&&<button title={reference.normalTitle+' 실제 전장 슬라이드 열기'} onClick={()=>go('slide/'+reference.normal)}>실제 표본<ArrowRight/></button>}
    <button title="구조 표시와 측정 등 상세 실습 열기" onClick={()=>go('lab/'+pathFor(s).slice(4))}>상세 실습<ArrowRight/></button>
  </div>
}
export function Header({s,dark,toggle,go,reset,help,guide,copy,choose,change}:HeaderProps){
  const t=s.topic,variant=s.variant
  const options=isOrgan(t)?['기본',regionChange(t)]:colon
  return <>
    <header className="ct-header">
      <HomeBrand><button className="ct-brand" aria-label="홈으로" onClick={()=>go('start')}>
        <img src="./mark.svg" alt="" width="22" height="22"/><span>Patho Slide</span><House/><span>홈</span>
      </button></HomeBrand>
      <h1>3D 조직 절단</h1>
      <div className="ct-actions">
        <button className="ct-help" aria-pressed={guide} onClick={help}><CircleHelp/>조작 안내</button>
        <button onClick={reset} aria-label="이 조직 처음부터" title="이 조직 처음부터"><RotateCcw/><span>초기화</span></button>
        <button onClick={copy} aria-label="현재 시야 링크 복사" title="현재 시야 링크 복사"><Copy/><span>시야 복사</span></button>
        <button onClick={toggle} aria-label={dark?'라이트 모드':'다크 모드'} title={dark?'라이트 모드':'다크 모드'}>{dark?<Sun/>:<Moon/>}</button>
      </div>
    </header>
    <div className="ct-choose">
      <label><span>조직</span><select aria-label="조직 선택" value={t} onChange={e=>choose(e.target.value as Topic)}>{groups}</select></label>
      <div className="ct-segment ct-options" role="group" aria-label="조직 변화">
        {options.map((name,i)=><button key={i} aria-pressed={i===variant} onClick={()=>change(i)}
          title={name==='SSL'?'무경성 톱니모양병변':name}>{name}</button>)}
      </div>
      <label className="ct-condition"><select aria-label="조직 변화" value={variant} onChange={e=>change(+e.target.value)}>
        {options.map((name,i)=><option value={i} key={i}>{name==='SSL'?'SSL · 무경성 톱니모양병변':name}</option>)}
      </select></label>
      <Links s={s} go={go}/>
    </div>
  </>
}

type RangeProps={label:string;value:number;max:number;set:(v:number)=>void;unit?:string}
export function Range({label,value,max,set,unit='°'}:RangeProps){
  return <label className="ct-range"><span>{label}</span>
    <input type="range" aria-label={label} value={value} min="0" max={max} step="1"
      style={{'--fill':'linear-gradient(to right, var(--edge) '+value/max*100+'%, var(--heavy) 0)'} as CSSProperties}
      onChange={e=>set(+e.target.value)}/>
    <output>{value}{unit}</output>
  </label>
}
type PlaneProps={cut:Cut;adjust:(v:Cut,align?:boolean)=>void;align:()=>void}
export function Plane({cut,adjust,align}:PlaneProps){
  return <div className="ct-plane" role="group" aria-label="절단면 조절">
    <div className="ct-presets">
      <b>절단면</b>
      <div className="ct-segment">
        {['횡단','사선','종단'].map((name,i)=>
          <button key={name} aria-pressed={cut.angle===i*45} onClick={()=>adjust({...cut,angle:i*45},true)}>
            <svg viewBox="0 0 22 22" fill="none" aria-hidden="true">
              <path d="M4 5 11 2 18 5V17L11 20 4 17Z M4 5 11 8 18 5M11 8V20" stroke="currentColor" strokeWidth="1.1"/>
              <path d={['M1 11 11 7 21 11 11 15Z','M2 16 8 2 20 7 14 21Z','M7 4 15 1 15 18 7 21Z'][i]} fill="#79b6f2" stroke="#236eb6" fillOpacity=".85"/>
            </svg>{name}
          </button>)}
      </div>
      <button className="ct-from-camera" onClick={align} title="현재 3D 시점과 평행하게 자르기">보는 방향으로 자르기</button>
    </div>
    <Range label="기울기" value={cut.angle} max={90} set={angle=>adjust({...cut,angle})}/>
    <Range label="방향" value={cut.azimuth??0} max={359} set={azimuth=>adjust({...cut,azimuth})}/>
    <Range label="절단 위치" unit="%" value={cut.position} max={100} set={position=>adjust({...cut,position})}/>
  </div>
}

const instructions=[
  ['3D 회전','모형을 끌어 돌려 보세요. 절단면은 그대로 유지됩니다.'],
  ['절단면 바꾸기','횡단·사선·종단을 누르거나 절단 위치를 움직이세요.'],
  ['시야 이동','모형의 잘린 면을 누르세요. 슬라이드가 그곳으로 이동합니다.'],
  ['슬라이드 확대','슬라이드에서 두 손가락을 벌리거나 휠을 돌리세요. + 버튼도 됩니다.'],
  ['조작 완료','조직 변화나 염색을 선택해 같은 위치에서 모양을 비교해 보세요.']
]
export function Coach({index,move}:{index:number;move:(step:number)=>void}){
  const [name,text]=instructions[index]
  const complete=index===4
  return <div className="ct-coach">
    <button title="이전 조작" aria-label="이전 조작" disabled={index===0} onClick={()=>move(index-1)}><ChevronLeft/></button>
    <div role="status"><strong>{complete?<Check/>:(index+1)+' / 4'}　{name}</strong> <span>{text}</span></div>
    <button className="ct-next" onClick={()=>move(complete?-1:index+1)}>{complete?'마침':'다음'}{!complete&&<ArrowRight/>}</button>
    {!complete&&<button title="조작 안내 닫기" aria-label="조작 안내 닫기" onClick={()=>move(-1)}><X/></button>}
  </div>
}
export type Mode='both'|'model'|'scope'
export function Enlarge({name,single,toggle}:{name:string;single:boolean;toggle:()=>void}){
  const text=single?'나란히 보기':name+'만 보기'
  return <button aria-label={text} title={text} onClick={toggle}>{single?<Minimize2/>:<Maximize2/>}</button>
}
