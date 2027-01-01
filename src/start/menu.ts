import {samples,type Family} from '../blood/samples.ts'
import {contents} from '../digital/book/index.ts'
import {residentData} from '../residentData.ts'
import {normalize} from '../normalize.ts'
import type {Topic} from '../catalog.ts'
import {findCase} from '../cases/directory.ts'
import {caseCover} from '../cases/thumbs.ts'
import {isInvestigation,type Investigation} from '../cases/investigations.ts'
import {findStudy} from '../clinical/directory.ts'
import {normalForReading,pairFor,type ScanKey} from '../wsi.ts'
import {fields,kind,scanKeys,scanNumber,slideName} from '../studio/optics.ts'
import {organName,readingFor,slideTerms} from '../studio/slideIndex.ts'
import {keys as marrowKeys} from '../marrow/dictionary.ts'
import {interpretation,structure,reference,lesions,readPair,compare,modelGroup,organStudy,singleStain,followUp,marrowCase,marrowFeature} from './groups.ts'
import type {Mode} from './index.ts'

export type Row={key:string;id:string;category:string;type:string;title:string;note:string;poster?:string;paired?:string;group?:string;code?:ScanKey;index:string;path:string;number?:string;alias?:string;synonyms?:string[];topic?:string;exam?:Investigation}

// Broad search terms point to examples, not to additional case diagnoses.
// The same aliases should find the anonymous WSI and the paired lesson.
const termsByScan:Partial<Record<ScanKey,string[]>>={
  coad:['대장암','결장암','대장선암','colon cancer','colorectal cancer','CRC','COAD'],
  adenoma:['대장선종','tubulovillous adenoma','TVA'],
  stad:['위암','위선암','gastric cancer','STAD'],
  lihc:['간암','간세포암','liver cancer','HCC','LIHC'],
  ccrcc:['신장암','신세포암','신장세포암','renal cancer','kidney cancer','RCC','ccRCC','KIRC'],
  luad:['폐암','폐선암','lung cancer','LUAD'],
  brca:['유방암','유방 침윤암','breast cancer','BRCA'],
  thca:['갑상선암','갑상선 유두암','thyroid cancer','THCA'],
  gbm:['교모세포종','GBM'],
  pda:['췌장암','이자암','췌장관선암','pancreatic cancer','PDAC','PAAD'],
  prad:['전립선암','전립선선암','prostate cancer','PRAD'],
  blca:['방광암','bladder cancer','BLCA'],
  ovca:['난소암','ovarian cancer'],
  ucec:['자궁내막암','endometrial cancer','UCEC'],
  esca:['식도암','esophageal cancer','ESCA']
}
const digitalTerms:Record<string,string>={
  conv:'딥러닝 인공신경망 컨볼루션 deep learning neural network convolution',
  train:'딥러닝 머신러닝 기계학습 deep learning machine learning',
  embed:'딥러닝 트랜스포머 비전 트랜스포머 transformer',
  mil:'약지도 학습 weak supervision',
  tiles:'전체 슬라이드 전장 스캔 whole slide imaging WSI',
  metrics:'수신자 조작 특성 곡선 AUROC'
}
const aliases=(code:ScanKey)=>termsByScan[code]?.map(normalize)

// Build once from the same material as the dictionary. Each list needs
// only labels, paths and filters. The more extensive terms are search-only.
export function buildMenus(topics:Topic[]){
  const {sections,byID,terms}=residentData(topics)
  const miniature=(key:ScanKey)=>'./specimens/slide-'+key+'.webp'
  const slides:Row[]=scanKeys.map(code=>{
    const row=readingFor(code),organ=organName(code)
    const title=slideName(code)
    const note=fields(code).map(x=>x.title).join(' · ')
    return {key:'wsi-'+code,id:'slides',category:'전장 슬라이드',type:kind(code),title,note,code,synonyms:aliases(code),number:scanNumber(code),alias:slideTerms.get(code),
      path:'slide/'+code,poster:miniature(code),group:kind(code)===reference?reference:lesions,topic:pairFor(code).first,
      index:normalize([title,code,organ,kind(code),note,'PS-'+scanNumber(code),row?.key===code?row.title+' '+row.english:''].join(' '))}
  })
  const dictionary:Row[]=sections.flatMap(s=>s.rows.map(row=>{
    const model=s.id==='models'?byID.get(row.id):undefined
    const id=s.id==='read'||s.id==='cases'?'pairs':s.id
    const lesson=s.id==='cases'?findCase(row.id):undefined
    const exam=lesson&&isInvestigation(lesson.id)?lesson.id:undefined
    const step=lesson?.organ??(s.id==='read'?pairFor(row.id as ScanKey).first:undefined)
    const specimen=s.id==='read'?row.id as ScanKey:undefined
    const peripheral=s.id==='hem'&&row.id.startsWith('pbc-')
    const stain=s.id==='stain'&&findStudy(row.id)
    const paired=specimen?miniature(specimen):undefined
    const poster=model?.poster??(lesson?caseCover(lesson.id):specimen?miniature(normalForReading(specimen)):
      s.id==='stain'?'./specimens/'+(stain?'assay-':'card-')+row.id+'.webp':
      s.id==='hem'?peripheral?'./specimens/pbc-'+samples[row.id.slice(4) as Family][0]+'.jpg':
        './specimens/bm-guide-'+row.id+'.webp':
      s.id==='mol'?'./specimens/pdb-'+row.id+'.webp':undefined)
    const group=model?modelGroup(model.type):specimen?readPair:lesson?(exam?interpretation:compare):
      s.id==='stain'?(stain?organStudy:singleStain):s.id==='hem'?(peripheral?'말초혈액':marrowKeys.includes(row.id)?marrowCase:marrowFeature):structure
    const type=model?.type??(exam?interpretation:id==='mol'?structure:id==='hem'?row.sub.split(' · ')[0]:s.label)
    return {key:s.id+'-'+row.id,id,type,exam,group,paired,synonyms:specimen?aliases(specimen):undefined,category:exam?interpretation:s.label,title:row.title,note:row.sub,
      path:model?.path??'atlas/'+s.id+'/'+row.id,poster,topic:model?.topic??step,
      index:(terms.get(row)??'')+(exam?'분자병리검사판독':id==='mol'?'분자병리단백질3d신호경로':'')}
  }))
  const exercises:Row[]=topics.map(t=>({key:'lab-'+t.id,id:'lab',poster:byID.get(t.id)?.poster,type:t.id,category:'구조와 소견',
    title:t.name,note:t.structures,index:normalize([t.id,t.name,t.english,t.structures,t.task].join(' ')),path:t.id}))
  const extras:Row[]=[
    {key:'core',id:'stain',group:followUp,poster:'./specimens/tissue-acinus.webp',type:'같은 코어',category:'염색·검사',title:'췌장 · 기증 조직의 염색 3종',note:'H&E · 인슐린 · Ki-67 · 미세 CT',path:'anatomy/tissue/acinus/stains',
      index:normalize('췌장 이자 기증 췌도 인슐린 베타세포 pancreas pancreatic islet insulin ki67 Ki-67 H&E 미세CT SRµCT 면역염색 IHC')},
    {key:'panel',id:'stain',group:followUp,poster:'./specimens/lymph-he-thumb.webp',type:'연속 검사',category:'염색·검사',title:'림프종 · 11장 비교',note:'같은 증례의 H&E, 면역염색, EBER ISH',path:'panel',
      index:normalize('DLBCL lymphoma 림프종 11장 비교 H&E 면역염색 EBV EBER ISH BCL2 CD20 BCL6 Ki67 MUM1 TP53')},
  ]
  const all=[...slides,...dictionary,...extras,...exercises]
  return {all}
}
export type Menu={rows:Row[]}
export function menuFor(data:ReturnType<typeof buildMenus>,mode:Mode|'all'):Menu{
  if(mode==='all'){
    // Free-text search spans the separate informatics section without
    // counting its chapters as specimens, organ models or disease entries.
    const category='디지털병리·AI'
    const digital:Row[]=[{key:'digital',id:'digital',title:category,type:'기본 원리',category,
      path:'start/digital',note:'유리 슬라이드부터 AI 판정까지',index:normalize('디지털병리 digital pathology 인공지능 AI 병리 AI AI 병리')}]
    for(const c of contents)digital.push({
      key:'digital-'+c.id,id:'digital',category,type:'이론',title:c.name,note:c.lab+' · '+c.title,
      synonyms:c.id==='conv'?['신경망','인공신경망','딥러닝']:undefined,
      path:'start/digital/theory/'+c.id,index:normalize([c.name,c.lab,c.keywords,c.title,digitalTerms[c.id]].join(' '))
    })
    return {rows:[...data.all,...digital]}
  }
  const rows=data.all.filter(r=>r.id===mode||mode==='mol'&&r.exam)
    .map(({index,alias,synonyms,...r})=>({...r,index:''}))
  return {rows}
}
