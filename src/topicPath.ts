import lookup from '../PLAN.md?subjects-lookup'

// All links out of a viewer use the same unit and chapter IDs as the index.
// A single-topic unit has only one canonical address.
const grouped=new Set<string>(),seen=new Set<string>()
for(const key of Object.values(lookup)){
  if(seen.has(key))grouped.add(key)
  seen.add(key)
}
export const unitKey=(id:string)=>Object.hasOwn(lookup,id)?lookup[id]:undefined
export function topicPath(id:string){
  const key=unitKey(id)
  return key?'start/topic/'+key+(grouped.has(key)?'/'+id:''):'atlas'
}
