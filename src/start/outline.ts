import type {Topic} from '../catalog.ts'
import type {Subject} from './subjects.ts'

// One hierarchy for the home directory, dictionary, breadcrumbs and topic
// neighbours. Chapter numbers are cross-references, not a claim of coverage.
export type Entry={id:string;name:string}
export type Unit={key:string;name:string;entries:Entry[]}
export type Chapter={key:string;title:string;source:string;units:Unit[]}
export type Division={key:string;title:string;short:string;chapters:Chapter[];count:number}
export type Outline=Division[]
type Group=[key:string,title:string,source:string,ids?:string]
type Part=[string,string,string,Group[]]
const detailNames:Record<string,string>={
  'GI-01':'대장 점막','GI-02':'대장 용종·종양','SK-01':'표피·진피·피하조직'
}
const structure:Part[]=[
  ['cell','세포와 세포소기관','세포',[
    ['C','세포 구조와 기능','Wheater 조직학 1–2장 · Robbins 1장'],
    ['L','대표 세포','Wheater 조직학 3–7장 · Robbins 13–14장']
  ]],
  ['tissue','기본 조직과 입체 구조','기본 조직',[
    ['E','상피와 샘','Wheater 조직학 5장'],
    ['T','결합조직과 특수 결합조직','Wheater 조직학 3–4, 8, 10장'],
    ['M','근육과 신경조직','Wheater 조직학 6–7장']
  ]],
  ['technique','표본 제작과 검사','표본·염색',[
    ['S','검체 처리와 절편','Diagnostic Pathology 1절'],
    ['stain','조직화학과 특수염색','Wheater 병리학 부록 1 · Diagnostic Pathology 1절','H-01 H-02 H-03 H-04 H-05 H-06'],
    ['test','면역염색과 분자검사','Diagnostic Pathology 1절 · Robbins 5–7장','H-07 H-08 H-09 H-10'],
    ['micro','전자현미경과 도말','Diagnostic Pathology 1, 6절','H-11 H-12']
  ]],
  ['general','병리 총론','병리 총론',[
    ['injury','세포 적응과 손상','Robbins 1–2장','I-01 I-02 I-03 I-04 I-05'],
    ['inflammation','염증과 수복','Robbins 3장','I-06 I-07 I-08 I-09'],
    ['V','혈류 장애와 혈관 병변','Robbins 4, 11장'],
    ['cause','유전·환경·영양과 질병','Robbins 5, 9장','I-12'],
    ['immune','면역매개 손상','Robbins 6장','I-10'],
    ['P','종양과 형태 판독','Robbins 7장 · Wheater 병리학 6–7장'],
    ['infection','감염병','Robbins 8장','I-11'],
    ['childhood','발달과 소아 질환','Robbins 10장','I-13']
  ]],
  ['systems','장기별 병리','장기별 병리',[
    ['CV','혈관·심장','Robbins 11–12장'],
    ['HEM','혈액·골수·림프조직','Robbins 13–14장 · Rosai 37–39장'],
    ['TH','호흡기·흉막·종격동','Robbins 15장 · Rosai 10–12장'],
    ['ENT','두경부·구강·귀','Robbins 16장 · Rosai 4–7장'],
    ['GI','소화관·복막','Robbins 17장 · Rosai 13–18장','GI-04 GI-05 GI-06 GI-07 GI-08 GI-09 GI-01 GI-02 GI-03 GI-10 GI-11 GI-12'],
    ['HPB','간·담도·췌장','Robbins 18–19장 · Rosai 19–22장'],
    ['GU','신장·요로','Robbins 20–21장 · Rosai 23–25장'],
    ['AND','남성 생식기','Robbins 21장 · Rosai 26–28장'],
    ['GYN','여성 생식기·태반','Robbins 22, 10장 · Rosai 30–35장'],
    ['BR','유방','Robbins 23장 · Rosai 36장'],
    ['EN','내분비계','Robbins 24장 · Rosai 8–9, 29, 44장'],
    ['SK','피부·부속기','Robbins 25장 · Rosai 2–3장'],
    ['MSK','뼈·관절·연부조직','Robbins 26장 · Rosai 40–41장'],
    ['NM','말초신경·골격근','Robbins 27장 · Wheater 조직학 6–7장'],
    ['CNS','중추신경계','Robbins 28장 · Rosai 43장'],
    ['EYE','눈·눈 부속기','Robbins 29장 · Rosai 45장']
  ]]
]

export function buildOutline(topics:Topic[],subjects:Subject[],lookup:Record<string,string>):Outline{
  const ids=new Set<string>(), owners=new Set<string>()
  const outline=structure.map(([key,title,short,groups])=>{
    let count=0
    const chapters=groups.map(([code,heading,source,terms])=>{
      const units:Unit[]=[]
      const rows=terms?.split(' ')??topics.filter(t=>t.id.startsWith(code+'-')).map(t=>t.id)
      if(!rows.length)throw Error('Empty chapter '+code)
      for(const id of rows){
        const t=topics.find(row=>row.id===id),s=subjects.find(row=>row.key===lookup[id])
        if(!t||!s||ids.has(id))throw Error('Missing or duplicate topic '+id)
        ids.add(id)
        count++
        let unit=units.find(unit=>unit.key===s.key)
        if(!unit){
          if(owners.has(s.key))throw Error('Multiple primary chapters for '+s.key)
          owners.add(s.key)
          unit={key:s.key,name:s.name,entries:[]}
          units.push(unit)
        }
        unit.entries.push({id,name:detailNames[id]??t.name})
      }
      return {key:code,title:heading,source,units}
    })
    return {key,title,short,chapters,count}
  })
  if(topics.length!==ids.size)throw Error('Unassigned dictionary entries: '+topics.filter(t=>!ids.has(t.id)).map(t=>t.id))
  return outline
}

// Specific members of a cell family are links within that family, not a
// second set of chapters or additional items in the count of 186.
export function locate(outline:Outline,key:string){
  for(const part of outline)for(const chapter of part.chapters){
    const unit=chapter.units.find(u=>u.key===key)
    if(unit)return {part,chapter,unit}
  }
}
export const entryPath=(unit:Unit,entry?:Entry)=>'start/topic/'+unit.key+(entry&&unit.entries.length>1?'/'+entry.id:'')
export const chapterPath=(part:Division,chapter?:Chapter)=>'atlas/index/'+part.key+(chapter?'/'+chapter.key:'')
