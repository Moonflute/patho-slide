import {readLocal,writeLocal} from '../plane.ts'
import type {Course} from './courses.ts'

export type Ticket={id:string;at:number;origin?:'review'}
export type Grades=Array<boolean|null>
export type RecordOfCourse={answers:Grades;recent:number|null}
const key='ps:tour:v1:'
const good=(n:unknown,length:number):n is number=>typeof n==='number'&&Number.isInteger(n)&&n>=0&&n<length

export function parse(value:unknown,length:number):RecordOfCourse{
  const v=value as Partial<RecordOfCourse>|null
  const answers=Array.isArray(v?.answers)?v.answers:[]
  return {answers:Array.from({length},(_,i)=>typeof answers[i]==='boolean'?answers[i]:null),
    recent:good(v?.recent,length)?v.recent:null}
}
export const progress=({id,steps}:Course)=>parse(readLocal<unknown>(key+id,null),steps.length)
export const answered=(record:RecordOfCourse)=>record.answers.filter(v=>v!==null).length
export function learn(record:RecordOfCourse,at:number,result?:boolean):RecordOfCourse{
  if(!good(at,record.answers.length))return record
  const answers=record.answers.slice()
  if(result!==undefined)answers[at]=result
  let recent=at
  if(result!==undefined){
    for(let i=1;i<=answers.length;i++){
      const next=(at+i)%answers.length
      if(answers[next]===null){recent=next;break}
    }
  }
  return {answers,recent}
}
export function remember(course:Course,at:number,result?:boolean){
  return writeLocal(key+course.id,learn(progress(course),at,result))
}
export function clearCourse(course:Course){
  return writeLocal(key+course.id,parse(null,course.steps.length))
}

// Navigation state belongs to one history entry. A shared slide URL opens
// just that slide. The guide remains opt-in, including on a fresh home load.
export const tourPath=(id?:string)=>'start/guide'+(id?'/'+id:'')
export function readTicket(value:unknown,hash:string):Ticket|null{
  if(!hash||hash==='#'||/^#start(?:$|\/)/.test(hash))return null
  const v=value as Partial<Ticket>|null
  if(typeof v?.id!=='string'||!(/^[a-z]{2,18}$/).test(v.id)||!good(v.at,4))return null
  return v.origin==='review'?{id:v.id,at:v.at,origin:v.origin}:{id:v.id,at:v.at}
}
