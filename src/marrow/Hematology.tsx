import {useState} from 'react'
import {ArrowUpRight,Box,ChevronLeft,ChevronRight,Dna,ExternalLink,GraduationCap,Microscope} from 'lucide-react'
import {directory,families} from '../blood/directory'
import {notes} from '../blood/notes'
import {cell,imagePath} from '../blood/study'
import type {Family} from '../blood/samples'
import {featureAt,lexicon,peripheral} from './atlas'
import {byClass,consensus,defaults,exemplars,name,pad,type Site} from './catalog'
import {cases} from './cases'
import {Crop} from './Crop'
import {keys} from './dictionary'
import {labels,diagnoses,type Label} from './source'
import './dictionary.css'

type Props={id:string;jump:(key:string)=>void;go:(page:string)=>void}
function Header({title,sub}:{title:string;sub:string}){
  return <div className="rb-heading"><h3>{title}<span>{sub}</span></h3></div>
}
function Notes({items}:{items:[string,string][]}){
  return <dl className="rb-notes">{items.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
}
function Credit({blood=false}:{blood?:boolean}){
  return <div className="rb-links">
    <a href={'./specimens/'+(blood?'blood':'marrow')+'.html'} rel="noreferrer" target="_blank">
      {blood?'Acevedo · PBC':'Höfener 외 · IDC'} · CC BY 4.0 · 원자료와 이용 범위<ExternalLink/>
    </a>
  </div>
}
function Peripheral({kind,jump,go}:{kind:Family}&Props){
  const {ko,en,pair}=directory[kind],info=notes[kind]
  const [first,set]=useState(0),path='blood/'+kind+'/'
  return <>
    <Header title={ko} sub={en+' · 말초혈액 · May–Grünwald–Giemsa'}/>
    <div className="rb-hem-row">
      {Array.from({length:3},(_,n)=>(n+first)%40).map(i=><button key={i} onClick={()=>go(path+(i+1))}>
        <img src={imagePath(cell(kind,i))} alt={ko+' '+pad(i+1)}/><span>사진 {pad(i+1)}<ArrowUpRight/></span></button>)}
    </div>
    <div className="rb-buttons rb-hem-control">
      <button aria-label="이전 사진 묶음" onClick={()=>set((first+37)%40)}><ChevronLeft/></button>
      <button aria-label="다음 사진 묶음" onClick={()=>set((first+3)%40)}><ChevronRight/></button>
      <button onClick={()=>go(path+'grid')}>40장 보기</button>
      <button onClick={()=>go(path+'model')}><Box/>도말과 3D</button>
      <button onClick={()=>go(path+'section/z/0/0')}>입체 단면</button>
    </div>
    <Notes items={[[ '관찰',info.look],['비교',info.compare],['범위',info.context],['주의',info.trap]]}/>
    <div className="rb-buttons">
      <button onClick={()=>jump('pbc-'+pair)}>{directory[pair].ko}<ChevronRight/></button>
      <button onClick={()=>go(path+'1/vs/'+pair+'/1')}>두 사진 나란히</button>
      <button onClick={()=>go('blood/practice')}><GraduationCap/>말초혈액 연습</button>
    </div>
    <Credit blood/>
  </>
}
function plateSize(group:Site[]){
  const extent=Math.max(...group.map(({box,field})=>Math.max(box[2]*field.step[0],box[3]*field.step[1])))
  return Math.max(14,Math.ceil(extent*1.48/2)*2)
}
function Plates({group,go,all=false}:{group:Site[];go:Props['go'];all?:boolean}){
  const [offset,move]=useState(0)
  const n=Math.min(3,group.length)
  const entries=Array.from({length:n},(_,i)=>group[(i+offset)%group.length])
  const um=plateSize(entries)
  return <>
    <div className="rb-hem-row">
      {entries.map(s=><button key={s.id} onClick={()=>go('marrow/'+s.id)}>
        <Crop s={s} um={um}/>
        <span>{all?name(s.kind):'시야 '+pad(s.index+1)+' · '+s.ordinal}<ArrowUpRight/></span>
      </button>)}
    </div>
    <div className="rb-buttons rb-hem-control">
      {group.length>n&&<>
        <button aria-label="이전 골수 사진" onClick={()=>move((offset-n+group.length)%group.length)}><ChevronLeft/></button>
        <button aria-label="다음 골수 사진" onClick={()=>move((offset+n)%group.length)}><ChevronRight/></button>
      </>}
      <span>폭 {um} µm · 사진을 누르면 해당 주석으로 이동합니다.</span>
    </div>
  </>
}
export default function Hematology(props:Props){
  const {id,go,jump}=props
  const k=keys.indexOf(id),pbc=families.find(kind=>'pbc-'+kind===id)
  if(pbc)return <Peripheral kind={pbc} {...props}/>
  if(k>=0){
    const info=cases[k],group=defaults.filter(s=>s.field.group===k)
    return <>
      <Header title={info.ko} sub={info.abbr+' · '+diagnoses[k]}/>
      <Plates group={group} all go={go}/>
      <Notes items={[[ '시야 관찰',info.observe],['분자유전',info.genetics],
        ['해석 범위','질환명은 원자료의 증례 진단입니다. 개별 세포의 형태 표지와 별개입니다. 발췌 사진으로 모구 비율을 구하거나 유전 이상을 추정하지 마세요.']]}/>
      <div className="rb-buttons">
        {group.map(s=><button key={s.id} onClick={()=>go('marrow/'+s.field.id)}><Microscope/>{pad(s.index+1)} · {featureAt(s.field.id)[0]}</button>)}
      </div>
      <div className="rb-buttons rb-hem-control">
        <button onClick={()=>jump(keys[defaults[info.compare].field.group])}>다른 증례 · {cases[defaults[info.compare].field.group].abbr}<ChevronRight/></button>
        <button onClick={()=>jump(labels[group[0].kind])}>세포 · {name(group[0].kind)}<ChevronRight/></button>
        {k<=1&&<>
          <button onClick={()=>go('atlas/mol/2HYY/pathway/1/variant')}><Dna/>BCR::ABL1 기전</button>
          <button onClick={()=>go('atlas/mol/2HYY/compare/2')}>ABL1 구조 비교</button>
        </>}
        <button onClick={()=>go('HEM-03')}>골수 조직 실습</button>
      </div>
      <Credit/>
    </>
  }
  const tag=labels.indexOf(id as Label)
  if(tag<0)return null
  const {ko,en,look,pitfall}=lexicon(tag),sample=exemplars.get(tag)!,partner=peripheral(tag)
  const others=byClass[tag].filter(s=>s!==sample).sort((a,b)=>Number(consensus(b))-Number(consensus(a)))
  return <>
    <Header title={ko} sub={en+' · 골수도말 · Pappenheim · '+byClass[tag].length+'개 주석'}/>
    <Plates group={[sample,...others]} go={go}/>
    <Notes items={[[ '관찰',look],['감별할 때',pitfall],['표본 범위','소아 백혈병 골수도말의 선택된 시야입니다. 표시된 세포 하나로 질환이나 병기를 추정하지 마세요.']]}/>
    <div className="rb-buttons">
      <button onClick={()=>go('marrow/'+sample.id)}><Microscope/>원본 시야·판독 기록</button>
      {partner&&<button onClick={()=>jump('pbc-'+partner)}>말초혈액 · {directory[partner].ko}<ChevronRight/></button>}
      <button onClick={()=>go('marrow/practice')}><GraduationCap/>골수 분류 연습</button>
    </div>
    <Credit/>
  </>
}
