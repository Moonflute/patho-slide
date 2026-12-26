import {Microscope,Columns2,Box,FlaskConical,Droplet,Dna} from 'lucide-react'
import {topics} from './Library'
import {scans} from './wsi'
import {stains} from './gallery'
import {catalogue} from './modelIndex'
import {staining} from './atlasIndex'
import {readings} from './reading'
import {molecules} from './molecules'
import {pockets} from './molecular/pockets'
import {studies} from './clinical/directory'
import {comparisons} from './cases/directory'
import {bloodTerms} from './marrow/dictionary'

const models=catalogue(topics)
export const normalize=(s:string)=>s.normalize('NFC').toLowerCase().replaceAll('β','beta').replaceAll('α','alpha').replaceAll('µ','u').replace(/[\s·–\-/]/g,'').replaceAll('갑상선','갑상샘').replaceAll('전립선','전립샘').replaceAll('샘암','선암')
export const sections=[
  {id:'read',label:'소견 비교',icon:Microscope,rows:readings.map(r=>({
    id:r.key,title:r.title,sub:r.english,tags:[r.topic,scans[r.key].name,r.normal,r.low,r.high,r.genetics,r.panel,r.pitfall,r.pdb].join(' ')}))},
  {id:'cases',label:'증례 비교',icon:Columns2,rows:comparisons},
  {id:'models',label:'3D 모델·도해',icon:Box,rows:models.map(m=>({
    id:m.id,title:m.name,sub:m.description,tags:[m.type,m.search,m.source].join(' ')}))},
  {id:'stain',label:'염색·검사',icon:FlaskConical,rows:[...studies,...stains.map(([id,title,,note,topic])=>({
    id,title,sub:staining[id][0],tags:topic+' '+note+' '+staining[id][1]}))]},
  {id:'hem',label:'혈액·골수',icon:Droplet,rows:bloodTerms},
  {id:'mol',label:'분자기전',icon:Dna,rows:molecules.map(m=>({
    id:m.pdb,title:m.title,sub:m.subtitle,tags:[m.pdb,m.parts.join(' '),m.biology,m.reading,pockets[m.pdb].labels.join(' '),pockets[m.pdb].notes.join(' ')].join(' ')}))},
]
export const byID=new Map(models.map(m=>[m.id,m]))
export const terms=new Map(sections.flatMap(s=>s.rows.map(r=>[r,normalize([r.title,r.sub,r.tags].join(' '))] as const)))
export const flagKey='patho-slide:reading-stars:v1'
