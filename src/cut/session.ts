import {clamp,specimens,type Cut,type Camera,type View,type Stain} from '../anatomy.ts'
import {defaultAngle,isOrgan,type TopicCode} from '../atlasCatalog.ts'
import type {Source} from '../volumeData.ts'
import {bounded,cameraFor,outline} from './geometry.ts'

export type Topic='GI-01'|TopicCode
export const dyes:Record<Stain,string>={
  'H&E':'H&E',PAS:'PAS',AB:'Alcian blue','AB-PAS':'Alcian blue–PAS',MC:'Mucicarmine',MT:'Masson trichrome'
}
// The three most common starting sections have a lightweight still in the
// exact opening camera. All other angles come only from the volume worker.
export const poses={'GI-01':'colon-normal','GU-01':'GU-01','TH-03':'TH-03'} as const
export function opening(s:State){
  if(!Object.hasOwn(poses,s.topic)||!s.open||s.variant!==0||s.stain!=='H&E')return
  const {cut,camera}=make(s.topic)
  if(s.cut.angle!==cut.angle||s.cut.position!==50||s.cut.azimuth||
    s.camera.yaw!==camera.yaw||s.camera.pitch!==camera.pitch||s.camera.zoom!==camera.zoom)return
  return './specimens/'+poses[s.topic as keyof typeof poses]+'-section.webp'
}
export const colon=['정상','과형성 용종','SSL','관상선종']
export const valid=(s:string):s is Topic=>s==='GI-01'||isOrgan(s)
export type State={
  topic:Topic;variant:number;stain:Stain;cut:Cut;camera:Camera;view:View;open:boolean;mark:boolean
}
export function make(topic:Topic,variant=0):State{
  const cut={angle:isOrgan(topic)?defaultAngle(topic):0,azimuth:0,position:50}
  return {topic,variant,stain:'H&E',cut,view:{u:0,v:0,zoom:200},camera:cameraFor(cut),open:true,mark:true}
}
export function block(topic:Topic,variant:number):Source{
  return isOrgan(topic)?{topic,altered:!!variant}:{specimen:specimens[variant]}
}
const wrap=(n:number,m:number)=>(n%m+m)%m
const precision=(n:number)=>Math.round(n*10000)/10000
export function pathFor(s:State){
  const {cut,view,camera}=s
  const pose=[s.variant,Object.keys(dyes).indexOf(s.stain),cut.angle,cut.azimuth??0,cut.position,
    view.zoom,view.u,view.v,wrap(camera.yaw,Math.PI*2),camera.pitch,camera.zoom,+s.open,+s.mark]
  return 'cut/'+s.topic+'/'+pose.map(precision).join(',')
}
export function read(path:string){
  const [key,code='']=path.split('/')
  const s=make(valid(key)?key:'GI-01',key==='GI-02'?3:0)
  if(code.length>150||!/^[-0-9.,]+$/.test(code))return s
  const parts=code.split(',')
  const values=parts.map(Number)
  if(parts.length!==13||parts.includes('')||!values.every(Number.isFinite))return s
  const [variant,stain,angle,azimuth,position,zoom,u,v,yaw,pitch,scale,open,mark]=values
  s.variant=clamp(Math.round(variant),0,isOrgan(s.topic)?1:3)
  s.stain=(Object.keys(dyes)[stain] as Stain)||'H&E'
  s.cut={angle:clamp(Math.round(angle),0,90),position:clamp(Math.round(position),0,100),azimuth:wrap(Math.round(azimuth),360)}
  s.camera={yaw:wrap(yaw,Math.PI*2),pitch:clamp(pitch,-Math.PI/2,Math.PI/2),zoom:clamp(scale,.52,2.8)}
  s.view=bounded(outline(s.cut),{zoom:clamp(zoom,18,1200),u:clamp(u,-6,6),v:clamp(v,-6,6)})
  s.open=open!==0;s.mark=mark!==0
  return s
}
