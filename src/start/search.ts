import type {Row} from './menu.ts'
import {normalize,normalizeSlide} from '../normalize.ts'

// Material rows are immutable. Normalize each string once across keystrokes.
const fields=new WeakMap<Row,{title:string;note:string;topic:string}>()
function searchable(row:Row){
  let value=fields.get(row)
  if(!value){
    value={title:normalize(row.title),note:normalize(row.note),topic:row.id==='lab'?normalize(row.type):''}
    fields.set(row,value)
  }
  return value
}

// Classify direct matches ahead of mentions in the discussion. For
// example a HER2 case with both words in its title is more relevant to
// '유방 HER2' than a gastric case mentioning a breast scoring rule.
export function searchRows(all:Row[],query:string){
  const input=normalize(query)
  const q=input==='he'?'h&e':input
  if(!q)return []
  const alias=input==='he'?'h&e':normalizeSlide(query)
  const words=query.trim().split(/\s+/).map(normalize).filter(Boolean)
  const results:{row:Row;rank:number}[]=[]
  for(const row of all){
    // Short digital abbreviations otherwise match "brain" and "family".
    if((q==='ai'||q==='mil'||q==='cnn')&&row.id!=='digital')continue
    const {title,note,topic}=searchable(row),code=row.code
    const exact=title===q||topic===q||code&&'ps'+row.number===q
    const direct=row.synonyms?.includes(q)
    let rank=exact?0:title.startsWith(q)?1:title.includes(q)||direct?2:
      words.length>1&&words.every(w=>title.includes(w))?3:note.includes(q)?4:99
    if(rank===99){
      if(!(row.index.includes(q)||code&&alias&&row.alias?.includes(alias)||
        words.length>1&&words.every(w=>row.index.includes(w)||row.synonyms?.includes(w))))continue
      rank=words.some(w=>title.includes(w)||row.synonyms?.includes(w))?5:6
    }
    results.push({row,rank})
  }
  return results.sort((a,b)=>a.rank-b.rank).map(x=>x.row)
}
