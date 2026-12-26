import {byClass,consensus,sites,type Site} from './catalog.ts'
import {labels} from './fields.ts'

export type Exercise={s:Site;options:number[];guess?:number}
export type RecordRow={attempts:number;last:number;correct:number;retry:boolean}
export type Log=Record<string,RecordRow>
export const key='ps:marrow:review:v1'
// Only cells with unanimous individual readings and a matching final label.
// No lineage call from blasts, no reason-for-disagreement guessing.
const groups=[
  ['promyelocyte','neutrophilic_myelocyte','neutrophilic_metamyelocyte','neutrophilic_band','segmented_neutrophil'],
  ['segmented_neutrophil','segmented_eosinophil','segmented_basophil','monocyte'],
  ['proerythroblast','basophilic_erythroblast','polychromatic_erythroblast','orthochromatic_erythroblast'],
  ['lymphocyte','monocyte','segmented_neutrophil','plasma_cell']
] as const
export const sets=groups.map(keys=>keys.map(k=>labels.indexOf(k)))
export const pool=byClass.map(list=>list.filter(s=>{
  const [x,y,w,h]=s.box,f=s.field
  return consensus(s)&&x>4&&y>4&&x+w<f.cols*1024-4&&y+h<f.rows*1024-4&&w*f.step[0]>5
}))
const allowed=new Set(sets.flatMap(list=>list.flatMap(k=>pool[k])))
export const eligible=sites.filter(s=>allowed.has(s))
export function validate(data:unknown):Log{
  const out:Log={}
  for(const s of eligible){
    const row=(data as Log|null)?.[s.id]
    if(row&&Number.isSafeInteger(row.attempts)&&row.attempts>0&&Number.isSafeInteger(row.correct)&&row.correct>=0&&row.correct<=row.attempts
      &&Number.isSafeInteger(row.last)&&row.last>=0)out[s.id]={attempts:row.attempts,correct:row.correct,last:row.last,retry:row.retry===true}
  }
  return out
}
function shuffle<T>(bag:T[],rng:()=>number){
  const a=bag.slice()
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1))
    const t=a[i];a[i]=a[j];a[j]=t
  }
  return a
}
export function fresh(log:Log,review=false,rng=Math.random):Exercise[]{
  const result:Exercise[]=[]
  const used=new Set<Site>()
  const age=(s:Site)=>log[s.id]?.last??0
  for(const options of shuffle(sets,rng)){
    const count=result.length
    for(const k of shuffle(options,rng)){
      const picks=shuffle(pool[k],rng).filter(s=>!used.has(s)&&(!review||log[s.id]?.retry)).sort((a,b)=>age(a)-age(b))
      for(const s of picks.slice(0,review?12:1)){
        result.push({s,options:shuffle(options,rng)})
        used.add(s)
        if(result.length===12)return shuffle(result,rng)
      }
      if(!review&&result.length===count+3)break
    }
  }
  return shuffle(result,rng)
}
export function graded(log:Log,s:Site,guess:number,now=Date.now()):Log{
  const prior=log[s.id],match=s.kind===guess
  return {...log,[s.id]:{attempts:(prior?.attempts??0)+1,correct:(prior?.correct??0)+Number(match),retry:!match,last:now}}
}
