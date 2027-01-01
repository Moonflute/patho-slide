import {diagramTopic} from './diagramTopic.ts'
import type {Outline} from '../start/outline.ts'
import {gross,organs3d,poster} from './atlas.ts'
import {units} from './unitIndex.ts'
import {cellFields} from './cellLinks.ts'
import {gridFor,labels} from './em.ts'
import {normalizeAnatomy} from './terms.ts'

// Built by Vite. A shelf only needs the search strings and thumbnails, never
// mesh geometry, slide metadata or the interactive unit annotations.
export function systems(outline:Outline){
  return outline.find(part=>part.key==='systems')!.chapters.map(c=>({
    title:c.title,topics:c.units.flatMap(u=>u.entries.map(e=>e.id))
  }))
}
export function buildShelf(outline:Outline){
  const chapters=systems(outline)
  const rank=chapters.flatMap(c=>c.topics)
  const chapter=(id:string)=>chapters.find(c=>c.topics.includes(id))!.title
  const byTopic=(a:{topic:string},b:{topic:string})=>rank.indexOf(a.topic)-rank.indexOf(b.topic)
  const entry=(id:string,name:string,english:string,topic:string,source:string,image:string,words:string[])=>{
    const group=chapter(topic)
    return {id,name,english,group,source,image,index:normalizeAnatomy([group,name,english,id,topic,...words].join(' '))}
  }
  const list=[...organs3d].sort(byTopic).map(o=>{
    const label=o.source.startsWith('ct-')?'CT 자동 분할':o.source.startsWith('bp-')?'BodyParts3D':'HRA'
    return entry(o.id,o.name,o.english,o.topic,label+' · 구조 '+o.parts.length,poster(o.id),
      [o.section,...o.parts.flatMap(p=>[p.ko,p.label,p.code])])
  })
  const diagrams=units.map(u=>({u,topic:diagramTopic(u)})).sort(byTopic).map(({u,topic})=>
    entry('unit/'+u.key,u.ko,u.en,topic,'HRA 도해 · 구조 '+u.parts.length,'./specimens/guide-'+u.key+'.webp',
      [gross(u.organ).name,gross(u.organ).english,...u.parts.flatMap(p=>[p.ko,p.en,p.code])]))
  const cells=cellFields.map(([key,name,topic,line])=>{
    const g=gridFor(key)
    const english='FIB-SEM · '+line
    return {id:'cell/'+key,name,english,group:line,source:g.axes[0]+'개 단면 · 구조 '+g.units.length,
      image:'./specimens/'+g.key+'.webp',index:normalizeAnatomy([name,topic,english,...g.units.flatMap(s=>labels[s].slice(0,2))].join(' '))}
  }).sort((a,b)=>a.name.localeCompare(b.name,'ko'))
  return {list,units:diagrams,cells}
}
