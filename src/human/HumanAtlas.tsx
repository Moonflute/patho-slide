import Missing from '../Missing'
import {lazy,Suspense,useEffect} from 'react'
import {ArrowUpRight,Box} from 'lucide-react'
import type {ScanKey} from '../wsi'
import {usePageBack} from '../usePageBack'
import AtlasNav from './AtlasNav'
import chapters from '../../PLAN.md?subjects-systems'
import {origin,disclaimer,gross,modelSource,organs3d} from './atlas'
import {grossTitle} from './route'
import {units,unitFor,type UnitRecord} from './unitIndex'
const Gross=lazy(()=>import('./Gross'))
const UnitDesk=lazy(()=>import('./UnitDesk'))
import {cellField} from './cellLinks'
import {getSet,isColon} from '../serial/library'
import {describe,tissueTitle} from '../sections/directory'
import {cryptFor,cryptTitle} from '../crypt/directory'
import {sampleFor,plexusTitle} from '../plexus/directory'
const PlexusDesk=lazy(()=>import('../plexus/PlexusDesk'))
const CryptDesk=lazy(()=>import('../crypt/CryptDesk'))
const TissueDesk=lazy(()=>import('../sections/TissueDesk'))
const Barrier=lazy(()=>import('../barrier/Barrier'))
const SerialDesk=lazy(()=>import('../serial/SerialDesk'))
const EMDesk=lazy(()=>import('./EMDesk'))
const MultiPlanar=lazy(()=>import('./MultiPlanar'))

type Props={path:string;close:()=>void;link:(id:string)=>void;openSlide:(key:ScanKey,view?:string)=>void;go:(code:string)=>void}
const grouped=chapters.map(({title,topics})=>({
  title,models:topics.flatMap(topic=>organs3d.filter(o=>o.topic===topic))
})).filter(g=>g.models.length)
function Options({id,select}:{id:string;select:(s:string)=>void}){
  return <select aria-label="장기 선택" value={id} onChange={e=>select(e.target.value)}>
    {grouped.map(({title,models})=><optgroup label={title} key={title}>
      {models.map(o=><option key={o.id} value={o.id}>{o.name}　{o.english}</option>)}
    </optgroup>)}
  </select>
}
function UnitOptions({unit,select}:{unit:UnitRecord;select:(code:string)=>void}){
  return <select aria-label="조직 단위 선택" value={unit.key} onChange={e=>select('unit/'+e.target.value)}>
    {Array.from(new Set(units.map(u=>u.organ))).map(id=><optgroup label={gross(id).name} key={id}>
      {units.filter(u=>u.organ===id).map(u=><option key={u.key} value={u.key}>{u.ko}　{u.en}</option>)}
    </optgroup>)}
  </select>
}
function available(path:string){
  const [id,slug]=path.split('/')
  switch(id){
    case 'unit':return !!unitFor(slug)
    case 'cell':
    case 'cells':return cellField(slug)[0]===slug
    case 'tissue':return describe(slug).id===slug
    case 'series':return getSet(slug).id===slug
    case 'plexus':return sampleFor(slug).id===slug
    case 'crypt':return cryptFor(slug).id===slug
    case 'volume':return slug==='brain'||slug==='chest'
    case 'barrier':return true
    default:return organs3d.some(o=>o.id===id)
  }
}
export default function HumanAtlas(props:Props){
  if(!available(props.path))return <Missing list="anatomy/list" label="해부 아틀라스"/>
  return <Viewer {...props}/>
}
function Viewer(props:Props){
  const {path,close,link}=props
  const [id,slug,start]=path.split('/')
  const series=id==='series'?getSet(slug):undefined
  const cell=id==='cell'||id==='cells'?cellField(slug):undefined
  const unit=id==='unit'?unitFor(slug):undefined
  const barrier=id==='barrier'
  const plexus=id==='plexus'?sampleFor(slug):undefined
  const plexusPart=start?.split('-')[0]
  const plexusLabel=plexusPart==='biopsy'?'직장 생검':plexusPart==='wall'?'근육층 비교':plexusPart==='compare'?'전체 시야 비교':plexus?.label
  const crypt=id==='crypt'?cryptFor(slug):undefined
  const tissue=id==='tissue'?describe(slug):undefined
  const staining=tissue?.id==='acinus'&&start?.split('-')[0]==='stains'
  const volume=id==='volume',chest=slug!=='brain'
  const model=gross(crypt||plexus?'large-intestine':tissue?tissue.organ:barrier?'kidney':series?(isColon(series.id)?'large-intestine':'pancreas'):volume?(chest?'lung-ct':'brain'):unit?.organ??id)
  useEffect(()=>{
    const previous=document.title
    document.title=(plexus?plexusLabel+' · '+plexusTitle:crypt?crypt.name+' · '+cryptTitle:staining?'췌장 코어 · H&E, 인슐린, Ki-67':tissue?tissue.name+' · '+tissueTitle:barrier?'사구체 여과장벽 · FIB-SEM':series?series.title+' · 연속 절편':cell?cell[1]+' · 전자현미경':volume?(chest?'흉부 CT':'뇌 HiP-CT')+' · 다평면 재구성':unit?unit.ko+' · 조직 단위':model.name+' · 장기 해부')+' — Patho Slide'
    return ()=>{document.title=previous}
  },[model,unit,volume,chest,cell,series,barrier,crypt,tissue,staining,plexus,plexusLabel])
  usePageBack(close)
  return <main tabIndex={-1} className={'ha-atlas'+(unit?' hu-view':'')} aria-label={plexus?plexusTitle:crypt?cryptTitle:staining?'췌장 코어 염색':tissue?.name??grossTitle}>
    <AtlasNav link={link} path={path} go={props.go} back={close}
      title={plexus?plexusTitle:crypt?cryptTitle:tissue?tissueTitle:barrier?'조직 미세구조':cell?'세포 미세구조':grossTitle}>
      {crypt||plexus?<button onClick={()=>link('large-intestine')} title="대장 해부 모형"><Box/>대장</button>:tissue?<button onClick={()=>link(tissue.organ)} title={tissue.short+' 해부 모형'}><Box/>{tissue.short}</button>:
        barrier?<button onClick={()=>link('kidney')}><Box/>신장</button>:series||cell||volume?null:unit?<UnitOptions unit={unit} select={link}/>:<Options id={model.id} select={link}/>}
    </AtlasNav>
    <Suspense fallback={<p role="status">구조를 여는 중…</p>}>
    {plexus?<Suspense fallback={<p>대장 신경총 여는 중…</p>}>
      <PlexusDesk id={plexus.id} start={start} link={link} go={props.go}/>
    </Suspense>:crypt?<Suspense fallback={<p>대장샘 여는 중…</p>}>
      <CryptDesk key={crypt.id+'-'+start} id={crypt.id} start={start} link={link} go={props.go}/>
    </Suspense>:tissue?<Suspense fallback={<p>인체 조직 여는 중…</p>}>
      <TissueDesk id={tissue.id} start={start} link={link} go={props.go}/>
    </Suspense>:barrier?<Suspense fallback={<p>사구체 여는 중…</p>}><Barrier slug={slug} start={start} link={link} go={props.go}/></Suspense>:series?<Suspense fallback={<p>연속 절편 여는 중…</p>}>
      <SerialDesk key={series.id+'-'+start} id={series.id} start={start} go={props.go} link={link}/>
    </Suspense>:cell?<Suspense fallback={<p>세포 단면 읽는 중…</p>}><EMDesk key={cell[0]+(start??'')} id={cell[0]} start={start} go={props.go} link={link}/></Suspense>:volume?<Suspense fallback={<p>연속 단면 여는 중…</p>}><MultiPlanar key={slug} chest={chest} {...props}/></Suspense>:unit?<UnitDesk key={unit.key+'/'+start} unit={unit} start={start} {...props}/>:<Gross key={model.id} model={model} position={Number(slug)||0} {...props}/>}
    </Suspense>
    <div className="ha-source">
      {plexus?<span>소아 결장 · 학습용 · 공초점과 조직 사진은 별도 검체</span>:crypt?<span>사람 대장 · 회전 영상 96시점<span className="cr-extra"> · 저자가 재구성한 영상에서 발췌 · 임의 절단은 모의 절단에서 실습합니다.</span></span>:tissue?<span>{staining?'기증 췌장 · 같은 코어의 H&E, 인슐린, Ki-67 · 위치 대응 없음':tissue.id==='tubule'?'사람 신장 · 깊이 간격 미확정 · XY 거리만 표시':'인체 조직 · 단면은 실측 영상의 발췌본 · 3D는 명암으로 추정한 표면'}</span>:barrier?<span>생쥐 · 원본 단면과 명암 기반 추정 표면<span className="gb-source-extra"> · 세포 경계와 다를 수 있습니다.</span></span>:series?<span>광학현미경 연속 절편 · 번호 순서로 선별 · 절편 간격과 염색명 미제공</span>:cell?<span>배양 세포주 일부 · 주석에서 재구성한 교육용 표면과 실제 전자현미경 단면</span>:volume?<span>{chest?'연구용 CT · 같은 증례의 H&E와 채취 위치를 맞출 수 없습니다.':'기증 뇌 평균 참조 영상 · H&E와 해부 모형은 별도 자료입니다.'}</span>:unit?<span>HRA 조직 도해 · {unit.parts.length}종 선택 가능</span>:<span>{disclaimer(model)}</span>}
      {!plexus&&!crypt&&!tissue&&!barrier&&!series&&!cell&&!volume&&!unit&&<span>{model.size.map(n=>n.toFixed(1)).join(' × ')} mm</span>}
      <a href={plexus?'./specimens/plexus.html#'+(plexusPart==='wall'||plexusPart==='biopsy'?plexusPart:plexus.id):crypt?'./specimens/crypt.html#'+crypt.id:tissue?'./specimens/tissue.html#'+tissue.id:barrier?'./specimens/barrier.html':series?'./specimens/serial.html#'+series.id:cell?"./specimens/em.html#em-"+cell[0]:volume&&!chest?'./specimens/human.html#srb':unit?'./specimens/human.html#'+unit.key:modelSource(model)} target="_blank" rel="noreferrer">{plexus?'신경총 출처':crypt?'Nojima et al.':tissue?'BioImage Archive':series?'Roy et al.':cell||barrier?'Janelia CellMap':volume&&!chest?'UCL':unit?'HuBMAP':origin(model)} · CC BY 4.0<ArrowUpRight/></a>
    </div>
  </main>
}
