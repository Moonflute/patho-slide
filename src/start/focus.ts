import type {Outline} from './outline.ts'
import type {Directory} from './subjects.ts'

// Organ-wide readings are not necessarily relevant to every substructure.
// Only admit selected links when a user picks a narrower book entry.
// Show the gross specimen as anatomical context, without carrying other
// compartments' slides or cases across an organ's subtopics.
const specimens:Record<string,string>={
  breast:'mammary-gland',cortex:'brain',colon:'large-intestine',small:'small-intestine'
}
const pathology:Record<string,string>={
  'GU-01':'slide/kidney anatomy/barrier anatomy/unit/kidney-renal-corpuscle anatomy/unit/kidney-nephron atlas/stain/membrane atlas/stain/crescent atlas/cases/interstitium',
  'GU-02':'slide/kidney anatomy/tissue/tubule anatomy/unit/kidney-nephron anatomy/unit/kidney-*-loop-of-henle anatomy/unit/kidney-*-collecting-duct atlas/cases/interstitium',
  'GU-03':'slide/ccrcc atlas/read/ccrcc atlas/cases/papillary atlas/cases/met atlas/cases/clear atlas/cases/oncocytic atlas/cases/ck7 atlas/cases/lot atlas/cases/sdhb atlas/mol/1LM8',
  'GI-01':'slide/mucosa slide/colon slide/wall anatomy/unit/large-intestine-crypt-lieberkuhn anatomy/series/colon anatomy/crypt/straight',
  'GI-02':'slide/adenoma slide/coad atlas/read/adenoma atlas/read/coad atlas/cases/colon-mmr atlas/cases/node-mmr atlas/stain/mmr atlas/mol/*',
  'GI-03':'anatomy/crypt/straight anatomy/crypt/cryptitis anatomy/crypt/abscess anatomy/crypt/twist',
  'GI-05':'slide/stomach atlas/cases/gastritis atlas/cases/atrophy',
  'GI-06':'atlas/cases/gastritis',
  'GI-08':'slide/small slide/ileum anatomy/unit/small-intestine-villus',
  'GI-07':'atlas/stain/congo',
  'GI-11':'slide/wall anatomy/plexus/*',
  'HPB-01':'slide/liver anatomy/unit/liver-liver-lobule atlas/stain/ret',
  'HPB-02':'slide/liver atlas/stain/liver atlas/stain/iron atlas/stain/9',
  'HPB-03':'slide/lihc atlas/read/lihc atlas/stain/ret',
  'HPB-06':'slide/pancreas slide/pancreatitis slide/pda anatomy/tissue/acinus* anatomy/series/* anatomy/unit/pancreas-pancreatic-acinus anatomy/unit/pancreas-intercalated-duct anatomy/unit/pancreas-exocrine-pancreas atlas/cases/* atlas/read/* atlas/mol/*',
  'HPB-07':'slide/pancreas anatomy/unit/pancreas-islets-langerhans anatomy/unit/pancreas-endocrine-pancreas anatomy/tissue/acinus/stains',
  'TH-01':'anatomy/trachea anatomy/main-bronchus anatomy/unit/lung-bronchial-submucosal-gland atlas/stain/sem',
  'TH-02':'slide/lung',
  'TH-03':'slide/lung slide/alveoli anatomy/unit/lung-pulmonary-alveolus',
  'TH-04':'slide/luad atlas/read/luad atlas/stain/mucin atlas/stain/pulmonary atlas/cases/* atlas/mol/*',
  'CNS-01':'slide/cortex anatomy/volume/brain',
  'CNS-05':'slide/gbm atlas/read/gbm atlas/cases/* atlas/mol/*',
  'SK-01':'slide/skin anatomy/unit/skin-epidermal-ridge anatomy/unit/skin-dermal-papilla',
  'SK-02':'slide/skin anatomy/unit/skin-hair-follicle',
  'SK-03':'atlas/stain/if',
  'SK-04':'slide/melanoma atlas/read/melanoma atlas/cases/* atlas/mol/*',
  'GYN-02':'slide/uterus slide/ucec atlas/read/ucec atlas/stain/ihc',
  'GYN-03':'slide/myoma atlas/read/myoma',
  'BR-01':'slide/breast anatomy/tissue/lobule',
  'BR-02':'slide/brca atlas/read/brca atlas/cases/columnar atlas/cases/flat-atypia atlas/cases/ducts atlas/cases/extent atlas/cases/sampling* atlas/cases/her2-blocks atlas/cases/lobular-her2 atlas/stain/* atlas/mol/*'
}
export function buildFocus(outline:Outline,{links,pages}:Pick<Directory,'links'|'pages'>){
  const focus:Record<string,number[]>={}
  for(const {chapters} of outline)for(const {units} of chapters)for(const {key,entries} of units){
    if(entries.length<2)continue
    const indices=pages[key].groups.flatMap(([,items])=>items)
    for(const {id} of entries){
      const eligible=new Set([id,'cut/'+id,'model/'+id,'volume/'+id,'anatomy/'+(specimens[key]??key)])
      for(const path of pathology[id]?.split(' ')??[]){
        const [prefix,suffix]=path.split('*')
        const matches=indices.filter(i=>suffix===undefined?links[i].path===path:
          links[i].path.startsWith(prefix)&&links[i].path.endsWith(suffix))
        if(!matches.length)throw Error('No material '+path+' in '+key)
        for(const i of matches)eligible.add(links[i].path)
      }
      focus[id]=indices.filter(i=>eligible.has(links[i].path))
      if(!focus[id].length)throw Error('No subject view for '+id)
    }
  }
  return focus
}


// Build reverse links from what is actually listed. A shared kidney cortex
// slide belongs to the whole kidney. An RCC specimen has one specific entry.
// Avoid treating a specimen used in a staining example as its own organ.
export function materialIndex({outline,data}:{outline:Outline;data:Directory}){
  const {pages,links,focus}=data
  const destinations=new Map<string,Set<string>>()
  const systems=outline.find(part=>part.key==='systems')!
  for(const {units} of systems.chapters)for(const {key,entries} of units){
    const local=new Map<string,Set<string>>()
    for(const [,items] of pages[key].groups)for(const i of items){
      const path=links[i].path
      if(!/^(?:slide|atlas\/(?:read|stain|cases))\//.test(path))continue
      const ids=local.get(path)??new Set<string>()
      for(const {id} of entries)if(focus[id]?.includes(i))ids.add(id)
      local.set(path,ids)
    }
    for(const [path,ids] of local){
      const choices=destinations.get(path)??new Set<string>()
      choices.add(ids.size===1?key+'/'+[...ids][0]:key)
      destinations.set(path,choices)
    }
  }
  return Object.fromEntries([...destinations].filter(([,set])=>set.size===1).map(([path,set])=>[path,[...set][0]]))
}
