import {Dna,FlaskConical,Microscope} from 'lucide-react'
import Resident,{Heading,Notes,Source,type Jump,type Props} from '../Resident'
import {loadView} from '../loadView'
import {materialPath} from '../materialPath'
import {topicPath} from '../topicPath'
import {dyes} from '../stainLab'
import {staining,stains} from '../stainGallery'
import {sources} from '../molecules'
import type {Stain} from '../anatomy'
import {studies,findStudy} from '../clinical/directory'

const Assay=loadView(()=>import('../clinical/Assay'),<p role="status">염색 비교 불러오는 중…</p>)
if(location.hash.startsWith('#atlas/stain/')&&findStudy(location.hash.split('/')[2]))Assay.prepare()
const items=[...studies,...stains.map(([id,title])=>({id,title}))]
export default function StainPage(props:Props){
  const [,,key,...rest]=props.path.split('/')
  const study=findStudy(key)
  const subject=materialPath('atlas/stain/'+key)??topicPath(study?.topic??stains.find(s=>s[0]===key)?.[4]??'')
  const view=study&&rest.length===1&&rest[0].length<=50?rest[0]:''
  return <Resident {...props} name="염색·검사" list="stain" items={items} subject={subject} initialTail={view}>
    {(jump,tail,change)=>study?<Assay id={study.id} jump={jump} go={props.go} tail={tail} link={change}/>:
      <Staining id={key} jump={jump} go={props.go}/>}
  </Resident>
}

function Staining({id,go,jump}:{id:string;go:Props['go'];jump:Jump}){
  const [key,title,by,note,topic]=stains.find(s=>s[0]===id)!
  const her=key==='her'||key==='fish'
  return <>
    <Heading title={title} sub={staining[key][0]}>
      <button onClick={()=>go('panel')}><FlaskConical/>림프종 염색 비교</button>
      <button onClick={()=>go('stain/'+id)}><Microscope/>실제 사진 확대</button>
    </Heading>
    <button className="rb-slide" onClick={()=>go('stain/'+id)}><img src={'./lesions/'+key+'.webp'} alt={note}/></button>
    <div className="rb-links"><Source href={key==='9'?'./wsi/lesions.html#case9':'./wsi/extra.html#'+key}>{by}</Source>
      <Source href={her?sources.breast:sources.stain}>{her?'CAP · HER2':'WebPath · 특수염색'}</Source></div>
    <Notes rows={[[topic+' 관찰',note],['판독과 대조',staining[key][1]]]}/>
    {her&&<div className="rb-buttons"><button onClick={()=>jump('stain',key==='her'?'fish':'her')}>HER2 {key==='her'?'FISH':'IHC'} 사진</button>
      <button onClick={()=>jump('mol','1N8Z')}><Dna/>HER2 분자 구조</button></div>}
    <div className="rb-buttons rb-more">{studies.filter(s=>(s.related as readonly string[]).includes(id)).map(s=>
      <button key={s.id} onClick={()=>jump('stain',s.id)}><FlaskConical/>{s.title}</button>)}</div>
    <h4>모의 절편의 염색 변경</h4>
    <p>선택한 염색을 대장 점막 모형에 적용합니다. 실제 사진과 전장 스캔의 색은 유지됩니다.</p>
    <div className="rb-buttons">{(Object.keys(dyes) as Stain[]).map(s=>
      <button key={s} onClick={()=>go('GI-01',s)} title={dyes[s][1]}>{dyes[s][0]}</button>)}</div>
  </>
}
