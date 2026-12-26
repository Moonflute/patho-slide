import {useLayoutEffect,useRef,useState} from 'react'
import {ChevronsLeftRight} from 'lucide-react'
import {cell,imagePath} from './study'
import {traces} from './traces'
import type {Family} from './samples'
import {frontScale} from './plane'

// The same source centre and projection scale feed the straight-on render.
// Only translation and uniform zoom are applied to the source photograph.
export default function Wipe({kind,close}:{kind:Family;close:()=>void}){
  const root=useRef<HTMLDivElement>(null),[percent,divide]=useState(50)
  const [transform,update]=useState(''),[failed,fail]=useState(false)
  const [x,y,r]=traces[kind].center
  useLayoutEffect(()=>{
    const node=root.current!
    function fit(){
      const z=frontScale*Math.min(node.clientWidth,node.clientHeight)/r
      update('translate('+(-x*z)+'px,'+(-y*z)+'px) scale('+z+')')
    }
    const observer=new ResizeObserver(fit)
    observer.observe(node);fit()
    return ()=>observer.disconnect()
  },[kind])
  function point(e:{clientX:number}){
    const rect=root.current!.getBoundingClientRect()
    divide(Math.max(0,Math.min(100,Math.round(100*(e.clientX-rect.left)/rect.width))))
  }
  return <div className="bf-wipe" ref={root}>
    {failed?<button className="bf-message" onClick={close}>원본 사진을 열 수 없습니다. 3D로 돌아가기</button>:<>
      <div className="bf-reveal" style={{clipPath:'inset(0 '+(100-percent)+'% 0 0)'}}>
        <img alt="기준 도말 01" src={imagePath(cell(kind))} style={{transform}} onError={()=>fail(true)} draggable={false}/>
      </div>
      <div className="bf-divider" role="slider" tabIndex={0} aria-label="도말·3D 비교선" aria-valuemin={0} aria-valuemax={100}
        aria-valuenow={percent} aria-valuetext={'도말 '+percent+'%'}
        onPointerDown={e=>{if(!e.button){e.currentTarget.setPointerCapture(e.pointerId);e.currentTarget.focus();point(e)}}}
        onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))point(e)}}
        onKeyDown={e=>{
          const by=e.shiftKey?10:2
          if(e.key==='ArrowLeft'||e.key==='ArrowDown')divide(Math.max(0,percent-by))
          else if(e.key==='ArrowRight'||e.key==='ArrowUp')divide(Math.min(100,percent+by))
          else if(e.key==='Home')divide(0)
          else if(e.key==='End')divide(100)
          else return
          e.preventDefault();e.stopPropagation()
        }}>
        <span>도말</span><span>교육용 3D</span>
        <i style={{left:percent+'%'}}><ChevronsLeftRight/></i>
      </div>
    </>}
  </div>
}
