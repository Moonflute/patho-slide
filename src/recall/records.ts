import {investigationRows} from '../cases/investigations.ts'
import {chapters} from '../cases/topics.ts'
import {workups} from '../cases/workups.ts'
import {progress, scores, type Results} from '../cases/score.ts'
import {revisit} from '../cases/thumbs.ts'
import {courses} from '../tour/courses.ts'
import {progress as courseRecord,type RecordOfCourse} from '../tour/progress.ts'
import {read} from '../studio/storage.ts'
import {correct,isLog,nextLabel,queue,reviewKey,type Card} from '../studio/review.ts'
import {guideFeatures,panelFeatures,selectedFeature,type Feature} from './categories.ts'
import type {ScanKey} from '../wsi.ts'

export const tracks={tour:'실습 따라 하기',panel:'검사 판독',scan:'표본 분류'}
export const buckets={repeat:'다시 보기',unseen:'미응답',done:'확인 완료'}
export type Track=keyof typeof tracks
export type Bucket=keyof typeof buckets
export type Target=ScanKey|'fresh'
export type Action=
  |{track:'tour';id:string;at:number;path:string}
  |{track:'panel';path:string}
  |{track:'scan';target:Target}

export type Item={
  title:string;detail:string;result:string;bucket:Bucket;tag:Feature
  // All unseen slides form a single draw so their labels can stay hidden.
  count:number;action:Action
}

export const collect=()=>({
  tours:courses.map(courseRecord),panels:scores(),scans:read(reviewKey,[],isLog)
})
type Input={tours:RecordOfCourse[];panels:Results;scans:Card[]}
export const bucket=(ok:boolean|null)=>ok===null?'unseen':ok?'done':'repeat'
const verdict=(v:Bucket)=>v==='unseen'?'미응답':v==='done'?'맞힘':'오답'
const step=(i:number,n:number)=>' · '+(i+1)+'단계 / 총 '+n+'단계'

export function records(data:Input,now:number){
  const rows:Item[]=[]
  // No notes, labels, choices or identifying text from a stored worksheet
  // are copied into the review UI, URL or navigation history.
  const sorted=data.scans.slice().sort((a,b)=>a.due-b.due||a.when-b.when)
  const order=data.scans.slice().sort((a,b)=>a.when-b.when)
  for(const card of sorted){
    const ok=correct(card),later=card.due>now,confident=card.certainty!=='낮음'
    const result=!ok?'분류 불일치':!confident?'낮은 확신':!later?'복습 시각 도래':'분류 일치'
    const label=new Date(card.when).toLocaleDateString('ko-KR',{month:'short',day:'numeric'})
    rows.push({
      title:'표본 연습 '+String(order.indexOf(card)+1).padStart(2,'0')+' · '+label+' 응답',detail:card.attempts+'회 풀이 · 관찰점 '+(2-card.point)+'에서 다시 보기',
      result:result+(later?' · '+nextLabel(card.due,now):''),bucket:bucket(ok&&confident&&later),
      tag:selectedFeature(card.reason),count:1,action:{track:'scan',target:card.view.key}
    })
  }
  for(const [i,course] of courses.entries()){
    const {steps,id,name}=course
    const record=data.tours[i]
    for(const [at,item] of steps.entries()){
      const group=bucket(record.answers[at])
      rows.push({title:name+' · '+item.title,detail:item.view+step(at,steps.length),
        result:verdict(group),bucket:group,tag:guideFeatures[id][at],count:1,
        action:{track:'tour',id,at,path:item.path}})
    }
  }
  for(const [id,chapter,title] of investigationRows){
    const {steps}=workups[id]
    const state=progress(id,steps.length,data.panels)
    for(const [at,item] of steps.entries()){
      const group=bucket(state[at]==='new'?null:state[at]==='passed')
      rows.push({title:chapters[chapter][0]+' · '+title,detail:item.label+step(at,steps.length),
        result:verdict(group),bucket:group,tag:panelFeatures[id][at],count:1,
        action:{track:'panel',path:revisit(id,at)}})
    }
  }
  const fresh=queue(data.scans,now).fresh.length
  if(fresh)rows.push({title:'미응답 표본 '+fresh+'장',detail:'이름을 가리고 무작위로 한 장씩 엽니다.',
    result:'미응답',bucket:'unseen',tag:'reading',count:fresh,action:{track:'scan',target:'fresh'}})
  return rows
}

export const count=(rows:Item[],key?:Bucket)=>rows.reduce((sum,row)=>sum+(!key||key===row.bucket?row.count:0),0)
export function initial(rows:Item[]):Bucket{
  return count(rows,'repeat')?'repeat':count(rows,'unseen')?'unseen':'done'
}
