import type {Point,View} from '../clinical/photoView.ts'
import {start} from '../clinical/photoView.ts'
import {readLocal,writeLocal} from '../plane.ts'
import {cases,choicesFor,connection,pairPath,type Pair} from './studies.ts'
import type {Course} from './directory.ts'
import {imageInfo} from './media.ts'
import {observations,isReference,type FieldId} from './observations.ts'
import {slidePoint} from './geometry.ts'

export type PositionLog=Partial<Record<FieldId,Point>>
export type ViewLog=Partial<Record<FieldId,View>>
export const roles=['개인 학습','전공의','전문의','교육 담당자'] as const
export const issues=['근거 확인','구조를 놓침','절단 방향','염색 해석','시야 부적절','문항 모호','근거 재검토'] as const
export type Entry={
  id:Course;fields:Pair;role:typeof roles[number];issue:typeof issues[number]
  time:string;evidence:string;limitation:string;marks:PositionLog;views:ViewLog
}
export const format='patho-slide.case-review/1'
const storage='patho-slide:case-review:v1'
const clampText=(s:unknown)=>typeof s==='string'&&s.length<=480&&!/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(s)
function point(p:Point){return !!p&&[p.x,p.y].every(t=>Number.isFinite(t)&&t>=0&&t<=1)}
function valid(r:Entry){
  if(!r||typeof r.id!=='string'||!Object.hasOwn(cases,r.id)||!Array.isArray(r.fields)||r.fields.length!==2||r.fields[0]===r.fields[1])return false
  if(!roles.includes(r.role)||!issues.includes(r.issue)||!clampText(r.evidence)||!clampText(r.limitation)||!r.evidence.trim())return false
  if(typeof r.time!=='string'||!Number.isFinite(Date.parse(r.time))||new Date(r.time).toISOString()!==r.time)return false
  if(r.issue!=='근거 확인'&&!r.limitation.trim())return false
  if([r.marks,r.views].some(obj=>!obj||typeof obj!=='object'||Array.isArray(obj)))return false
  return r.fields.every(k=>{
    if(!choicesFor(r.id).includes(k))return false
    const m=r.marks[k],v=r.views[k]
    return (m===undefined||point(m))&&!!v&&point(v)&&Number.isFinite(v.zoom)&&v.zoom>=1&&v.zoom<=10&&Number.isInteger(v.turn)&&v.turn>=0&&v.turn<=3
  })
}
export function keepEntry({time,id,fields,role,issue,evidence,limitation,marks,views}:Entry):Entry{
  const row:Entry={time,id,fields:[...fields],role,issue,evidence:evidence.trim(),limitation:limitation.trim(),marks:{},views:{}}
  for(const k of fields){
    const m=marks[k],v=views[k]??start
    if(m)row.marks[k]={x:m.x,y:m.y}
    row.views[k]={x:v.x,y:v.y,zoom:v.zoom,turn:v.turn}
  }
  if(!valid(row))throw Error('검토 근거와 시야를 확인하세요.')
  return row
}
export function historyRows(){
  const rows=readLocal<Entry[]>(storage,[])
  return Array.isArray(rows)?rows.filter(valid).slice(0,240).map(keepEntry):[]
}
export const saveRows=(rows:Entry[])=>writeLocal(storage,rows.map(keepEntry))
export function reviewURL(id:Course,pair:Pair){
  const tail=pairPath(id,pair)
  return '#atlas/cases/'+id+(tail?'/'+tail:'')
}
export function reviewBundle(rows:Entry[],base:string){
  return {format,scope:'학습자 직접 기재 · 역할은 자기 신고 · 검수 인증 없음',items:rows.map(keepEntry).map(row=>({
    ...row,caseURL:base+reviewURL(row.id,row.fields),relation:connection(row.fields),
    sources:row.fields.map(k=>{
      const p=row.marks[k],o=observations[k]
      const xy=p??row.views[k]!
      const from=p?'mark':'view-centre'
      if(isReference(k))return {key:k,source:base+'sources.html#slide-'+o.wsi![0],title:o.title,from,um:slidePoint(k,xy)}
      const [width,height,pmc,,figure]=imageInfo[k]
      return {key:k,source:base+'specimens/cases.html#'+k,pmc:'PMC'+pmc,figure,title:o.title,from,
        px:{width,height,x:Math.min(width-1,Math.floor(xy.x*width)),y:Math.min(height-1,Math.floor(xy.y*height))}}
    })
  }))}
}
