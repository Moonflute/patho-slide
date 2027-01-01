import {useState} from 'react'
import {ArrowUpRight,Box,Columns2,Dna,Eye,EyeOff,FlaskConical,Microscope,Star} from 'lucide-react'
import Resident,{Heading,Notes,Source,type Jump,type Props} from '../Resident'
import {flagKey,favoriteReadings} from '../start/favorites'
import {writeLocal} from '../plane'
import {materialPath} from '../materialPath'
import {topicPath} from '../topicPath'
import {readings,type Reading} from '../reading'
import {normalForReading,pairFor,scans,scanNotes,type ScanKey} from '../wsi'
import {windowTiles} from '../atlasIndex'
import {hasSculpt} from '../SculptLink'
import {forScan,hasUnit} from '../human/route'
import {molecules,sources} from '../molecules'
import {studies} from '../clinical/directory'
import {stains} from '../stainGallery'

const items=readings.map(r=>({id:r.key,title:r.title}))
export default function ReadingPage(props:Props){
  const key=props.path.split('/')[2]
  const reading=readings.find(r=>r.key===key)
  const subject=materialPath('atlas/read/'+key)??(reading&&topicPath(reading.topic))
  return <Resident {...props} name="정상과 병변" list="pairs/read" items={items} subject={subject}>
    {jump=>reading&&<Compare entry={reading} jump={jump} go={props.go}/>}
  </Resident>
}

function Field({code,um,point,go,label,hide}:{hide:boolean;code:ScanKey;um:number;point:number;go:Props['go'];label:string}){
  const {credit,link}=pairFor(code)
  const [error,failed]=useState(false)
  function visit(){
    const scan=scans[code],[x,y]=scan.points[point]
    const w=document.querySelector('.ps-pane.current .ps-field')?.clientWidth||Math.max(290,innerWidth-(innerWidth>800?285:0))
    go('slide/'+[code,x*scan.mpp,y*scan.mpp,um/w,0].join('/'))
  }
  return <div className="rb-scan">
    <button className="rb-field" aria-label={label+' 전장 표본 열기'} onClick={visit}>
      {windowTiles(code,um,point).map(t=><img key={t.src} {...t} alt="" draggable="false" onError={()=>failed(true)}/>)}
      <strong>{label}</strong><span>{um/4} µm</span>
      {error&&<em>일부 타일 누락 · 전장에서 확인</em>}
    </button>
    <div><Source href={link}>{credit}</Source><button onClick={visit}>전장 열기<ArrowUpRight/></button></div>
    {!hide&&<p>{scanNotes[code][point]}</p>}
  </div>
}
function Compare({entry:r,go,jump}:{entry:Reading;go:Props['go'];jump:Jump}){
  const [width,setWidth]=useState(800)
  const [point,place]=useState(0)
  const [hide,toggle]=useState(false)
  const [stored,saved]=useState(favoriteReadings)
  const [error,fail]=useState(false)
  const flagged=stored.includes(r.key)
  const base=pairFor(r.key).first
  const model=forScan(r.key)
  const first=normalForReading(r.key)
  function pair(){
    const pane=document.querySelector('.ps-pane.current .ps-field')
    const w=innerWidth<=800?innerWidth:Math.max(240,(pane?.clientWidth??(innerWidth-285))/(document.querySelector('.ps-stack.paired')?1:2))
    go('slide/'+([first,r.key] as ScanKey[]).map(k=>{
      const scan=scans[k],[x,y]=scan.points[point]
      return [k,x*scan.mpp,y*scan.mpp,width/w,0].join('/')
    }).join('~'))
  }
  function mark(){
    const list=flagged?stored.filter(x=>x!==r.key):[...stored,r.key]
    if(writeLocal(flagKey,list))saved(list)
    else fail(true)
  }
  return <>
    <Heading title={r.title} sub={r.english}>
      <div className="rb-buttons">
        <button aria-pressed={flagged} onClick={mark} title="내 자료에 소견 비교 저장"><Star fill={flagged?'currentColor':'none'}/>저장</button>
        <button aria-pressed={hide} onClick={()=>toggle(!hide)}>{hide?<Eye/>:<EyeOff/>}{hide?'해설 보기':'해설 가리기'}</button>
      </div>
    </Heading>
    {error&&<p role="alert">브라우저에 즐겨찾기를 저장할 수 없습니다.</p>}
    <div className="rb-optics">
      <strong>H&amp;E <span>· 실제 표본</span></strong>
      <div className="rb-segment">
        {[0,1].map(i=><button key={i} aria-pressed={point===i} onClick={()=>place(i)}>시야 {i+1}</button>)}
      </div>
      <div className="rb-segment">
        {[800,200].map(w=><button key={w} aria-pressed={width===w} onClick={()=>setWidth(w)}>{w===800?'구조':'세포'} {w} µm</button>)}
      </div>
    </div>
    <div className="rb-pair">
      <Field key={first+width+point} code={first} label={r.key==='myoma'?'자궁 내막 참고':'정상 참고'} um={width} point={point} go={go} hide={hide}/>
      <Field key={r.key+width+point} code={r.key} label="병변 표본" um={width} point={point} go={go} hide={hide}/>
    </div>
    <p className="rb-caption">각 창의 폭은 {width} µm입니다. 서로 다른 스캔이며 병명은 원자료의 분류입니다. 아래는 질환의 전형적인 소견으로, 이 시야의 진단이나 검사 결과가 아닙니다.</p>
    {hide?<div className="rb-recall">넓은 시야에서 배열과 경계를, 좁은 시야에서 핵과 세포질을 비교하세요. 감별할 병변 한 가지와 필요한 대조군을 떠올려 보세요.</div>:
      <Notes rows={[[r.key==='myoma'?'정상 근층':'정상 기준',r.normal],['저배율',r.low],['고배율',r.high],['감별 함정',r.pitfall],['보조검사',r.panel],['분자 소견',r.genetics]]}/>}
    <div className="rb-buttons">
      <button onClick={pair}><Microscope/>두 전장 표본 비교</button>
      <button onClick={()=>go('start/pairs/'+base)}><Columns2/>이 장기의 비교 목록</button>
      {model&&<button onClick={()=>go('anatomy/'+model)}><Box/>장기 해부</button>}
      {model&&hasUnit(model)&&<button onClick={()=>go('anatomy/unit/'+model)}>조직 도해</button>}
      {(base==='colon'||base==='pancreas')&&<button onClick={()=>go('anatomy/series/'+base)}><Microscope/>다른 표본 · 연속 절편</button>}
      <button onClick={()=>go(r.topic)}><Box/>모의 절편</button>
      {hasSculpt(r.topic)&&<button onClick={()=>go('model/'+r.topic)}>정밀 해부</button>}
      {studies.filter(s=>s.reading===r.key).map(s=>
        <button key={s.id} onClick={()=>jump('stain',s.id)}><FlaskConical/>{s.title}</button>)}
      {r.stain&&<button onClick={()=>jump('stain',r.stain!)}><FlaskConical/>참고 염색 · {stains.find(s=>s[0]===r.stain)?.[1]}</button>}
      {r.pdb&&<button onClick={()=>jump('mol',r.pdb!)}><Dna/>{molecules.find(m=>m.pdb===r.pdb)?.title}</button>}
    </div>
    <div className="rb-links">
      <Source href={r.source}>관련 문헌·자료</Source><Source href={sources.normal}>HPA 정상 조직</Source>
      <Source href={sources.who}>WHO 종양 분류</Source>
      {r.key==='coad'&&<Source href={sources.mmr}>CAP MMR 지침</Source>}
    </div>
  </>
}
