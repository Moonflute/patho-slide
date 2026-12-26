import type {ScanKey} from '../wsi.ts'
import {begin,isScan,kind,limits,scanKeys,type SlidePose} from './optics.ts'

export const options=['정상 참고','염증','양성','악성'] as const
export const confidence=['낮음','보통','높음'] as const
export const pitfalls=['','저배율 구조','세포·핵','절단 방향','염색 해석','시야 선택','감별 진단','기타'] as const
export const tracks={auto:'이어 풀기',due:'복습 시각 도래',fresh:'미응답',difficult:'불일치·낮은 확신'}
export type Track=keyof typeof tracks
export const intervals=[1,3,7,14,30,60]
export {reviewKey} from './storageKeys.ts'
export const format='patho-slide-review-1'
export type Report={
  answer:typeof options[number];certainty:typeof confidence[number];evidence:string;differential:string
  reason:typeof pitfalls[number];when:number;point:number;view:SlidePose
}
export type Card=Report&{due:number;streak:number;attempts:number;matches:number;previous?:Report}
export type Trial={key:ScanKey;point:number;track:Track;prior?:Card}
export const correct=(r:Report)=>r.answer===kind(r.view.key)
export const difficult=(r:Report)=>!correct(r)||r.certainty===confidence[0]
const maxDate=8640000000000000
function date(t:unknown):t is number{return typeof t==='number'&&Number.isSafeInteger(t)&&t>=0&&t<maxDate}
function validReport(report:unknown):report is Report{
  if(!report||typeof report!=='object')return false
  const {answer,certainty,evidence,differential,reason,when,point,view}=report as Report
  if(!view||!isScan(view.key)||!date(when))return false
  const {w,h}=limits(view.key)
  return options.includes(answer)&&confidence.includes(certainty)&&pitfalls.includes(reason)
    &&[evidence,differential].every(t=>typeof t==='string'&&t.length<=320)
    &&(point===0||point===1)&&[view.x,view.y,view.k,view.angle].every(Number.isFinite)
    &&view.x>=0&&view.x<=w&&view.y>=0&&view.y<=h&&view.k>=.1&&view.k<10000&&Math.abs(view.angle)<=1e7
}
export function isLog(x:unknown):x is Card[]{
  if(!Array.isArray(x)||x.length>scanKeys.length)return false
  const keys=new Set()
  for(const r of x){
    if(!validReport(r))return false
    const card=r as Card
    if(keys.has(card.view.key)||!date(card.due)||card.due<card.when)return false
    keys.add(card.view.key)
    if(![card.streak,card.attempts,card.matches].every(Number.isSafeInteger))return false
    if(card.streak<0||card.streak>card.matches||card.matches<0||card.matches>card.attempts||card.attempts<1||card.attempts>1e8)return false
    if((card.streak>0)!==correct(card)||!correct(card)&&card.matches===card.attempts)return false
    if(card.previous!==undefined&&(!validReport(card.previous)||card.previous.view.key!==card.view.key||card.attempts<2))return false
  }
  return true
}
export function snapshot(r:Report):Report{
  const {when,answer,certainty,reason,evidence,differential,point,view:{key,x,y,k,angle}}=r
  return {when,answer,certainty,reason,evidence,differential,point,view:{key,x,y,k,angle}}
}
export function record(trial:Trial,input:Report):Card{
  const {prior}=trial
  const ok=correct(input)
  // Repeating an already answered field early should not push the next review
  // weeks into the future. A low-confidence answer restarts the schedule.
  const early=!!prior&&input.when<prior.due&&correct(prior)
  const streak=!ok?0:input.certainty==='낮음'||prior?.certainty==='낮음'?1:
    early?prior.streak:(prior?.streak??0)+1
  // Use local calendar days across time-zone offset changes.
  const next=new Date(input.when)
  const step=Math.min(intervals.length-1,streak-1)
  if(ok){
    next.setDate(next.getDate()+intervals[step])
    next.setHours(0,0,0,0)
    if(early&&next.getTime()>prior.due)next.setTime(prior.due)
  }else next.setTime(input.when+10*60_000)
  return {...snapshot(input),previous:prior?snapshot(prior):undefined,due:next.getTime(),streak,
    attempts:(prior?.attempts??0)+1,matches:(prior?.matches??0)+Number(ok)}
}
export function merge(log:Card[],updates:Card[]){
  const map=new Map(log.map(row=>[row.view.key,row]))
  for(const row of updates){
    const old=map.get(row.view.key)
    if(!old||old.when<row.when)map.set(row.view.key,{...snapshot(row),due:row.due,streak:row.streak,
      matches:row.matches,attempts:row.attempts,previous:row.previous?snapshot(row.previous):undefined})
  }
  return [...map.values()].sort((a,b)=>b.when-a.when)
}
export function queue(log:Card[],t=Date.now()){
  const sorted=[...log].sort((a,b)=>a.due-b.due||a.when-b.when)
  const used=new Set(log.map(r=>r.view.key))
  const key=(r:Card)=>r.view.key
  return {fresh:scanKeys.filter(k=>!used.has(k)),due:sorted.filter(r=>r.due<=t).map(key),
    difficult:sorted.filter(difficult).map(key),auto:sorted.map(key)}
}
export function chooseTrial(log:Card[],avoid?:ScanKey,track:Track='auto',now=Date.now(),random=Math.random):Trial|undefined{
  const q=queue(log,now)
  const groups:Track[]=track==='auto'?['due','fresh','auto']:[track]
  for(const group of groups){
    const keys=q[group].filter(k=>k!==avoid)
    if(!keys.length)continue
    const key=group==='fresh'?keys[Math.floor(random()*keys.length)]:keys[0]
    const prior=log.find(r=>r.view.key===key)
    const point=prior?1-prior.point:Math.floor(random()*2)
    return {key,point,track,prior}
  }
  return undefined
}
export function recalled(log:Card[],target?:ScanKey|'fresh'):Trial|undefined{
  if(target==='fresh')return chooseTrial(log,undefined,'fresh')??chooseTrial(log)
  const prior=target&&log.find(item=>item.view.key===target)
  return prior?{key:prior.view.key,point:1-prior.point,prior,track:'auto'}:chooseTrial(log)
}
export const opening=(trial:Trial)=>begin(trial.key,trial.point)
export function nextLabel(time:number,now=Date.now()){
  const d=new Date(time)
  if(time<=now)return '지금'
  const tomorrow=new Date(now)
  tomorrow.setDate(tomorrow.getDate()+1)
  tomorrow.setHours(0,0,0,0)
  if(time<tomorrow.getTime())return Math.ceil((time-now)/60000)+'분 후'
  if(d.toDateString()===tomorrow.toDateString())return '내일'
  return (d.getMonth()+1)+'월 '+d.getDate()+'일'
}
