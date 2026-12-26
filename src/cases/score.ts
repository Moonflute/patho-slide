import {readLocal,writeLocal} from '../plane.ts'
import {isInvestigation,type Investigation} from './investigations.ts'

// Store only the most recent attempt for each step. No image locations,
// answers, free text or identifying information are needed for this list.
export type Result='new'|'review'|'passed'
export type Results=Partial<Record<Investigation,Result[]>>
export const scoreKey='patho-slide:investigations:v1'
export const changes='ps-stage-changed'
export function scores():Results{
  const raw=readLocal<unknown>(scoreKey,{})
  const valid:Results={}
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return valid
  for(const [k,value] of Object.entries(raw)){
    if(isInvestigation(k)&&Array.isArray(value)&&value.length>=2&&value.length<=12&&
      value.every(s=>s==='new'||s==='review'||s==='passed'))valid[k]=value
  }
  return valid
}
export function progress(id:Investigation,n:number,log=scores()):Result[]{
  return log[id]?.length===n?log[id].slice():Array<Result>(n).fill('new')
}
export function rememberChoice(id:Investigation,list:Result[]){
  const log=scores()
  if(list.some(s=>s!=='new'))log[id]=list
  else delete log[id]
  const ok=writeLocal(scoreKey,log)
  if(ok&&typeof window!=='undefined')window.dispatchEvent(new Event(changes))
  return ok
}
export function nextFor(list:Result[],index:number){
  const order=Array.from({length:list.length-1},(_,i)=>(index+i+1)%list.length)
  return order.find(i=>list[i]==='new')??order.find(i=>list[i]==='review')
}
