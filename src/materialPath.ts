import destinations from '../PLAN.md?subjects-materials'

export function materialPath(path:string){
  const destination=destinations[path]
  return destination?'start/topic/'+destination:undefined
}
