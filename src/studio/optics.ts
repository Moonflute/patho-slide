import {clamp} from '../anatomy.ts'
import {scans,scanNotes,pairFor,type ScanKey} from '../wsi.ts'
import {isLibraryKey,descriptions} from '../scanLibrary.ts'
import {organs} from '../caseCatalog.ts'

// Stage coordinates are micrometres from the upper left of the source scan.
// k is the physical pitch of one CSS pixel. There is no monitor DPI assumption.
export type Position={x:number;y:number}
export type Size={w:number;h:number}
export type Lens=Position&{k:number;angle:number}
export type SlidePose=Lens&{key:ScanKey}
export const powers=[2,4,10,20,40,80] as const
export const scanKeys=Object.keys(scans) as ScanKey[]
export const isScan=(key:unknown):key is ScanKey=>typeof key==='string'&&Object.hasOwn(scans,key)
export function scanTopic(key:ScanKey){
  if(isLibraryKey(key))return descriptions[key].topic
  return organs.find(row=>row[2]===pairFor(key).first)![0]
}
const names:Partial<Record<ScanKey,string>>={
  colon:'대장 · CPTAC',stomach:'위 점막',small:'회장',breast:'유방',coad:'대장 종양',stad:'위 종양',
  ccrcc:'신장 종양',luad:'폐 종양',lihc:'간 종양',brca:'유방 종양',adenoma:'관융모샘종',
  kidney:'신장 겉질',gbm:'교모세포종',pda:'췌장 관선암',melanoma:'흑색종',
  thyroiditis:'림프구성 갑상샘염',bph:'전립샘 과형성',prostatitis:'만성 전립샘염',
  pancreatitis:'급성 췌장염',esophagitis:'만성 식도염',goiter:'다결절성 갑상샘종',myoma:'자궁 평활근종'
}
export const slideName=(key:ScanKey)=>names[key]??scans[key].name
export const stainFor=(_key:ScanKey)=>'H&E'
export const scanNumber=(key:ScanKey)=>String(scanKeys.indexOf(key)+1).padStart(3,'0')
export function kind(key:ScanKey){
  return isLibraryKey(key)?descriptions[key].group:pairFor(key).first===key||key==='ileum'?'정상 참고':'악성'
}
export const slidesFor=(key:ScanKey)=>{
  const first=pairFor(key).first
  return scanKeys.filter(x=>pairFor(x).first===first)
    .sort((a,b)=>['정상 참고','염증','양성','악성'].indexOf(kind(a))-['정상 참고','염증','양성','악성'].indexOf(kind(b)))
}
export const alternative=(key:ScanKey)=>key==='luad'?'alveoli':key==='coad'||key==='adenoma'?'mucosa':pairFor(key).other===key?null:pairFor(key).other
export type Landmark=Position&{title:string;note:string;k:number}
const fieldNames:Record<ScanKey,[string,string]>={
  alveoli:['폐포와 중격','작은 기도와 혈관'],
  mucosa:['샘의 세로 단면','샘의 가로 단면'],
  wall:['점막과 점막하층','고유근층'],
  cortex:['신경망과 핵','조직 가장자리'],
  gbm:['핵과 빈 공간','성긴 조직'],
  skin:['진피 속 관','진피 섬유'],
  melanoma:['진한 띠','핵의 크기'],
  thyroid:['콜로이드','소포의 벽'],
  thca:['소포의 크기','핵의 밀도'],
  pancreas:['소엽 사이 지방','샘꽈리'],
  pda:['세포와 기질','섬유 다발'],
  prostate:['샘과 기질','샘의 윤곽'],
  prad:['세포 밀집부','좁은 내강'],
  bladder:['다발 사이 틈','근육 다발'],
  blca:['상피 가장자리','접힌 상피'],
  ovary:['기질 속 혈관','기질의 방향'],
  ovca:['세포 사이 틈','세포층과 기질'],
  uterus:['내막 기질','내막샘'],
  ucec:['밀집된 샘','방추형 핵'],
  esophagus:['편평상피','상피와 기질'],
  esca:['상피 주름','샘과 기질'],
  cerebellum:['과립층','층의 경계'],
  spleen:['작은 핵 무리','혈구와 핵'],
  thyroiditis:['소포 사이 핵','소포의 크기'],
  pancreatitis:['소엽의 경계','샘꽈리 사이'],
  prostatitis:['작은 핵 무리','주름진 샘'],
  esophagitis:['상피 아래 핵','상피와 유두'],
  bph:['샘의 내강','섬유근성 기질'],
  myoma:['세포 밀집부','교차하는 다발'],
  adenoma:['돌기 중심부','핵과 세포질'],
  goiter:['콜로이드','소포와 중격'],
  colon:['샘의 가로 단면','샘의 세로 단면'],
  stomach:['위샘의 단면','세로로 긴 샘'],
  small:['융모 끝','작은 핵 무리'],
  liver:['간세포판','간세포의 핵'],
  kidney:['사구체','혈관 속 적혈구'],
  lung:['폐포중격','중격 속 혈구'],
  breast:['섬유조직 속 관','지방세포'],
  coad:['겹쳐 보이는 핵','샘과 기질'],
  stad:['혈관과 세포','핵 주변'],
  ileum:['점막 조각','성긴 기질'],
  lihc:['세포질의 색','둥근 빈 공간'],
  ccrcc:['옅은 세포질','혈액과 조직'],
  luad:['세포 군집','옅은 기질'],
  brca:['군집의 경계','기질 속 핵'],
}
export function fields(key:ScanKey):Landmark[]{
  const scan=scans[key]
  return scan.points.map(([x,y],i)=>({x:x*scan.mpp,y:y*scan.mpp,k:.5,title:fieldNames[key][i],note:scanNotes[key][i]}))
}
export function begin(key:ScanKey,n=0):SlidePose{
  const field=fields(key)[n]??fields(key)[0]
  return {key,x:field.x,y:field.y,k:key==='colon'||key==='mucosa'||key==='wall'?1:.5,angle:0}
}
export function limits(key:ScanKey){
  const info=scans[key]
  return {w:info.width*info.mpp,h:info.height*info.mpp}
}
export function constrain(view:SlidePose):SlidePose{
  const {w,h}=limits(view.key)
  const {x,y,k,angle}=view
  if(![x,y,k,angle].every(Number.isFinite))return begin(view.key)
  return {key:view.key,x:clamp(x,0,w),y:clamp(y,0,h),k:clamp(k,.1,Math.max(160,w/20,h/20)),angle:((angle+180)%360+360)%360-180}
}
export function rotate(p:Position,angle:number){
  if(!angle)return p
  const r=angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r)
  return {x:p.x*c-p.y*s,y:p.y*c+p.x*s}
}
export const at=(view:Lens,{w,h}:Size,p:Position)=>{
  const d=rotate({x:(p.x-w/2)*view.k,y:(p.y-h/2)*view.k},-view.angle)
  return {x:view.x+d.x,y:view.y+d.y}
}
export const project=(view:Lens,{w,h}:Size,p:Position)=>{
  const d=rotate({x:(p.x-view.x)/view.k,y:(p.y-view.y)/view.k},view.angle)
  return {x:w/2+d.x,y:h/2+d.y}
}
export function refocus(view:SlidePose,size:Size,target:Position,next:Pick<Lens,'k'|'angle'>,anchor=at(view,size,target)){
  const changed=constrain({...view,...next})
  const dest=at(changed,size,target)
  return constrain({...changed,x:changed.x+anchor.x-dest.x,y:changed.y+anchor.y-dest.y})
}
export function panBy(view:SlidePose,dx:number,dy:number){
  const d=rotate({x:dx*view.k,y:dy*view.k},-view.angle)
  return constrain({...view,x:view.x+d.x,y:view.y+d.y})
}
export function linked(before:SlidePose,after:SlidePose,other:SlidePose){
  // Reproduce the on-screen shift, even when the two scans have different angles.
  const delta=rotate({x:after.x-before.x,y:after.y-before.y},before.angle-other.angle)
  return constrain({...other,x:other.x+delta.x,y:other.y+delta.y,k:after.k,angle:other.angle+after.angle-before.angle})
}
export function oriented(size:Size,angle:number){
  const theta=angle*Math.PI/180,c=Math.abs(Math.cos(theta)),s=Math.abs(Math.sin(theta))
  return {w:size.w*c+size.h*s,h:size.h*c+size.w*s}
}
export function fit(view:SlidePose,box:Size){
  const real=limits(view.key),b=oriented(real,view.angle)
  return constrain({...view,x:real.w/2,y:real.h/2,k:Math.max(b.w/box.w,b.h/box.h)*1.04})
}
export function scaleBar(k:number,width:number){
  const target=Math.min(width*.24,145)*k
  const unit=Math.pow(10,Math.floor(Math.log10(Math.max(1,target))))
  const um=([5,2,1].find(n=>n*unit<=target)??1)*unit
  return {pixels:um/k,um,label:um>=1000?um/1000+' mm':um+' µm'}
}
export const distance=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.y-b.y)
export const lengthLabel=(um:number)=>(um>=1000?(um/1000).toFixed(2)+' mm':um.toFixed(1)+' µm')
export const areaLabel=(square:number)=>square>=1000000?(square/1000000).toFixed(3)+' mm²':Math.round(square).toLocaleString('en-US')+' µm²'
export const powerText=(view:Lens)=>Number((10/view.k).toFixed(view.k>25?2:1))+'×'
export function hashPose(code:string){
  const [name,x,y,k,a]=code.split('/')
  if(!isScan(name))return begin('mucosa')
  if(x===undefined)return begin(name)
  return constrain({key:name,x:Number(x),y:Number(y),k:Number(k),angle:Number(a)||0})
}
export function poseHash(v:SlidePose){
  return [v.key,v.x.toFixed(2),v.y.toFixed(2),v.k.toFixed(5),v.angle.toFixed(2)].join('/')
}
