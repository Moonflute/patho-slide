import type {Row} from './menu.ts'
import {normalize,normalizeSlide} from '../normalize.ts'

// Classify direct matches ahead of mentions in the discussion. For
// example a HER2 case with both words in its title is more relevant to
// '유방 HER2' than a gastric case mentioning a breast scoring rule.
export function searchRows(all:Row[],query:string){
  const q=normalize(query)
  if(!q)return []
  const alias=normalizeSlide(query)
  const words=query.trim().split(/\s+/).map(normalize).filter(Boolean)
  const results:{row:Row;rank:number}[]=[]
  for(const row of all){
    const title=normalize(row.title),code=row.code
    const exact=title===q||row.id==='lab'&&normalize(row.type)===q||code&&'ps'+row.number===q
    const direct=row.synonyms?.includes(q)
    let rank=exact?0:title.startsWith(q)?1:title.includes(q)||direct?2:
      words.length>1&&words.every(w=>title.includes(w))?3:normalize(row.note).includes(q)?4:99
    if(rank===99){
      if(!(row.index.includes(q)||code&&alias&&row.alias?.includes(alias)||
        words.length>1&&words.every(w=>row.index.includes(w)||row.synonyms?.includes(w))))continue
      rank=words.some(w=>title.includes(w)||row.synonyms?.includes(w))?5:6
    }
    results.push({row,rank})
  }
  return results.sort((a,b)=>a.rank-b.rank).map(x=>x.row)
}
