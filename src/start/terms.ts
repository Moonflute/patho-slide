import {normalize} from '../normalize.ts'
import type {Topic} from '../catalog.ts'
import type {Subject} from './subjects.ts'
import {chapterPath,entryPath,type Outline} from './outline.ts'

// Related terms open the most specific available topic. They are not
// additional diagnoses or claims that a matching WSI is available.
const aliases:Record<string,string>={
  CV:'심혈관|심장혈관|cardiovascular',
  HEM:'혈액병리|조혈계|림프계|hematopathology',
  TH:'호흡기|흉부병리|respiratory',
  ENT:'두경부|이비인후과|head and neck',
  GI:'소화기|소화기병리|위장관|gastrointestinal',
  HPB:'간담췌|간담도|hepatobiliary',
  GU:'비뇨기|비뇨기계|비뇨병리|요로계|urinary',
  GYN:'부인과|부인병리|gynecologic',AND:'남성생식계',
  MSK:'근골격계|골연부|musculoskeletal',CNS:'신경병리|central nervous system',
  'GI-01':'결장 점막','GI-02':'대장 용종|대장 폴립|대장 종양|colorectal polyps',
  'GI-03':'대장염|염증성 장질환|IBD|colitis',
  'GU-01':'glomerular','GU-02':'세뇨관|신세관|신장 간질|tubule',
  'BR-01':'TDLU','BR-02':'유관 병변|소엽 병변','HPB-07':'내분비 췌장|랑게르한스섬|췌장섬',
  'TH-03':'허파꽈리|alveoli','ENT-03':'타액선|salivary gland',
  'H-01':'H&E|HE|hematoxylin and eosin','H-07':'IHC|면역염색','H-09':'면역형광 검사',
  injury:'세포 손상',inflammation:'조직 수복',infection:'감염병리',P:'종양병리|neoplasia'
}
export type Term=[label:string,path:string,words:string[]]
export function buildTerms(outline:Outline,index:Subject[],topics:Topic[]){
  const terms:Term[]=[]
  const byId=new Map(topics.map(t=>[t.id,t]))
  const add=(key:string,label:string,path:string,name:string,...other:string[])=>{
    terms.push([label,path,[...new Set([name,...other,...(aliases[key]?.split('|')??[])].filter(Boolean).map(normalize))]])
  }
  for(const part of outline)for(const chapter of part.chapters)for(const unit of chapter.units){
    if(unit.entries.length<2)continue
    for(const entry of unit.entries){
      const {id,name}=entry,source=byId.get(id)!
      add(id,name.startsWith(unit.name)?name:unit.name+' · '+name,entryPath(unit,entry),
        name,id,unit.name+' '+name,...(source.name===unit.name?[]:[source.name,source.english]))
    }
  }
  for(const s of index)add(s.key,s.name,'start/topic/'+s.key,s.name,...s.aliases.split('|'))
  for(const part of outline){
    add(part.key,part.title+' 목차',chapterPath(part),part.title,part.short)
    for(const chapter of part.chapters)add(chapter.key,chapter.title+' 목차',chapterPath(part,chapter),chapter.title)
  }
  add('','전장 슬라이드','start/slides','전장 슬라이드','WSI','whole slide imaging')
  add('','3D 조직 절단','start/cuts','3D 조직 절단','모의 절편','모의 절단')
  add('','3D 모델 전체','start/models','3D 모델','3D 모형','3D')
  add('','해부 아틀라스','anatomy/list','해부 아틀라스','해부학','해부','anatomy')
  add('','조직 도해','anatomy/units','조직 도해','HRA 도해')
  add('','세포 전자현미경','anatomy/cells','세포 전자현미경','세포 EM','FIB-SEM')
  add('','소견·증례 비교','start/pairs','소견·증례 비교','비교 목록')
  add('','정상과 병변','start/pairs/read','정상과 병변','소견 비교')
  add('','증례 비교','start/pairs/cases','증례 비교')
  add('','검사 판독','start/pairs/lab','검사 판독')
  add('','디지털병리·AI','start/digital','디지털병리·AI','디지털병리','digital pathology')
  return terms
}

export function matchTerms(terms:Term[],query:string){
  const q=normalize(query)
  if(!q||['ai','mil','cnn'].includes(q))return []
  const code=/^[a-z]+\d+$/i.test(q)
  const found=[]
  for(const [label,path,words] of terms){
    const rank=words[0]===q?0:words.includes(q)?1:words.some(t=>t.startsWith(q))?2:
      q.length>1&&words.some(t=>t.includes(q))?3:4
    if(rank<4)found.push({label,path,rank,exact:rank<=1&&!code})
  }
  return found.sort((a,b)=>a.rank-b.rank).slice(0,6)
}
