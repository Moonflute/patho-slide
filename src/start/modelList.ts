import type {Outline} from './outline.ts'
import type {Row} from './menu.ts'

// Every model belongs to one chapter entry. Keep multiple entries of one
// organ together and preserve the source order within each entry.
export function modelList(outline:Outline,rows:Row[]){
  const buckets=new Map<string,Row[]>()
  for(const row of rows){
    if(!row.topic)continue
    if(!buckets.has(row.topic))buckets.set(row.topic,[])
    buckets.get(row.topic)!.push(row)
  }
  const byKey=new Map<string,Row[]>()
  const groups=[...outline].sort((a,b)=>Number(b.key==='systems')-Number(a.key==='systems')).flatMap(part=>
    part.chapters.flatMap(({title,units})=>{
      const choices=units.flatMap(({key,name,entries})=>{
        const items=entries.flatMap(e=>buckets.get(e.id)??[])
        if(!items.length)return []
        byKey.set(key,items)
        return [{key,name,model:entries[0].id,cut:part.key==='systems',count:items.length}]
      })
      return choices.length?[{title,choices}]:[]
    }))
  return {groups,byKey,choices:groups.flatMap(g=>g.choices),all:[...byKey.values()].flat()}
}
