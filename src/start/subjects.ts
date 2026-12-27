// Build-time join. The browser only reads a small name index on the home
// screen, then a deduplicated set of links when a subject is actually opened.
import type {Topic} from '../catalog.ts'
import {organs as decks,fields,photo} from '../caseCatalog.ts'
import {organs} from './shelfData.ts'
import {related} from '../related.ts'
import {isOrgan} from '../atlasCatalog.ts'
import {hasVolume} from '../practical.ts'
import {studies} from '../foundations.ts'
import {branches} from '../marrow/names.ts'
import type {Label} from '../marrow/source.ts'
import {courses} from '../tour/courses.ts'
import type {Row} from './menu.ts'

export type Subject={key:string;name:string;tab:string;group:string;aliases:string}
export type Link={title:string;path:string;picture?:string}
export type Collection={groups:[string,number[]][];see:string[]}
export type Directory={links:Link[];pages:Record<string,Collection>}
type Spec=Subject&{ids:string[];blood?:string}

// The slide shelf has 18 organs. Include all other dissection sites, even
// where no human whole slide is available. Site codes, not substrings such
// as 위 or 간, establish ownership of cases and scans.
const sites:Record<string,string>={
  colon:'GI-01 GI-02 GI-03 GI-10 GI-11',stomach:'GI-05 GI-06',small:'GI-07 GI-08',
  liver:'HPB-01 HPB-02 HPB-03',pancreas:'HPB-06 HPB-07',lung:'TH-03 TH-04 TH-01 TH-02',
  kidney:'GU-01 GU-02 GU-03',uterus:'GYN-02 GYN-03',breast:'BR-01 BR-02 BR-03',
  skin:'SK-01 SK-02 SK-03 SK-04',cortex:'CNS-01 CNS-05',
  heart:'CV-03 CV-04 CV-05',eye:'EYE-01 EYE-02 EYE-03 EYE-04 EYE-05'
}
const synonyms:Record<string,string>={
  kidney:'콩팥|renal',colon:'결장|colon|colorectal|large intestine',stomach:'위장|gastric',small:'작은창자|small intestine',
  thyroid:'갑상선',prostate:'전립선',pancreas:'이자|pancreatic',lung:'허파|pulmonary',liver:'간장|hepatic',
  cortex:'뇌|brain|cerebral',breast:'유선|mammary',uterus:'자궁체부|endometrium',bladder:'오줌보',
  'L-02':'배상세포', 'L-06':'과립백혈구|granulocyte', 'HEM-01':'임파절', 'C-06':'사립체|mitochondria',
  'L-08':'대식세포|macrophage', 'L-07':'형질세포|plasma cell', 'L-10':'적혈구|erythrocyte|RBC'
}
const blood:Record<string,[string,string,string]>={
  neutrophil:['호중구','L-06','중성구|neutrophilic'],
  eosinophil:['호산구','L-06','호산성구|eosinophilic'],
  basophil:['호염기구','L-06','호염기성구|basophilic'],
  ig:['미성숙 과립구','L-06','immature granulocytes'],
  lymphocyte:['림프구','L-07','lymphocyte'],monocyte:['단핵구','L-08','monocyte'],
  erythroblast:['적혈모구','L-10','erythroblast'],platelet:['혈소판','L-10','thrombocyte']
}
// Match the marrow dictionary's lineage, not the staining adjective
// (a basophilic erythroblast belongs to the erythroid series).
const lineage=(anchor:Label)=>branches.find(b=>b.types.includes(anchor))!.types
const neutrophils=lineage('segmented_neutrophil')
const eosinophils=lineage('segmented_eosinophil')
const basophils=lineage('segmented_basophil')
const cells:Record<string,readonly string[]>={
  neutrophil:neutrophils.filter(t=>t.includes('neutrophil')),eosinophil:eosinophils,basophil:basophils,
  ig:[...neutrophils,...eosinophils,...basophils].filter(t=>/myelocytic|myeloid|myelocyte|_band$/.test(t)),
  lymphocyte:lineage('lymphocyte'),monocyte:lineage('monocyte'),
  erythroblast:lineage('proerythroblast'),platelet:lineage('thrombocyte')
}
const proteins:Record<string,string>={
  colon:'1JPW 4OBE 6GOD 1TUP',stomach:'1N8Z 1T46',lung:'3NJP 1M17 4OBE 6GOD',breast:'1N8Z 1TUP',
  pancreas:'4OBE 6GOD 1TUP',kidney:'1LM8',cortex:'3INM',thyroid:'1UWH',skin:'1UWH',prostate:'1T5Z',
  'HEM-03':'2HYY 2GQG','L-06':'2HYY 2GQG','C-11':'1TUP','P-01':'1TUP','I-03':'1TUP','H-10':'3INM 4OBE 1N8Z 2HYY'
}
const examples:Record<string,string>={
  colon:'L-01 L-02 E-03 E-08 M-07',small:'L-01 L-02 E-03 C-10',stomach:'E-09 L-03',liver:'H-04 H-05',
  breast:'E-06 T-04 H-07',kidney:'E-02 H-02 H-09 C-06',pancreas:'L-03 E-10 E-11',lung:'E-01 E-04 L-08',
  thyroid:'E-02 E-11',heart:'M-03',bladder:'E-07',uterus:'M-01 E-09',skin:'E-05 T-02',
  spleen:'T-08 L-07',cerebellum:'M-04 M-05',cortex:'M-04 M-05',esophagus:'E-05 L-02',
  'HEM-02':'T-08 L-06 L-07 L-08 L-10 H-12','HEM-03':'T-08 H-12 L-06 L-07 L-10',
  'L-06':'HEM-02 HEM-03 I-06','L-02':'H-02 H-03 E-03','L-01':'E-03 C-10',
  'C-01':'C-02 C-03 C-04 C-05 C-06 C-07 C-08 C-09 C-10 C-11 C-12',
  'C-06':'C-01 I-02 I-03','C-05':'C-04 C-07 L-03','C-11':'C-02 P-01',
  'C-07':'C-05 C-12','C-04':'C-05 L-03','C-08':'C-09 C-10','C-09':'C-08 E-03',
  'C-10':'L-01 E-04','C-12':'T-04 H-05','T-08':'L-06 L-07 L-08 L-10 HEM-03'
}
const words=(text?:string)=>text?.split(' ')??[]
function list(topics:Topic[]){
  const all:Spec[]=[]
  const used=new Set<string>()
  function append(key:string,name:string,ids:string[],tab:string,group:string,alias='',family?:string){
    const names=ids.map(id=>{
      const t=topics.find(t=>t.id===id)
      if(!t)throw Error('Missing topic '+id)
      if(!family)used.add(id)
      return [t.name,t.english].join('|')
    })
    all.push({key,name,ids,tab,group,blood:family,aliases:[key,alias,synonyms[key],...ids,...names].filter(Boolean).join('|')})
  }
  for(const organ of organs)append(organ.key,organ.name,words(sites[organ.key]??organ.model),'장기','전장 표본 보유')
  for(const t of topics)if(!used.has(t.id)){
    if(t.id==='CV-03'){append('heart','심장',words(sites.heart),'장기',t.group);continue}
    if(t.id==='EYE-01'){append('eye','눈',words(sites.eye),'장기',t.group);continue}
    const tab=isOrgan(t.id)?'장기':/^[LC]-/.test(t.id)?'세포':/^[ETM]-/.test(t.id)?'조직':'병리·검사'
    const group=t.id.startsWith('C-')?'세포 구조 · 소기관':t.id.startsWith('L-')?'대표 세포':t.group
    append(t.id,t.name,[t.id],tab,group)
  }
  for(const [family,[name,id,alias]] of Object.entries(blood))append(family,name,[id],'세포','혈액 세포',alias,family)
  return all
}
// Cross-references between sites, cell morphology and tests. Explicit paths
// avoid false matches between similar names and unrelated clinical material.
const crossReferences:Record<string,string>={
  'HEM-01':'atlas/cases/node-mmr atlas/hem/pbc-lymphocyte',
  'HEM-02':'blood/practice',
  'HEM-03':'marrow/practice',
  'L-02':'atlas/stain/barrett atlas/cases/metaplasia',
  'L-08':'atlas/cases/mastitis',
  'L-06':'blood/practice marrow/practice',
  'L-03':'anatomy/tissue/acinus',
  'L-10':'marrow/practice',
  'E-02':'anatomy/tissue/tubule',
  'E-08':'anatomy/crypt/straight anatomy/crypt/twist',
  'E-10':'anatomy/tissue/acinus',
  'E-11':'anatomy/tissue/acinus/stains',
  'T-03':'atlas/stain/liver',
  'M-07':'anatomy/plexus/donor',
  'S-04':'atlas/cases/sampling atlas/cases/sampling-two',
  'H-02':'atlas/stain/membrane',
  'H-03':'atlas/stain/mucin',
  'H-04':'atlas/stain/liver',
  'H-07':'atlas/stain/receptor atlas/stain/lobular',
  'H-08':'atlas/stain/pulmonary',
  'H-09':'atlas/stain/crescent atlas/stain/membrane',
  'H-10':'atlas/cases/her2-blocks atlas/cases/alk-rna',
  'H-11':'anatomy/barrier atlas/stain/membrane',
  'H-12':'blood/practice marrow/practice',
  'I-01':'atlas/cases/atrophy atlas/cases/metaplasia',
  'I-05':'anatomy/cell/19',
  'I-06':'anatomy/crypt/cryptitis anatomy/crypt/abscess',
  'I-07':'atlas/cases/gastritis',
  'I-08':'atlas/cases/mastitis',
  'I-10':'atlas/stain/crescent',
  'I-11':'atlas/stain/pas2',
  'I-12':'slide/liver atlas/stain/iron',
  'V-05':'cut/CV-01',
  'P-01':'atlas/cases/reactive',
  'P-02':'atlas/cases/dysplasia',
  'P-03':'atlas/cases/capsule atlas/cases/invasion',
  'P-04':'atlas/cases/branching slide/bph',
  'P-05':'atlas/cases/papillary atlas/cases/papillae',
  'P-06':'atlas/cases/clear',
  'P-08':'atlas/cases/oncocytic atlas/stain/mucin',
  'P-09':'atlas/stain/pulmonary',
  'P-10':'atlas/cases/vessels atlas/cases/node-mmr',
  'P-11':'atlas/cases/sampling-three',
}
const headings=['전장 슬라이드','병변 사진 비교','도말 사진','분류 연습','3D 세포','3D 조직 절단','실제 영상·단면','해부·정밀 모형','조직 도해','정상과 병변','염색·검사','증례 비교','검사 판독','분자기전','골수 증례','골수 소견','실습 따라 하기','기초·상세 실습','함께 볼 자료']
function category(row:Row){
  if(row.id==='slides')return '전장 슬라이드'
  if(row.id==='pairs')return row.group!
  if(row.id==='mol')return '분자기전'
  if(row.id==='hem')return row.group==='말초혈액'?'도말 사진':row.group!
  if(row.id==='stain')return '염색·검사'
  if(row.id==='lab')return '기초·상세 실습'
  if(row.group==='혈액도말')return '3D 세포'
  if(row.group==='조직 도해'||row.group==='실제 영상·단면')return row.group
  return '해부·정밀 모형'
}

export function buildSubjects(topics:Topic[],rows:Row[]){
  const specs=list(topics),links:Link[]=[],pages:Directory['pages']={}
  const byPath=new Map(rows.map(r=>[r.path,r]))
  const byLink=new Map<string,number>()
  const byKey=new Map(rows.map(r=>[r.key,r]))
  const labs=rows.filter(r=>r.id==='lab')
  for(const {key,name,ids,tab,blood:family} of specs){
    const records=new Map<string,number[]>(),seen=new Set<string>()
    function add(group:string,path:string,title:string,picture?:string){
      if(seen.has(path))return
      seen.add(path)
      const identity=path+'|'+title
      if(!byLink.has(identity))byLink.set(identity,links.push({path,title,picture})-1)
      if(!records.has(group))records.set(group,[])
      records.get(group)!.push(byLink.get(identity)!)
    }
    function use(row:Row,group=category(row)){
      const title=row.title.startsWith(name+' · ')?row.title.slice(name.length+3):row.title
      add(group,row.path,row.id==='slides'?row.type+' · '+row.title:title,row.poster)
    }
    for(const id of ids){
      const lab=labs.find(r=>r.path===id)!
      if(isOrgan(id)||id==='GI-01'){
        const pic=id==='GI-01'?'./specimens/colon-normal-cutaway.webp':
          id==='TH-03'||id==='GU-01'?'./specimens/'+id+'-section.webp':
          lab.poster?.includes('sculpt')?'./specimens/'+id+'-3d.webp':lab.poster
        add('3D 조직 절단','cut/'+id,lab.title,pic)
      }
      if(id in studies&&hasVolume(id as keyof typeof studies)){
        const model=byPath.get('volume/'+id)
        add(tab==='세포'?'3D 세포':'해부·정밀 모형','volume/'+id,model?.title??lab.title,model?.poster??lab.poster)
      }
      use(lab,['C-01','C-02','C-03','L-01','L-02','E-03'].includes(id)?'3D 세포':'기초·상세 실습')
    }
    const families=family?[family]:Object.keys(blood).filter(f=>ids.includes(blood[f][1])||['HEM-02','HEM-03','T-08'].includes(key))
    for(const f of families){
      use(byKey.get('hem-pbc-'+f)!)
      use(byKey.get('models-blood-'+f)!)
    }
    for(const row of rows){
      if(row.id==='hem'&&row.group!=='말초혈액'){
        const code=row.key.slice(4)
        if(key==='HEM-03'||key==='T-08'||row.group==='골수 소견'&&families.some(f=>cells[f].includes(code))||
          row.group==='골수 증례'&&families.some(f=>f==='lymphocyte'?/all|mpal/.test(code):f==='monocyte'?/amml|amol/.test(code):blood[f][1]==='L-06'&&/cml|aml|apl/.test(code)))use(row)
      }
      if(row.topic===key&&(row.id==='slides'||row.id==='pairs'))use(row)
      if(row.topic&&ids.includes(row.topic)&&row.id==='models'&&row.group!=='모의 절단'&&row.group!=='혈액도말')use(row)
      if(row.id==='stain'&&(row.title.startsWith(name+' · ')||key==='pancreas'&&row.key==='core'))use(row)
    }
    for(const id of ids)for(const entry of related(id,topics)){
      if(entry.path.startsWith('cut/')||entry.path.startsWith('blood/')||seen.has(entry.path))continue
      const match=byPath.get(entry.path)
      // A neighbouring organ used by the legacy lesson is a reference,
      // never a whole slide from the selected anatomical site.
      if(match){
        if(tab==='장기'&&['slides','pairs'].includes(match.id)&&match.topic!==key)continue
        if(match.id==='lab'||match.topic&&tab==='장기'&&!ids.includes(match.topic)&&match.id==='models')use(match,'함께 볼 자료')
        else use(match)
      }else add('함께 볼 자료',entry.path,entry.name,entry.image)
    }
    for(const code of words(proteins[key]))use(byKey.get('mol-'+code)!)
    for(const t of courses){
      if(t.id===key||key==='colon'&&t.id==='plexus'||t.id==='blood'&&families.length)
        add('실습 따라 하기','start/guide/'+t.id,t.topic)
    }
    const deck=decks.findIndex(([, ,organ])=>organ===key)
    if(deck>=0){
      const start=deck*4
      add('병변 사진 비교','cases/'+decks[deck][0],fields[start][0]+' 외 병변 3종',photo(start+1).url)
    }
    for(const path of words(crossReferences[key])){
      if(path==='blood/practice')add('분류 연습',path,'말초혈액 도말 · 16문항')
      else if(path==='marrow/practice')add('분류 연습',path,'골수 도말 · 12문항')
      else if(path==='cut/CV-01')add('3D 조직 절단',path,byPath.get('CV-01')!.title,'./specimens/CV-01-3d.webp')
      else use(byPath.get(path)!)
    }
    const see=new Set(words(examples[key]))
    for(const [owner,others] of Object.entries(examples)){
      if(words(others).includes(key))see.add(owner)
    }
    if(family)see.add(ids[0])
    else if(ids[0].startsWith('L-'))families.forEach(f=>see.add(f))
    const order=tab==='세포'?['도말 사진','3D 세포','실제 영상·단면','기초·상세 실습',...headings]:headings
    const groups=[...records.entries()].sort(([a],[b])=>order.indexOf(a)-order.indexOf(b))
    pages[key]={groups,see:[...see]}
  }
  const index=specs.map(({ids,blood,...subject})=>subject)
  const lookup=Object.fromEntries(specs.filter(s=>!s.blood).flatMap(s=>s.ids.map(id=>[id,s.key])))
  return {index,lookup,data:{links,pages}}
}
