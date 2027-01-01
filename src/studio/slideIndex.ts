import {normalizeSlide} from '../normalize.ts'
import {readings} from '../reading.ts'
import {scans,pairFor,type ScanKey} from '../wsi.ts'
import {scanKeys,slideName,scanNumber,kind,scanTopic,stainFor} from './optics.ts'

export const groupNames:Partial<Record<ScanKey,string>>={colon:'대장',stomach:'위',small:'소장',kidney:'신장',cortex:'대뇌',skin:'피부',pancreas:'췌장',thyroid:'갑상샘',prostate:'전립샘',uterus:'자궁',breast:'유방'}
export const groups=scanKeys.filter(k=>pairFor(k).first===k)
export function organName(key:ScanKey){const k=pairFor(key).first;return groupNames[k]??scans[k].name}
export const readingFor=(key:ScanKey)=>readings.find(r=>r.key===key)??readings.find(r=>r.key===pairFor(key).other)

export const recommended:ScanKey[]=['mucosa','adenoma','coad','wall','colon']
export const groupSort=['정상 참고','염증','양성','악성']
const english:Partial<Record<ScanKey,string>>={colon:'colon',stomach:'stomach',small:'small intestine ileum',liver:'liver',kidney:'kidney renal',lung:'lung',breast:'breast',cortex:'cerebral cortex',skin:'skin',thyroid:'thyroid',pancreas:'pancreas',prostate:'prostate',bladder:'bladder',ovary:'ovary',uterus:'uterus',esophagus:'esophagus',cerebellum:'cerebellum',spleen:'spleen'}
export const slideTerms=new Map(scanKeys.map(k=>[k,normalizeSlide([scans[k].name,readings.find(r=>r.key===k)?.topic??scanTopic(k),english[pairFor(k).first],slideName(k),k,organName(k),kind(k),stainFor(k),'PS'+scanNumber(k),...readings.filter(r=>r.key===k).flatMap(r=>[r.title,r.english])].join(' '))]))
export const matchRows=(group:string,filter:string,query:string,stars:ScanKey[])=>scanKeys.filter(k=>
  (!group||pairFor(k).first===group)&&(!filter||(filter==='star'?stars.includes(k):kind(k)===filter))&&slideTerms.get(k)!.includes(normalizeSlide(query)))
