import {labs,type Lab} from '../guide.ts'
import {acquisition} from './acquisition.ts'
import {quantification} from './quantification.ts'
import {learning} from './learning.ts'
import {validation} from './validation.ts'
import type {Chapter} from './schema.ts'

const chapters:Record<Lab,Chapter>={...acquisition,...quantification,...learning,...validation}
export const contents=labs.map(([id,lab],index)=>({id,lab,index,...chapters[id]}))
export type Entry=typeof contents[number]

const plain=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\s·.\-]/g,'')
const texts=contents.map(c=>plain([c.name,c.title,c.keywords,c.question,c.blocks.flat(3).join(' '),c.answer,...c.review].join(' ')))
export function searchChapters(query:string){
  const words=query.trim().split(/\s+/).map(plain).filter(Boolean)
  if(!words.length)return contents
  return contents.filter(c=>words.every(w=>texts[c.index].includes(w)))
}
export const numberOf=(i:number)=>String(i+1).padStart(2,'0')
export const pageOf=(id:Lab)=>'#start/digital/theory/'+id
