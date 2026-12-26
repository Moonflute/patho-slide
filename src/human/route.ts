import type {ScanKey} from '../wsi.ts'
import {pairFor} from '../wsi.ts'

const links:Partial<Record<ScanKey,string>>={
  stomach:'stomach',thyroid:'thyroid',esophagus:'esophagus',colon:'large-intestine',small:'small-intestine',liver:'liver',kidney:'kidney',lung:'lung',breast:'mammary-gland',
  cortex:'brain',cerebellum:'brain',skin:'skin',pancreas:'pancreas',prostate:'prostate',bladder:'urinary-bladder',
  ovary:'ovary',uterus:'uterus',spleen:'spleen'
}
export const forScan=(key:ScanKey)=>key==='luad'||key==='alveoli'?'lung-ct':links[pairFor(key).first]
export const hasUnit=(id:string)=>['large-intestine','small-intestine','liver','pancreas','mouth','skin','placenta-full-term',
  'spleen','kidney','thymus','prostate','lung','lung-ct'].includes(id)
export const grossTitle='장기 해부 아틀라스'
export const humanPath=()=>location.hash.startsWith('#anatomy/')?location.hash.slice(9):
  /^#(?:panel|marrow|blood)(?:$|\/)/.test(location.hash)?location.hash.slice(1):''
