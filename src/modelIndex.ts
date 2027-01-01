import {diagramTopic} from './human/diagramTopic.ts'
import {specimens as plexuses,itemPath,plexusTags,source as plexusImage} from './plexus/directory.ts'
import {crypts,cryptTopic,cryptPath,still,rotationTitle} from './crypt/directory.ts'
import {series as tissueStudies,tissuePath,tissueTitle} from './sections/directory.ts'
import {photo,sets,sequence} from './serial/library.ts'
import {modelList} from './atlasModels.ts'
import {specimens} from './sculptCatalog.ts'
import type {Topic} from './catalog.ts'
import {gross,organs3d,origin,poster} from './human/atlas.ts'
import {units} from './human/unitIndex.ts'
import {cellFields} from './human/cellLinks.ts'
import {gridFor,labels} from './human/em.ts'

import {families,directory,poster as smear} from './blood/directory.ts'

export const categories=['전체','장기 해부',tissueTitle,rotationTitle,'세포 EM','혈액도말','연속 단면','조직 도해','정밀 해부','장기·병변','세포·조직','대장 기초']
export type ModelEntry={id:string;name:string;type:string;source:string;poster:string;path:string;description:string;search:string;topic:string}

const grossModels:ModelEntry[]=organs3d.map(m=>({
  id:'gross-'+m.id,type:'장기 해부',name:m.name,source:origin(m)+(origin(m)==='NCI IDC'?' · CT 분할':' · 참조 모형'),
  path:'anatomy/'+m.id,poster:poster(m.id),description:m.english+' · '+m.parts.length+'개 구조',
  search:[m.section,m.topic,m.id,m.english,...m.parts.flatMap(p=>[p.label,p.ko,p.code])].join(' '),topic:m.topic
}))
const blood:ModelEntry[]=families.map(key=>{
  const {ko,en,lab,brief,keywords}=directory[key]
  return {id:'blood-'+key,type:'혈액도말',name:ko,source:'PBC · 실사 40장과 모형',topic:lab,poster:smear(key),
    description:brief,path:'blood/'+key+'/model',search:[lab,en,'말초혈액 혈구 MGG May–Grünwald–Giemsa 혈액도말 blood smear',keywords].join(' ')}
})
const cells:ModelEntry[]=cellFields.map(([key,title,topic,line])=>{
  const g=gridFor(key)
  return {id:g.key,name:title,path:'anatomy/cell/'+key,topic,type:'세포 EM',source:'FIB-SEM · '+line,poster:'./specimens/'+g.key+'.webp',
    description:g.axes[0]+'개 단면 · '+g.units.length+'개 구조',search:[topic,'세포 전자현미경',line,...g.units.flatMap(s=>labels[s].slice(0,2))].join(' ')}
})
const diagrams:ModelEntry[]=units.map(unit=>{
  const m=gross(unit.organ),topic=diagramTopic(unit)
  return {id:'unit-'+unit.key,name:unit.ko,type:'조직 도해',source:'HuBMAP HRA · 공개 도해',topic,
    path:'anatomy/unit/'+unit.key,poster:'./specimens/guide-'+unit.key+'.webp',
    description:unit.en+' · '+unit.parts.length+'개 구조',
    search:[unit.en,m.name,m.english,topic,...unit.parts.flatMap(p=>[p.ko,p.en,p.code])].join(' ')}
})
const barrier:ModelEntry={id:'barrier',name:'사구체 여과장벽',topic:'GU-01',type:'연속 단면',
  source:'CellMap · 생쥐 FIB-SEM',poster:'./specimens/barrier.webp',path:'anatomy/barrier',
  description:'전자현미경 · 세 시야와 추정 표면',
  search:'GU-01 신장 내피 창 기저막 여과틈새 발세포 발돌기 혈관벽 전자현미경 glomerular filtration barrier kidney podocyte GBM'}
const measured:ModelEntry[]=tissueStudies.map(s=>({
  id:'tissue-'+s.id,name:s.name,topic:s.topic,type:tissueTitle,source:'BioImage Archive · 사람 조직',
  description:s.method+' · 다평면과 3D',path:tissuePath(s.id),poster:'./specimens/tissue-'+s.id+'.webp',
  search:s.topic+' '+s.search+' 실제 연속 단면 실측 인체 조직 '+s.method
}))
const ganglia:ModelEntry[]=plexuses.map(s=>({
  id:'plexus-'+s.id,name:'대장 신경총 · '+s.label,topic:'GI-11',type:tissueTitle,source:'SPARC · 소아 결장',
  description:s.topic,path:itemPath(s.id),poster:plexusImage(s.id+'-thumb.webp'),
  search:[s.en,s.topic,plexusTags].join(' ')
}))
const colon:ModelEntry[]=crypts.map(c=>({
  id:'crypt-'+c.id,name:c.name,topic:cryptTopic(c.id),type:rotationTitle,source:'Nojima 외 · 공개 회전 영상',
  description:c.detail+' · 96시점',path:cryptPath(c.id),poster:still(c.id,'thumb'),
  search:cryptTopic(c.id)+' 대장 점막 대장샘 PAFhy-3D 공초점 사람 조직 형광 colon '+c.en+' '+c.tags
}))
const optical:ModelEntry[]=sets.map(group=>{
  const list=sequence(group.id),high=list.filter(f=>f.box).length
  return {id:'series-'+group.id,name:group.title,type:'연속 단면',source:'광학현미경 · Roy 외',topic:group.study,
    path:'anatomy/series/'+group.id,poster:photo(group.id,list[Math.floor(list.length/2)],'preview'),
    description:'연속 절편 '+list.length+'장'+(high?' · 40× '+high+'장':'')+(group.id==='colon'?' · 외곽 보간':''),
    search:[group.study,group.english,group.note,'연속 절편 조직 사진 serial sections',group.study==='GI-01'?'Colon':'Pancreas'].join(' ')}
})
const slices:ModelEntry[]=[
  {id:'chest',name:'흉부 CT',topic:'TH-03',source:'NCI IDC',description:'77개 단면 · 폐와 종격동',search:'thorax chest CT 폐 심장 종격동 폐선암'},
  {id:'brain',name:'기증 뇌 HiP-CT',topic:'CNS-01',source:'UCL · SRB',description:'다평면 · 0.4 mm 상세 영상',search:'brain 대뇌 신경계'}
].map(o=>({...o,type:'연속 단면',path:'anatomy/volume/'+o.id,poster:'./specimens/study-'+o.id+'.webp'}))

export function catalogue(topics:Topic[]):ModelEntry[]{
  const lab:ModelEntry[]=modelList(topics).map(m=>{
    const name=m.id==='L-06'?'과립구 3종':specimens[m.id]?.title??m.name
    return {id:m.id,topic:m.id,name,path:m.path,poster:m.poster,type:m.precise?'정밀 해부':m.type,
      source:m.id+' · '+(m.id==='GU-01'?'HRA 모형 가공':m.precise?'교육용 재구성':'모의 절편'),description:specimens[m.id]?.parts.join(' · ')??(m.precise?m.structures:m.english||m.structures),
      search:[m.id,m.name,m.english,m.group,m.structures,m.task,m.type,specimens[m.id]?.latin,
        m.id==='L-06'?'neutrophil eosinophil basophil 호중구 호산구 호염기구':'' ].join(' ')}
  })
  // Give each imaging scale a visible entry without duplicating any model.
  const all=[...grossModels,...cells,barrier,...measured,...colon,...ganglia,...blood,...slices,...optical,...diagrams,...lab]
  const pick=['gross-heart','tissue-lobule','barrier','em-33','tissue-tubule','crypt-abscess','plexus-donor','series-colon','blood-neutrophil','tissue-acinus','gross-large-intestine','unit-kidney-renal-corpuscle','chest','L-06','gross-kidney','em-37','gross-lung-ct','brain','em-16','gross-brain']
  const priority=(id:string)=>{const i=pick.indexOf(id);return i<0?pick.length:i}
  return all.sort((a,b)=>priority(a.id)-priority(b.id))
}
