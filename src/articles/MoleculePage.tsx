import {BookOpenText,ChevronRight,Microscope} from 'lucide-react'
import Resident,{Heading,Notes,Source,type Jump,type Props} from '../Resident'
import {loadView} from '../loadView'
import {molecules} from '../molecules'
import {moleculePath} from '../molecular/route'
import {forProtein} from '../cases/investigations'
import {readings} from '../reading'

const Protein=loadView(async()=>({default:(await import('../Protein')).Protein}),<p role="status">분자 구조 불러오는 중…</p>)
const items=molecules.map(m=>({id:m.pdb,title:m.title}))
export default function MoleculePage(props:Props){
  const [,,key,...rest]=props.path.split('/')
  const molecule=molecules.find(m=>m.pdb===key)
  const view=molecule?moleculePath(molecule.pdb,rest.join('/')):''
  return <Resident {...props} name="분자병리" list="mol" items={items} initialTail={view}>
    {(jump,tail,change)=><Molecular id={key} jump={jump} go={props.go} tail={tail} setTail={change}/>}
  </Resident>
}

function Molecular({id,jump,go,tail,setTail}:{id:string;go:Props['go'];jump:Jump;tail:string;setTail:(t:string)=>void}){
  const data=molecules.find(m=>m.pdb===id)!
  const pair=readings.find(r=>r.key===data.pair)
  const examples=forProtein(id)
  return <>
    <Heading title={data.title} sub={data.subtitle}>
      {data.related&&<button onClick={()=>jump('mol',data.related!)}>{molecules.find(m=>m.pdb===data.related)?.title}<ChevronRight/></button>}
    </Heading>
    <Protein key={data.pdb} data={data} tail={tail} link={setTail}/>
    {examples.length>0&&<div className="rb-buttons rb-workups" role="group" aria-label="조직에서 검사 판독">
      <strong>검사 판독</strong>
      {examples.map(([code,,title])=><button key={code} onClick={()=>jump('cases',code)}><Microscope/>{title}</button>)}
    </div>}
    <Notes rows={[[ '결합 부위',data.interaction],['분자기전',data.biology],['판독 연결',data.reading]]}/>
    <div className="rb-buttons">{pair&&<button onClick={()=>jump('read',pair.key)}><Microscope/>{pair.title} 소견 비교</button>}
      {(id==='2HYY'||id==='2GQG')&&<>
        <button onClick={()=>jump('hem','cml-cp')}><BookOpenText/>CML 만성기 소견</button>
        <button onClick={()=>jump('hem','cml-bp')}>CML 모세포기 소견</button>
        <button onClick={()=>go('marrow/cml')}><Microscope/>골수도말 보기</button>
      </>}
      {id==='1N8Z'&&<button onClick={()=>jump('stain','lobular')}>소엽암 · IHC와 FISH</button>}
      {id==='1M17'&&<button onClick={()=>jump('stain','pulmonary')}>폐 · 분화 표지자</button>}
      {id==='1UWH'&&<button onClick={()=>jump('stain','mmr')}>대장 · MMR</button>}
      {id==='1N8Z'&&<button onClick={()=>jump('stain','her')}>HER2 IHC</button>}</div>
    <div className="rb-links"><Source href={data.url}>관련 자료</Source><Source href="./specimens/sculpt.html#pdb">실험 구조 · 원저와 모델 범위</Source></div>
  </>
}
