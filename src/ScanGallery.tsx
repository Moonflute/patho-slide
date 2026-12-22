import {useState} from 'react'
import {descriptions,isLibraryKey} from './scanLibrary'
import {scans,pairFor} from './wsi'

const entries=Object.values(scans).map(({key,name})=>{
  const {credit,extra}=pairFor(key)
  const group=isLibraryKey(key)?descriptions[key].group:extra&&key!=='ileum'?'악성':'정상 참고'
  return {key,name,group,credit}
})
export default function ScanGallery({go}:{go:(id:string)=>void}){
  const [group,filter]=useState('전체'),[term,search]=useState('')
  const matches=entries.filter(s=>(group==='전체'||group===s.group)&&(s.name+s.key+s.credit).toLowerCase().includes(term.trim().toLowerCase()))
  return <section className="scan-library">
    <input type="search" placeholder="예) 갑상선, 전립선염, GTEx" aria-label="전장 표본 검색" value={term} onChange={e=>search(e.target.value)}/>
    <div>{['전체','정상 참고','염증','양성','악성'].map(g=><button key={g} aria-pressed={g===group} onClick={()=>filter(g)}>
      {g} {g==='전체'?entries.length:entries.filter(s=>s.group===g).length}</button>)}</div>
    <p>실제 H&amp;E 전장 영상입니다. 분류는 원자료의 표본 정보에 따릅니다. 두 관찰점에서 조직의 형태를 비교하세요.</p>
    <div className="scan-list">
      {matches.map(s=><button key={s.key} onClick={()=>go('wsi/'+s.key)}>
        <img alt="" loading="lazy" src={'./wsi/'+s.key+'/0/0/0.webp'}/>
        <strong>{s.name}</strong><small>{s.group} · {s.credit.split(' · ')[0]}</small>
      </button>)}
    </div>
    {!matches.length&&<p>일치하는 표본이 없습니다.</p>}
  </section>
}
