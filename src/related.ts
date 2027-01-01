import {diagramTopic} from './human/diagramTopic.ts'
import {isOrgan} from './atlasCatalog.ts'
import {organs3d,poster} from './human/atlas.ts'
import {units} from './human/unitIndex.ts'
import {cellField,emFor} from './human/cellLinks.ts'
import {scanKeys,scanTopic,kind,slideName} from './studio/optics.ts'
import {studies} from './clinical/directory.ts'
import {stains} from './stainGallery.ts'
import {readings} from './reading.ts'
import type {Topic} from './catalog.ts'
import {modelList} from './atlasModels.ts'
import type {ScanKey} from './wsi.ts'

// A relation is an anatomical or didactic example. It never implies that the
// reference organ, WSI and diagram belong to one patient or are registered.
const near:Record<string,string>={
  'GI-02':'GI-01','GI-03':'GI-01','GI-06':'GI-05','GI-07':'GI-08','GI-09':'GI-01','GI-10':'GI-01','GI-11':'GI-01',
  'HPB-02':'HPB-01','HPB-03':'HPB-01','HPB-05':'HPB-04','HPB-07':'HPB-06',
  'CV-02':'CV-01','CV-04':'CV-03','CV-05':'CV-03','TH-02':'TH-03','TH-04':'TH-03','TH-05':'TH-03','TH-06':'HEM-05',
  'ENT-02':'ENT-01','ENT-03':'ENT-01','GU-02':'GU-01','GU-03':'GU-01','GU-06':'GU-05',
  'AND-02':'AND-04','GYN-01':'GYN-02','GYN-03':'GYN-02','GYN-08':'GYN-07',
  'BR-02':'BR-01','BR-03':'BR-01','EN-02':'EN-01','SK-02':'SK-01','SK-03':'SK-01','SK-04':'SK-01',
  'CNS-02':'CNS-01','CNS-04':'CNS-01','CNS-05':'CNS-01',
  'EYE-01':'EYE-03','EYE-02':'EYE-03','EYE-04':'EYE-03','EYE-05':'EYE-03',
}
const examples:Record<string,ScanKey[]>={
  'C-01':['mucosa'],'C-02':['mucosa','adenoma'],'C-03':['mucosa'],'C-04':['pancreas'],'C-05':['pancreas'],'C-06':['kidney'],
  'C-09':['skin'],'C-10':['small'],'C-12':['mucosa','liver'],
  'L-01':['mucosa','small'],'L-02':['mucosa'],'L-03':['pancreas'],'L-04':['breast'],'L-05':['wall'],
  'L-07':['spleen','thyroiditis'],'L-08':['alveoli'],'L-09':['spleen'],
  'E-01':['alveoli'],'E-02':['kidney','thyroid'],'E-03':['mucosa','small'],'E-05':['skin','esophagus'],
  'E-06':['skin'],'E-07':['bladder'],'E-08':['mucosa','wall'],'E-09':['uterus','stomach'],'E-10':['pancreas'],'E-11':['thyroid','pancreas'],
  'T-01':['mucosa'],'T-02':['skin'],'T-03':['skin'],'T-04':['breast'],'T-09':['wall'],
  'M-01':['wall','myoma'],'M-04':['cortex','cerebellum'],'M-05':['cortex','gbm'],'M-07':['wall'],
  'S-01':['wall','mucosa'],'S-02':['mucosa'],'S-05':['colon'],'S-06':['wall'],
  'H-01':['mucosa'],'H-02':['mucosa','small'],'H-03':['mucosa'],'H-04':['liver'],'H-09':['skin'],
  'I-01':['bph','goiter'],'I-06':['pancreatitis'],'I-07':['thyroiditis','prostatitis','esophagitis'],'I-10':['thyroiditis'],
  'P-01':['mucosa','adenoma','coad'],'P-02':['mucosa','adenoma'],'P-03':['coad','brca'],'P-04':['coad','stad','prad'],
  'P-05':['thca'],'P-06':['ccrcc'],'P-07':['myoma'],'P-08':['ccrcc'],'P-09':['esca'],'P-11':['brca'],
}
const extra:Record<string,string[]>={
  'C-10':['sem'],'C-12':['alc','iron'],'C-08':['ck'],'E-04':['sem'],'E-07':['pap'],'L-02':['alc'],'L-05':['ret'],
  'H-02':['alc','pas'],'I-05':['congo','iron'],'I-10':['if'],'T-03':['ret','9'],'TH-01':['sem'],
  'BR-01':['her','fish'],'BR-02':['her','fish'],'HPB-01':['ret'],'HPB-02':['iron'],'HPB-03':['9','ret'],
  'GI-04':['alc'],'GI-05':['pas'],'GI-07':['congo'],'GYN-02':['ihc'],'SK-03':['if'],'GU-05':['pap'],
}
const byExample:Record<string,string>={
  'C-04':'pancreas','C-05':'pancreas','C-10':'small-intestine','L-02':'large-intestine','L-03':'mouth','L-05':'aorta',
  'L-07':'lymph-node','L-09':'thymus','E-01':'lung','E-04':'trachea','E-05':'skin','E-08':'large-intestine',
  'E-10':'pancreas','E-11':'thyroid','T-04':'omentum','T-05':'knee','T-06':'pelvis','T-07':'sternum','T-08':'sternum',
  'T-09':'aorta','M-01':'large-intestine','M-03':'heart','M-04':'brain','M-05':'brain','M-07':'bowel',
  'HEM-03':'sternum','HEM-06':'palatine-tonsil','MSK-03':'omentum','V-01':'lung','V-02':'aorta','V-03':'heart','V-05':'aorta',
}
// Cross-reference distinct teaching units where an aligned specimen does not exist.
const compareWith:Record<string,string[]>={
  'L-06':['L-07','L-08','L-10','HEM-02'],'M-02':['NM-02','M-01','M-03'],'M-06':['NM-01','M-07'],
  'S-03':['S-02','S-05'],'S-04':['S-01','S-02','P-11'],'I-02':['I-03','V-04'],'I-03':['I-04','C-06'],
  'I-04':['I-03','V-03'],'I-08':['I-07','L-08'],'I-09':['L-04','T-03'],'I-11':['H-06','I-06','I-08'],
  'I-12':['C-12','H-05'],'I-13':['GYN-07','GYN-08'],'V-04':['I-02','I-04','GU-02'],
  'P-10':['P-03','P-11','HEM-01'],'ENT-07':['SK-01','T-05'],'AND-05':['E-05','T-09'],
  'GYN-06':['E-05','SK-01'],'EN-05':['EN-04','P-06'],'MSK-04':['M-02','T-09','P-07'],
  'NM-01':['M-06','M-07','P-07'],'NM-02':['M-02','NM-01'],
}
export type RelatedEntry={path:string;name:string;detail:string;image:string}
export function related(topic:string,topics:Topic[]){
  const results:RelatedEntry[]=[]
  const add=(path:string,name:string,detail:string,image:string)=>{
    if(!results.some(r=>r.path===path))results.push({path,name,detail,image})
  }
  if(isOrgan(topic)||topic==='GI-01'||topic==='GI-02'){
    const file=topic==='GI-01'?'colon-normal-cutaway':topic==='GI-02'?'colon-adenoma-3d':topic+'-3d'
    add('cut/'+topic,'3D 조직 절단','모형과 모의 슬라이드 · 같은 위치 보기','./specimens/'+file+'.webp')
  }
  if(['GI-01','GI-02','GI-03','GI-11','L-01','L-02','E-03','E-08','S-01','S-02','H-01'].includes(topic))
    add('anatomy/series/colon','대장샘 · 연속 절편','10× / 40× 촬영과 샘 재구성','./specimens/seq-c1-19-s.webp')
  if(['HPB-06','HPB-07','L-03','E-10','S-01','S-02'].includes(topic))
    add('anatomy/series/pancreas','췌장 · 연속 절편','10× / 40× 촬영과 절편 배열','./specimens/seq-p1-22-s.webp')
  const smear:Record<string,string>={'L-06':'neutrophil','L-07':'lymphocyte','L-08':'monocyte','L-09':'basophil','L-10':'platelet','HEM-01':'lymphocyte','HEM-02':'ig','HEM-03':'erythroblast','I-06':'eosinophil'}
  if(smear[topic])add('blood/'+smear[topic]+'/model','혈액도말 · 사진과 3D','8개 군 320장 · 형태와 단면','./specimens/smear-'+smear[topic]+'.webp')
  if(smear[topic]||topic==='T-08')
    add('marrow','골수도말 · 백혈병','23개 시야 · 성숙 단계와 판독 차이','./specimens/bm-myeloid-0.jpg')
  const em=emFor(topic)
  if(em){
    const [key,name,,line]=cellField(em.split('/')[2])
    add(em,name,'FIB-SEM · '+line+' · 단면과 3D','./specimens/em-'+key+'.webp')
  }
  const organ=near[topic]??topic
  const same=(id:string)=>id===topic||id===organ
  const gross=organs3d.filter(o=>same(o.topic)||o.id===byExample[topic])
  for(const o of gross)add('anatomy/'+o.id,o.name,'장기 해부 · '+o.parts.length+'개 구조',poster(o.id))
  if(['TH-01','TH-02','TH-03','TH-04','TH-05','TH-06','CV-03'].includes(topic))add('anatomy/volume/chest','흉부 CT','연속 단면 · 폐와 종격동','./specimens/study-chest.webp')
  if(organ==='CNS-01')add('anatomy/volume/brain','기증 뇌 HiP-CT','연속 단면 · 다평면 재구성','./specimens/study-brain.webp')
  if(['HEM-01','HEM-06','L-07','L-09','H-07','H-08','H-10','C-11'].includes(topic))
    add('panel','림프종 · 염색 대조','같은 증례의 H&E, IHC, EBER ISH','./specimens/lymph-he-thumb.webp')
  if(['HEM-02','HEM-03','L-07','L-08','L-09','L-10','T-08','H-12','I-06'].includes(topic))
    add('L-06','과립구 · 도말 비교','실제 혈액 도말 · 과립구 모형','./specimens/card-neutrophil.webp')
  const slides=examples[topic]??scanKeys.filter(id=>topic===scanTopic(id))
  const notes=readings.filter(r=>slides.includes(r.key))
  for(const key of [...slides].sort((a,b)=>Number(b==='mucosa'||b==='alveoli')-Number(a==='mucosa'||a==='alveoli'))){
    add('slide/'+key,slideName(key),'H&E 전장 · '+kind(key),'./wsi/'+key+'/0/0/0.webp')
  }
  for(const r of notes)add('atlas/read/'+r.key,r.title,'소견 비교 · 감별과 분자검사','./wsi/'+r.key+'/0/0/0.webp')
  for(const study of studies)if(study.topic===topic||notes.some(n=>n.key===study.reading))
    add('atlas/stain/'+study.id,study.title,'염색 비교 · '+study.sub,'./specimens/assay-'+study.id+'.webp')
  for(const [id,title,,,code] of stains)if(code===topic||extra[topic]?.includes(id))
    add('atlas/stain/'+id,title,'실제 사진 · 염색과 판독','./specimens/card-'+id+'.webp')
  const diagrams=units.filter(u=>isOrgan(topic)||topic==='GI-01'?diagramTopic(u)===topic:gross.some(o=>o.id===u.organ))
  if(topic==='GU-01')diagrams.sort((a,b)=>Number(b.key.endsWith('corpuscle'))-Number(a.key.endsWith('corpuscle')))
  if(topic==='HPB-07')diagrams.sort((a,b)=>Number(b.key.includes('islets'))-Number(a.key.includes('islets')))
  for(const u of diagrams)add('anatomy/unit/'+u.key,u.ko,'조직 도해 · '+u.parts.length+'개 구조','./specimens/guide-'+u.key+'.webp')
  const others=compareWith[topic]
  if(others){
    const models=modelList(topics)
    for(const id of others){
      const model=models.find(m=>m.id===id),unit=topics.find(t=>t.id===id)
      if(unit)add(id,unit.name,id+' · 관련 구조',model?.poster??'./specimens/card-'+id+'.webp')
    }
  }
  return results
}
