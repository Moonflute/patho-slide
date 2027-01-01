import {useEffect,useLayoutEffect,useState} from 'react'
import {ChevronRight,Columns2,FolderOpen,History,MapPin,Star} from 'lucide-react'
import type {Leave,Selection} from './history'
import {saved} from './personal'

const views=['열어본 표본','즐겨찾기','저장한 시야','저장한 소견 비교'] as const
export default function Saved({go,initial,preserve,restore}:{go:Leave;initial:Selection;preserve:(state:Selection)=>void;restore:()=>void}){
  const [mode,setMode]=useState(initial.tab??0)
  const [data,refresh]=useState(saved)
  useEffect(()=>{
    const update=()=>refresh(saved())
    window.addEventListener('storage',update)
    return ()=>window.removeEventListener('storage',update)
  },[])
  useLayoutEffect(restore,[])
  useLayoutEffect(()=>preserve({tab:mode}),[mode])
  const list=data.lists[mode]
  return <section className="sh-shelf" aria-label="내 자료">
    <div className="sh-select" role="group" aria-label="목록 선택">
      {views.map((name,i)=>{
        const Icon=[History,Star,MapPin,Columns2][i]
        return <button key={name} aria-pressed={mode===i} onClick={()=>setMode(i)}>
          <Icon/>{name}<span>{data.lists[i].length}</span>
        </button>
      })}
    </div>
    {list.length?<div className="sh-list">
      {list.map(({route,label,caption,number},i)=><button key={i} onClick={()=>go((mode===3?'atlas/read/':'slide/')+route,{tab:mode})}>
        <small>PS-{number}</small><strong>{label}</strong><span>{caption}</span><ChevronRight/>
      </button>)}
    </div>:<div className="sh-nothing">
      <strong>{['열어본 표본이 없습니다.','즐겨찾기에 추가한 표본이 없습니다.','저장한 시야가 없습니다.','저장한 소견 비교가 없습니다.'][mode]}</strong>
      <p>{['전장 슬라이드를 열면 이 기기의 표본 탭이 여기에 표시됩니다.','슬라이드 목록에서 표본 옆의 별을 눌러 추가하세요.','전장 슬라이드에서 원하는 곳을 확대하고 도구 막대의 관찰점 저장을 누르세요.','정상과 병변을 비교하는 화면에서 별표를 눌러 저장하세요.'][mode]}</p>
      <button onClick={()=>go(mode===3?'start/pairs/read':'start/slides',{tab:mode})}><FolderOpen/>{mode===3?'소견 비교 목록':'전장 표본 고르기'}</button>
    </div>}
  </section>
}
