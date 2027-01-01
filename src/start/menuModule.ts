import type {Menu,Row} from './menu.ts'

// Build-time only. Store repeated fields once per lazy catalogue. The
// generated ES module expands into the original row objects once on import,
// without a second request or a retained copy of the transport table.
export function menuModule({rows}:Menu){
  type Key=keyof Row
  const counts=new Map<Key,number>()
  for(const row of rows)for(const key of Object.keys(row) as Key[]){
    if(row[key]!==undefined)counts.set(key,(counts.get(key)??0)+1)
  }
  const common:Partial<Row>={}
  const keys=[...counts.keys()].sort((a,b)=>counts.get(b)!-counts.get(a)!).filter(k=>{
    const value=rows[0][k]
    if(!rows.every(r=>r[k]===value))return true
    Object.assign(common,{[k]:value})
    return false
  })
  const values=rows.map(row=>{
    const items=keys.map(k=>row[k])
    while(items.length&&items.at(-1)===undefined)items.pop()
    return items
  })
  // All keys and values are JSON literals. A missing optional field within
  // a row serializes as null and must remain absent from the result.
  return `const keys=${JSON.stringify(keys)}
    const rows=${JSON.stringify(values)}.map(items=>{
      const row=${JSON.stringify(common)}
      for(let i=0;i<items.length;i++)if(items[i]!==null)row[keys[i]]=items[i]
      return row
    })
    export default {rows}`
}
