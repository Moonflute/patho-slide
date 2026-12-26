import {fields,labels, type Field,type Box,type Label} from './fields.ts'
import {featureAt,lexicon} from './atlas.ts'

export type Site={field:Field;box:Box;index:number;ordinal:number;kind:number;id:string}
export type View='auto'|'fit'|'cell'|'keep'
export type Selection={at:Site;view:View}
export const noAgreement=labels.indexOf('no_consensus_found')
export const pad=(x:number)=>('0'+x).slice(-2)
export const frame=(f:Field,n:number)=>'./specimens/bm-'+f.id+'-'+n+'.jpg'
export const here=(s:Site,view:View='cell'):Selection=>({at:s,view})
export const name=(value:number)=>lexicon(value).ko
export const rows=fields.map((field,index)=>field.boxes.map((box,i):Site=>({
  field,box,index,ordinal:i+1,kind:box[4],id:field.id+'/'+(i+1)
})))
export const sites=rows.flat()
export const byClass:Site[][]=labels.map(()=>[])
for(const site of sites)byClass[site.kind].push(site)
export const consensus=(s:Site)=>s.kind!==noAgreement&&s.box.slice(5).every(value=>value===s.kind)
export const varied=sites.filter(s=>!consensus(s))
export const unresolved=byClass[noAgreement]
export const tally=(s:Site)=>{
  const counts=new Map<number,number>()
  for(const value of s.box.slice(5))counts.set(value,(counts.get(value)??0)+1)
  return [...counts].sort((a,b)=>b[1]-a[1]||a[0]-b[0])
}
// 1-based annotation ordinals within each field. The set is manually reviewed.
const featured=[274,160,19,22,2,1,15,8,1,15,83,24,55,42,11,8,12,16,16,6,6,89,2]
export const defaults=rows.map((entries,k)=>entries[featured[k]-1])
export function parse(path:string):Selection{
  const [,key,value]=path.split('/')
  const i=Math.max(0,fields.findIndex(f=>f.id===key))
  const target=key===fields[i].id&&/^\d{1,3}$/.test(value)&&rows[i][Number(value)-1]
  return target?here(target):here(defaults[i],'auto')
}
export function pathFor(p:Selection){
  return 'marrow/'+(p.view==='auto'||p.view==='fit'?p.at.field.id:p.at.id)
}
export const describe=(s:Site)=>'시야 '+pad(s.index+1)+' · '+featureAt(s.field.id)[0]+' · '+s.ordinal
export type Filter='field'|'varied'|'unresolved'|number
export function scope(s:Site,f:Filter){
  return f==='field'?rows[s.index]:f==='varied'?varied:f==='unresolved'?unresolved:byClass[f]
}
export function advance(list:Site[],at:Site,delta:number){
  const index=list.indexOf(at)
  return list[index<0?0:(index+delta%list.length+list.length)%list.length]
}
// The row width is constant in physical units so relative sizes are preserved.
// The panels are independent examples. They do not track a single cell over time.
type Series={title:string;um:number;members:Site[];cue:string}
function series(title:string,um:number,cue:string,...ids:[number,number][]):Series{
  return {title,um,cue,members:ids.map(([i,n])=>rows[i][n-1])}
}
export const tracks:Series[]=[
  series('호중구',30,'일차과립이 많은 전골수구부터 핵이 움푹 들어가는 단계와 분절까지 따라가 보세요.',
    [1,135],[1,69],[0,203],[0,111],[0,29]),
  series('호산구',30,'크고 붉은 과립을 기준으로 핵의 굴곡과 분절을 비교하세요.',
    [1,196],[7,6],[1,197],[1,160]),
  series('호염기구',30,'가려진 핵의 윤곽과 과립의 색, 밀도, 분포를 비교하세요.',
    [1,155],[1,46],[2,24],[10,23]),
  series('적혈구',28,'핵 크기가 줄고 세포질이 푸른색에서 분홍빛으로 바뀌는 과정을 살핍니다.',
    [15,8],[15,2],[15,11],[21,81],[21,16]),
  series('단핵구',32,'단핵모구, 전단핵구와 단핵구의 핵이 접히는 모양과 염색질을 비교하세요.',
    [21,89],[19,1],[20,8]),
  series('거핵세포',92,'거핵세포의 크기와 핵의 모양을 먼저 보고, 작은 혈소판은 원래 시야에서 확대해 보세요.',
    [6,15],[4,2],[10,36])
]
export const firstOf=(k:Label)=>labels.indexOf(k)
export const exemplars=new Map<number,Site>()
for(const track of tracks)for(const site of track.members)exemplars.set(site.kind,site)
for(const group of byClass){
  const key=group[0].kind
  if(!exemplars.has(key))exemplars.set(key,group.find(consensus)??group[0])
}
export function locate(i:number,x:number,y:number){
  let found:Site|undefined,score=Infinity
  for(const site of rows[i]){
    const [l,t,w,h]=site.box
    if(l>x||t>y||x>l+w||y>t+h)continue
    const d=((x-l)/w-.5)**2+((y-t)/h-.5)**2
    if(d<score){found=site;score=d}
  }
  return found
}
