import {useLayoutEffect,useRef} from 'react'
import {ChevronRight,Search,X} from 'lucide-react'
import {related} from './related.ts'
import topics from '../PLAN.md?topics'

type Props={topic:string;anchor:HTMLElement;close:()=>void;go:(code:string)=>void}
export default function Related({topic,anchor,close,go}:Props){
  const menu=useRef<HTMLDialogElement>(null)
  const entries=related(topic,topics)
  const title=topics.find(t=>t.id===topic)?.name
  useLayoutEffect(()=>{
    const el=menu.current!
    el.showModal()
    function move(){
      const {bottom,left}=anchor.getBoundingClientRect()
      el.style.left=Math.max(5,Math.min(left,innerWidth-el.offsetWidth-6))+'px'
      el.style.top=bottom+'px'
      el.style.maxHeight=Math.max(140,innerHeight-bottom-10)+'px'
    }
    move()
    window.addEventListener('resize',move)
    return ()=>{el.close();window.removeEventListener('resize',move)}
  },[anchor])
  const open=(path:string)=>{close();go(path)}
  return <dialog ref={menu} aria-label="관련 학습 자료" className="related-list"
    onCancel={close} onClick={e=>{if(e.target===menu.current)close()}}>
    <header><strong>{title}</strong>관련 자료<button aria-label="관련 자료 닫기" onClick={close}><X/></button></header>
    <div>{entries.map(r=><button key={r.path} onClick={()=>open(r.path)} data-target={r.path}>
      <img alt="" width={65} height={48} src={r.image} loading="lazy" decoding="async"/>
      <span>{r.name}<small>{r.detail}</small></span><ChevronRight/>
    </button>)}</div>
    <footer><button onClick={()=>open('atlas/models/'+topic)}><Search/>전체 모델 찾아보기</button>
      <small>서로 다른 자료의 연관 예시입니다.</small></footer>
  </dialog>
}
