import type {Outline} from './outline.ts'
import type {Directory} from './subjects.ts'
import {blood} from './bloodCells.ts'

// Index membership is shared with the table of contents, not maintained
// in a parallel organ list. The large systems part is served in smaller files.
export function contents(outline:Outline){
  const result=new Map<string,{key:string;name:string;volume:string;cell:boolean}>()
  for(const part of outline)for(const chapter of part.chapters){
    const volume=part.key!=='systems'?part.key:
      chapter.key==='HEM'?'blood':['GI','HPB','TH','ENT','CV'].includes(chapter.key)?'viscera':'systems'
    for(const {key,name} of chapter.units)result.set(key,{key,name,volume,cell:false})
  }
  for(const [key,[name]] of Object.entries(blood))result.set(key,{key,name,volume:'cell',cell:true})
  return result
}

// Rewrite the shared link indices within this volume. No full directory or
// clinical narrative is needed by the user to open one entry.
export function volumeFor({data,outline}:{data:Directory;outline:Outline},volume:string){
  const {pages,links,focus}=data
  const out:Directory={pages:{},links:[],focus:{}}
  const indices=new Map<number,number>()
  function copy(index:number){
    if(!indices.has(index))indices.set(index,out.links.push(links[index])-1)
    return indices.get(index)!
  }
  const titles=contents(outline)
  for(const [key,page] of Object.entries(pages)){
    const item=titles.get(key)
    if(!item)throw Error('Unlisted subject '+key)
    if(item.volume!==volume)continue
    out.pages[key]={see:page.see,groups:page.groups.map(([label,ids])=>[label,ids.map(copy)])}
  }
  for(const {chapters} of outline)for(const {units} of chapters)for(const {key,entries} of units){
    if(out.pages[key])for(const {id} of entries)if(focus[id])out.focus[id]=focus[id].map(copy)
  }
  if(!out.links.length)throw Error('Unknown or empty volume '+volume)
  return out
}
