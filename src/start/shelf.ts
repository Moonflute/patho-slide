// Resolve labels from the teaching materials while building the index.
import {pairFor,type ScanKey} from '../wsi.ts'
import {tissueFor} from '../sections/directory.ts'
import {forScan} from '../human/route.ts'
import {groups,organName,readingFor} from '../studio/slideIndex.ts'
import {kind,slidesFor,slideName,scanTopic,scanKeys} from '../studio/optics.ts'
import {caseEntry} from '../cases/topics.ts'
import {readings} from '../reading.ts'
import {studies} from '../clinical/directory.ts'
import {comparisons} from '../cases/directory.ts'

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
