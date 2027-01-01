import {useEffect,type MouseEvent} from 'react'
import {BookOpenText,Box,ChevronLeft,CircleHelp,Cpu,FolderOpen,House,Microscope,Moon,Search,Sun} from 'lucide-react'
import {destinationName,primary,sectionForPath} from './sitePaths'
import './site.css'

const symbols=[House,BookOpenText,Microscope,Box,Cpu]
type Props={path:string;section?:string;dark:boolean;toggle:()=>void;go:(path:string)=>void;back:()=>void;work:boolean}
export default function SiteNav({path,section,dark,toggle,go,back,work}:Props){
  const current=section??sectionForPath(path)
  const from=history.state?.psFrom,origin=history.state?.psSubject
  const results=history.state?.psSearch===true
  const label=results?'검색 결과':origin?.name?origin.name+' 자료':typeof from==='string'?destinationName(from):''
  function visit(e:MouseEvent<HTMLAnchorElement>,next:string){
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return
    e.preventDefault()
    go(next)
  }
  const search=()=>{
    const field=document.querySelector<HTMLInputElement>('.sh-search input')
    if(field){
      field.focus({preventScroll:true});field.select()
      field.closest('.sh-scroll')?.scrollTo(0,0)
    }else go('start/search')
  }
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(e.defaultPrevented||e.isComposing||document.querySelector('dialog[open]'))return
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
        e.preventDefault()
        search()
      }
    }
    document.addEventListener('keydown',key)
    return ()=>document.removeEventListener('keydown',key)
  })
  return <header className="sh-header site-nav">
    <a className="sh-logo" aria-label="Patho Slide 홈" href="#start" onClick={e=>visit(e,'start')}>
      <img src="./mark.svg" width="25" height="25" alt=""/><span>Patho Slide</span>
    </a>
    <nav aria-label="주 메뉴">
      {primary.map(([target,name],i)=>{
        const Icon=symbols[i]
        return <a key={target} className={target==='start/digital'?'sh-computing':undefined} href={'#'+target}
          onClick={e=>visit(e,target)} aria-current={target===current?'page':undefined}><Icon/>{name}</a>
      })}
    </nav>
    <div className="site-actions">
      {label&&(results||(work&&from!=='start'&&from!==path))&&<button className="site-return" onClick={back} title={label+'로 돌아가기'}><ChevronLeft/><span>{label}</span></button>}
      <button onClick={search} aria-label="통합 검색 열기" title="통합 검색 (Ctrl K)"><Search/></button>
      <a href="#start/saved" aria-current={current==='start/saved'?'page':undefined} onClick={e=>visit(e,'start/saved')} title="열어본 표본, 즐겨찾기와 저장한 시야" aria-label="내 자료"><FolderOpen/><span>내 자료</span></a>
      <a href="#start/help" aria-label="사용 안내" onClick={e=>visit(e,'start/help')} title="사용 안내"><CircleHelp/></a>
      <button aria-label={dark?'라이트 모드':'다크 모드'} onClick={toggle} title={dark?'밝게':'어둡게'}>{dark?<Sun/>:<Moon/>}</button>
    </div>
  </header>
}
