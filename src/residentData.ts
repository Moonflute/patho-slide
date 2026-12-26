import type {Topic} from './catalog.ts'
import {normalize} from './normalize.ts'
import {scans} from './wsi.ts'
import {stains} from './gallery.ts'
import {catalogue} from './modelIndex.ts'
import {staining} from './atlasIndex.ts'
import {readings} from './reading.ts'
import {molecules} from './molecules.ts'
import {pockets} from './molecular/pockets.ts'
import {studies} from './clinical/directory.ts'
import {comparisons} from './cases/directory.ts'
import {bloodTerms} from './marrow/dictionary.ts'

export function residentData(topics:Topic[]){
  const models=catalogue(topics)
  const sections=[
    {id:'read' as const,label:'소견 비교',rows:readings.map(r=>({
      id:r.key,title:r.title,sub:r.english,tags:[r.topic,scans[r.key].name,r.normal,r.low,r.high,r.genetics,r.panel,r.pitfall,r.pdb].join(' ')}))},
    {id:'cases' as const,label:'증례 비교',rows:comparisons},
    {id:'models' as const,label:'3D 모델·도해',rows:models.map(m=>({
      id:m.id,title:m.name,sub:m.description,tags:[m.type,m.search,m.source].join(' ')}))},
    {id:'stain' as const,label:'염색·검사',rows:[...studies,...stains.map(([id,title,,note,topic])=>({
      id,title,sub:staining[id][0],tags:topic+' '+note+' '+staining[id][1]}))]},
    {id:'hem' as const,label:'혈액·골수',rows:bloodTerms},
    {id:'mol' as const,label:'분자기전',rows:molecules.map(m=>({
      id:m.pdb,title:m.title,sub:m.subtitle,tags:[m.pdb,m.parts.join(' '),m.biology,m.reading,pockets[m.pdb].labels.join(' '),pockets[m.pdb].notes.join(' ')].join(' ')}))},
  ]
  const byID=new Map(models.map(m=>[m.id,m]))
  const terms=new Map(sections.flatMap(s=>s.rows.map(r=>[r,normalize([r.title,r.sub,r.tags].join(' '))] as const)))
  return {sections,byID,terms}
}
