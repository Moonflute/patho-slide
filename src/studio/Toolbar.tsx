import {HomeBrand} from '../HomeBrand'
import {useEffect,useRef,useState,type ReactNode} from 'react'
import {ArrowUpRight,BookOpen,BookOpenText,Bookmark,Box,Camera,Check,ChevronDown,CircleHelp,Columns2,Contrast,Crosshair,Dna,Download,Eye,EyeOff,FileDown,FileUp,FlaskConical,FolderOpen,Fullscreen,Hand,House,Link2,Link2Off,Map,MapPin,Maximize,Microscope,Minus,Monitor,MousePointer2,Moon,PanelLeft,PanelRight,PenLine,Plus,Redo2,RotateCcw,RotateCw,Rotate3D,Ruler,Scan,Share2,Square,Sun,SwitchCamera,Tally5,Trash2,Triangle,Undo2,ZoomIn,type LucideIcon} from 'lucide-react'
import {inkTypes,colors,toolName,type Tool} from './marks'
import {powers,powerText,type SlidePose} from './optics'
type Entry=[string,()=>void,LucideIcon?,string?,boolean?,boolean?]
export type Menu=[string,(Entry|null)[]]
export function Menubar({items,dark,toggle,openBook,library,screen,full,files,lab,blood,help}:{items:Menu[];dark:boolean;toggle:()=>void;openBook:(s:string)=>void;library:()=>void;screen:()=>void;full:boolean;files:()=>void;lab:()=>void;blood:()=>void;help:()=>void}){
  const [menu,show]=useState(-1)
  const root=useRef<HTMLDivElement>(null)
  const sub=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    function away(e:Event){if(!root.current?.contains(e.target as Node))show(-1)}
    function escape(e:KeyboardEvent){if(e.key==='Escape')show(-1)}
    document.addEventListener('pointerdown',away);document.addEventListener('focusin',away);document.addEventListener('keydown',escape)
    return ()=>{document.removeEventListener('pointerdown',away);document.removeEventListener('focusin',away);document.removeEventListener('keydown',escape)}
  },[])
  return <div className="ps-menubar">
    <HomeBrand><a className="ps-logo" href="#start" aria-label="홈으로" title="홈으로"><img width="22" height="22" src="./mark.svg" alt=""/>Patho Slide<span className="ps-home-key"><House/>홈</span></a></HomeBrand>
    <div className="ps-menus" ref={root} role="menubar" aria-label="메뉴" onKeyDown={e=>{
      if(menu<0)return
      const buttons=Array.from(sub.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')??[])
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault();e.stopPropagation()
        const i=buttons.indexOf(document.activeElement as HTMLButtonElement)
        buttons[(i<0?(e.key==='ArrowDown'?0:buttons.length-1):(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length)]?.focus()
      }
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
        e.preventDefault();e.stopPropagation()
        show((menu+(e.key==='ArrowRight'?1:-1)+items.length)%items.length)
      }
    }}>
      {items.map(([name,entries],i)=><div key={name} className="ps-menu">
        <button role="menuitem" aria-expanded={menu===i} aria-haspopup="menu" onClick={()=>show(menu===i?-1:i)} onPointerEnter={e=>{if(menu>=0&&e.pointerType==='mouse')show(i)}}>{name}</button>
        {menu===i&&<div className="ps-options" ref={sub} role="menu">
          {entries.map((entry,j)=>{
            if(!entry)return <hr key={j}/>
            const [text,act,Icon,shortcut,checked,disabled]=entry
            return <button key={text} role={checked===undefined?'menuitem':'menuitemcheckbox'} aria-checked={checked} disabled={disabled}
              onClick={()=>{show(-1);act()}}><span>{checked?<Check/>:Icon?<Icon/>:null}</span>{text}<kbd>{shortcut}</kbd></button>
          })}
        </div>}
      </div>)}
    </div>
    <div className="ps-nav">
      <button title="전장 표본 보관함 (O)" aria-label="전장 표본" onClick={files}><FolderOpen/><span>전장 표본</span></button>
      <button title="3D 절단 실습" aria-label="3D 절단 실습" onClick={lab}><Box/><span>절단 실습</span></button>
      <button title="병리 사전 (D)" aria-label="병리 사전" onClick={()=>openBook('read')}><BookOpenText/><span>병리 사전</span></button>
      <button title="혈액도말 · 사진 320장과 입체 단면" aria-label="혈액도말" className="ps-nav-blood" onClick={blood}><Microscope/><span>혈액도말</span></button>
      <button title="학습 목록" aria-label="학습 목록" onClick={library}><BookOpen/><span>학습 목록</span></button>
      <i/>
      <button title={dark?'밝은 테마':'어두운 테마'} aria-label={dark?'라이트 모드':'다크 모드'} onClick={toggle}>{dark?<Sun/>:<Moon/>}</button>
      <button title="전체 화면 (F)" aria-label="전체 화면" aria-pressed={full} onClick={screen}><Fullscreen/></button>
      <button title="사용 가이드" aria-label="사용 가이드" onClick={help}><CircleHelp/></button>
    </div>
  </div>
}
export function Action({name,hotkey,Icon,click,pressed,disabled,children}:{name:string;hotkey?:string;Icon?:LucideIcon;click:()=>void;pressed?:boolean;disabled?:boolean;children?:ReactNode}){
  return <button title={name+(hotkey?' ('+hotkey+')':'')} aria-label={name} aria-pressed={pressed}
    disabled={disabled} onClick={click}>{Icon&&<Icon/>}{children}</button>
}

export const toolItems:[Tool,LucideIcon,string][]=[
  ['pan',Hand,'V'],['select',MousePointer2,'A'],['zoom',ZoomIn,'Z'],['rotate',Rotate3D,''],
  ['ruler',Ruler,'R'],['box',Square,'T'],['polygon',Triangle,'P'],['pen',PenLine,'E'],['point',MapPin,'N'],['count',Tally5,'C']
]
export const menuIcons={ArrowUpRight,BookOpen,BookOpenText,Bookmark,Box,Camera,CircleHelp,Columns2,Contrast,Crosshair,Dna,Download,Eye,FileDown,FileUp,FlaskConical,FolderOpen,Fullscreen,Hand,House,Link2,Map,Maximize,Microscope,Monitor,PanelLeft,PanelRight,Redo2,RotateCcw,Ruler,Scan,Share2,SwitchCamera,Trash2,Undo2,ZoomIn}
function Palette({ink,change}:{ink:string;change:(s:string)=>void}){
  const [open,set]=useState(false)
  const node=useRef<HTMLDivElement>(null)
  const [left,pos]=useState(0)
  useEffect(()=>{
    if(!open)return
    const away=(e:Event)=>{if(!(e.target instanceof Node)||!node.current?.contains(e.target))set(false)}
    const key=(e:KeyboardEvent)=>{if(e.key==='Escape')set(false)}
    document.addEventListener('pointerdown',away);window.addEventListener('resize',away);document.addEventListener('keydown',key)
    return ()=>{document.removeEventListener('pointerdown',away);window.removeEventListener('resize',away);document.removeEventListener('keydown',key)}
  },[open])
  return <div className="ps-palette" ref={node}>
    <button title="주석 색상" aria-label="주석 색상" aria-expanded={open} onClick={e=>{pos(Math.min(e.currentTarget.getBoundingClientRect().left,innerWidth-187));set(!open)}}>
      <i style={{background:ink}}/><ChevronDown/></button>
    {open&&<div style={{left}}>{colors.map((s,i)=><button key={s} title={['노랑','파랑','빨강','초록','보라','검정'][i]} aria-pressed={s===ink} onClick={()=>{change(s);set(false)}}><i style={{background:s}}/></button>)}</div>}
  </div>
}
type Props={
  pan:boolean;toggle:()=>void;view:SlidePose;tool:Tool;set:(v:Tool)=>void
  ink:string;color:(v:string)=>void;marks:boolean;labels:()=>void;undo?:()=>void;redo?:()=>void
  compare:()=>void;dual:boolean;lock:boolean;link:()=>void;swap:()=>void
  fit:()=>void;zoom:(k:number)=>void;rotate:(degrees:number)=>void
  inspector:boolean;guide:()=>void;adjust:boolean;display:()=>void;capture:()=>void;save:()=>void;files:()=>void
}
export default function Toolbar({pan,toggle,view,tool,set,ink,color,marks,labels,undo,redo,compare,dual,lock,link,swap,fit,zoom,rotate,inspector,guide,adjust,display,capture,save,files}:Props){
  const scroller=useRef<HTMLDivElement>(null)
  const [ends,recalc]=useState([false,false])
  useEffect(()=>{
    const el=scroller.current!
    const sync=()=>recalc([el.scrollLeft>2,el.scrollLeft+el.clientWidth+2<el.scrollWidth])
    const resize=new ResizeObserver(sync);resize.observe(el)
    el.addEventListener('scroll',sync)
    return ()=>{resize.disconnect();el.removeEventListener('scroll',sync)}
  },[dual])
  const toolButton=([t,Icon,hotkey]:typeof toolItems[number])=>
    <Action key={t} click={()=>set(t)} name={toolName[t]} pressed={t===tool} Icon={Icon} hotkey={hotkey}/>
  return <div className="ps-tools" role="toolbar" aria-label="슬라이드 도구">
    <div className="ps-left-edge"><Action name="탐색 패널" Icon={PanelLeft} pressed={pan} click={toggle}/>
      <Action name="슬라이드 열기" Icon={FolderOpen} click={files}/></div>
    {ends[0]&&<button className="ps-overflow start" title="앞 도구" onClick={()=>scroller.current?.scrollBy({left:-250,behavior:'smooth'})}><ChevronDown/></button>}
    <div ref={scroller} className="ps-toolbar" onWheel={e=>{if(!e.deltaX&&scroller.current)scroller.current.scrollLeft+=e.deltaY}}>
      <div>{toolItems.slice(0,4).map(toolButton)}</div>
      <div className="ps-optics">
        <Action name="슬라이드 맞춤" Icon={Scan} click={fit} hotkey="0"/>
        <Action name="축소" Icon={Minus} click={()=>zoom(view.k*Math.SQRT2)} hotkey="−"/>
        <output>{powerText(view)}</output>
        <Action name="배율 높이기" Icon={Plus} click={()=>zoom(view.k/Math.SQRT2)} hotkey="+"/>
        <div className="ps-powers">{powers.map((p,i)=><button key={p} aria-pressed={Math.abs(view.k-10/p)<.0001} title={p+'× · '+10/p+' µm/화면 px ('+(i+1)+')'} onClick={()=>zoom(10/p)}>{p}×</button>)}</div>
      </div>
      <div><Action name="왼쪽으로 90°" Icon={RotateCcw} click={()=>rotate(view.angle-90)}/>
        <button className="ps-degrees" title="회전 초기화" onClick={()=>rotate(0)}>{Math.round(view.angle)}°</button>
        <Action name="오른쪽으로 90°" Icon={RotateCw} click={()=>rotate(view.angle+90)}/></div>
      <div>{toolItems.filter(([t])=>(inkTypes as readonly string[]).includes(t)).map(toolButton)}
        <Palette ink={ink} change={color}/>
        <Action name="주석 표시" click={labels} pressed={marks} Icon={marks?Eye:EyeOff} hotkey="H"/></div>
      <div><Action name="실행 취소" click={()=>undo?.()} disabled={!undo} Icon={Undo2} hotkey="Ctrl+Z"/>
        <Action name="다시 실행" click={()=>redo?.()} disabled={!redo} Icon={Redo2} hotkey="Ctrl+Y"/></div>
      <div><Action name="표본 비교" Icon={Columns2} pressed={dual} click={compare} hotkey="B">비교</Action>
        {dual&&<><Action name="비교 이동 연동" Icon={lock?Link2:Link2Off} pressed={lock} click={link} hotkey="L"/>
          <Action name="좌우 교환" Icon={SwitchCamera} click={swap}/></>}</div>
      <div><Action name="영상 설정" Icon={Contrast} click={display} pressed={adjust}/>
        <Action name="관찰점 저장" Icon={Bookmark} click={save} hotkey="G"/>
        <Action name="시야 이미지 저장" Icon={Camera} click={capture}/></div>
    </div>
    {ends[1]&&<button className="ps-overflow" title="다음 도구" onClick={()=>scroller.current?.scrollBy({left:250,behavior:'smooth'})}><ChevronDown/></button>}
    <div className="ps-right-edge"><Action name="판독 가이드" Icon={PanelRight} pressed={inspector} click={guide}><span>판독 가이드</span></Action></div>
  </div>
}
