// Keep only the fields used by the slide filters, the subject index and
// cut-to-specimen links. Clinical and photo data belongs to its own page.
import type {ScanKey} from '../wsi.ts'
import {forScan} from '../human/route.ts'
import {groups,organName} from '../studio/slideIndex.ts'
import {slidesFor,slideName,scanTopic,scanKeys} from '../studio/optics.ts'
import {readings} from '../reading.ts'
import {comparisons} from '../cases/directory.ts'

const names:Partial<Record<ScanKey,string>>={esophagus:'식도',cerebellum:'소뇌',lung:'폐'}
export const organs=groups.map(key=>{
  const normal=key==='colon'?'mucosa':key
  return {key,list:slidesFor(key),normal,normalTitle:slideName(normal),name:names[key]??organName(key),
    gross:forScan(key),model:scanTopic(key)}
})
export const sampleCount=scanKeys.length
export const readingCount=readings.length
export const caseCount=comparisons.length
