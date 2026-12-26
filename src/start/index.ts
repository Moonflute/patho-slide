import {pairFor,type ScanKey} from '../wsi.ts'
import {tissueFor} from '../sections/directory.ts'
import {forScan} from '../human/route.ts'
import {groups,organName,readingFor} from '../studio/slideIndex.ts'
import {kind,slidesFor,slideName,scanTopic,scanKeys} from '../studio/optics.ts'
import {caseEntry} from '../cases/topics.ts'
import {readings} from '../reading.ts'
import {studies} from '../clinical/directory.ts'
import {comparisons} from '../cases/directory.ts'

export const modules={
  slides:['전장 슬라이드 관찰','실제 표본을 확대하고 길이와 면적을 측정합니다.'],
  pairs:['정상과 병변 비교','두 시야를 나란히 놓고 판독 근거를 찾습니다.'],
  models:['3D 해부와 절단','장기와 세포를 돌려 보고 단면을 확인합니다.'],
  stain:['염색·검사','특수염색과 면역염색의 반응 위치와 대조군을 확인합니다.'],
  hem:['혈액·골수','혈액도말의 세포를 구분하고 골수의 성숙 단계를 봅니다.'],
  mol:['분자기전','단백질 구조를 돌리고 신호 전달을 단계별로 따라갑니다.'],
  practice:['판독 연습','표본명을 가리고 소견을 적은 뒤 다시 확인합니다.']
} as const
export type Mode=keyof typeof modules
export const isMode=(s:string):s is Mode=>Object.hasOwn(modules,s)
export const sectionFor=(s:Mode)=>s==='practice'?'slide/practice':'start/'+s
const order:ScanKey[]=['colon','stomach','kidney','breast','thyroid','pancreas','lung','liver','esophagus','small','cortex','cerebellum','skin','prostate','bladder','ovary','uterus','spleen']
const names:Partial<Record<ScanKey,string>>={esophagus:'식도',cerebellum:'소뇌',lung:'폐'}
export const organs=[...new Set([...order,...groups])].map(key=>{
  const list=slidesFor(key),normal=key==='colon'?'mucosa':key
  const lesion=list.filter(k=>kind(k)!=='정상 참고')
  const preferred=key==='colon'?'adenoma':key==='thyroid'?'thyroiditis':pairFor(key).other
  const second=lesion.includes(preferred)?preferred:lesion[0]
  const reading=second&&readingFor(second)
  const study=studies.find(s=>s.topic===scanTopic(key))
  const caseId=caseEntry[key]
  const task=comparisons.find(c=>c.id===caseId)
  return {key,list,normal,second,normalTitle:slideName(normal),name:names[key]??organName(key),
    examples:lesion.map(k=>readings.find(r=>r.key===k)?.title.split(' · ')[0]??slideName(k)),
    gross:forScan(key),tissue:tissueFor(forScan(key))?.id,model:scanTopic(key),caseId,task:task?.title.split(' · ')[1],read:reading?.key,diagnosis:reading?.title.split(' · ')[0],stain:study?.id,stainTitle:study?.title.split(' · ')[1]}
})
export const sampleCount=scanKeys.length
export const readingCount=readings.length
export const caseCount=comparisons.length
export const codes=(x:unknown):x is ScanKey[]=>Array.isArray(x)&&x.length<=scanKeys.length&&x.every(k=>scanKeys.includes(k))&&new Set(x).size===x.length
