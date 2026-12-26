import {samples,type Family} from './samples.ts'
import {directory,families} from './directory.ts'

export type Cell={kind:Family;i:number}
export type Mode='field'|'pair'|'grid'|'model'|'section'|'practice'
export type Plane={axis:'X'|'Y'|'Z';depth:number;tilt:number}
export type State={mode:Mode;a:Cell;b:Cell;side:0|1;plane:Plane}
export const origin:Plane={axis:'Z',depth:0,tilt:0}
export const family=(value:string|undefined):Family=>value&&Object.hasOwn(samples,value)?value as Family:'neutrophil'
export const cell=(kind:Family,i=0):Cell=>({kind,i})
export const id=(c:Cell)=>samples[c.kind][c.i]
export const imagePath=(c:Cell)=>'./specimens/pbc-'+id(c)+'.jpg'
export const label=(c:Cell)=>directory[c.kind].ko+' '+number(c)
export const number=(c:Cell)=>String(c.i+1).padStart(2,'0')
export const partner=(c:Cell)=>cell(directory[c.kind].pair)
export const step=(a:Cell,d:number)=>cell(a.kind,(a.i+d+samples[a.kind].length)%samples[a.kind].length)
const digits=(v:string|undefined,max:number,otherwise=0)=>v&&/^-?\d{1,3}$/.test(v)&&Math.abs(+v)<=max?+v:otherwise
const row=(name:string,value:string)=>cell(family(name),Math.max(0,digits(value,40,1)-1))

export function readRoute(path:string):State{
  const [,kind,arg,next,x,y,z]=path.split('/')
  const mode:Mode=kind==='practice'?'practice':arg==='grid'||arg==='model'||arg==='section'?arg:
    next==='vs'&&Object.hasOwn(samples,x)?'pair':'field'
  const a=row(kind,arg),b=mode==='pair'?row(x,y):partner(a)
  const axis=next?.toUpperCase()
  const plane:Plane=mode==='section'?{axis:axis==='X'||axis==='Y'?axis:'Z',depth:digits(x,100),tilt:digits(y,80)}:{...origin}
  return {mode,a,b,side:mode==='pair'&&z==='b'?1:0,plane}
}
export function toRoute({a,b,side,mode,plane}:State){
  if(mode==='practice')return 'blood/practice'
  const base='blood/'+a.kind+'/'
  switch(mode){
    case 'model':return base+'model'
    case 'section':return base+'section/'+plane.axis.toLowerCase()+'/'+plane.depth+'/'+plane.tilt
    case 'grid':return base+'grid'
    case 'pair':return base+(a.i+1)+'/vs/'+b.kind+'/'+(b.i+1)+(side?'/b':'')
    default:return base+(a.i+1)
  }
}

export const ledgerKey='ps:smear:progress:v1'
export type RecordRow={attempts:number;correct:number;last:number;retry:boolean;star:boolean}
export type Ledger=Record<string,RecordRow>
export const blank=():RecordRow=>({attempts:0,correct:0,last:0,retry:false,star:false})
export function validate(raw:unknown):Ledger{
  const data:Ledger={}
  if(!raw||typeof raw!=='object')return data
  for(const list of Object.values(samples))for(const key of list){
    const r=(raw as Ledger)[key]
    if(!r||![r.attempts,r.correct,r.last].every(v=>Number.isSafeInteger(v)&&v>=0)||r.correct>r.attempts)continue
    data[key]={attempts:r.attempts,correct:r.correct,last:r.last,retry:r.retry===true,star:r.star===true}
  }
  return data
}
export function update(ledger:Ledger,c:Cell,correct?:boolean,time=Date.now()){
  const key=id(c),r=ledger[key]??blank()
  const row=correct===undefined?{...r,star:!r.star}:
    {...r,attempts:r.attempts+1,correct:r.correct+Number(correct),last:time,retry:!correct}
  return {...ledger,[key]:row}
}
export function list(kind:Family){return samples[kind].map((_,i)=>cell(kind,i))}
export type Pool='mixed'|'retry'|'star'
export type Turn={sample:Cell;guess?:Family}
export const all=families.flatMap(list)
export const review=(ledger:Ledger,mode:Exclude<Pool,'mixed'>)=>all.filter(c=>ledger[id(c)]?.[mode])
function shuffle<T>(values:T[],random:()=>number){
  for(let i=values.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1))
    const t=values[j]
    values[j]=values[i];values[i]=t
  }
  return values
}
// Each regular round samples two per group. Visit every unseen field before
// cycling, then prefer older attempts. Quiz order never depends on a filename.
export function round(ledger:Ledger,mode:Pool,random=Math.random):Turn[]{
  const age=(c:Cell)=>ledger[id(c)]?.last??0
  const oldest=(a:Cell,b:Cell)=>age(a)-age(b)
  const choices=mode==='mixed'?families.flatMap(k=>shuffle(list(k),random).sort(oldest).slice(0,2)):
    shuffle(review(ledger,mode),random).sort(oldest).slice(0,16)
  return shuffle(choices,random).map(sample=>({sample}))
}
