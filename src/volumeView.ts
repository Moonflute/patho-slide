import {home} from './anatomy.ts'
import {patterns,type TopicCode} from './atlasCatalog.ts'
import type {Source} from './volumeData.ts'

export function initialCamera(topic:TopicCode){
  const type=patterns[topic][0]
  if(type==='blood')return {pitch:1.16,yaw:.25,zoom:1.08}
  const pitch=type==='liver'?.91:type==='kidney'?.82:type==='breast'?.56:type==='villi'?.37:.47
  return {...home,pitch,zoom:1}
}
export const volumeName=(source:Source)=>'topic' in source?
  source.topic+(source.altered?'-alt':''):'colon-'+source.specimen
// Only fill air/fluid when the selected target is itself a space.
export function spaceCast(topic:TopicCode,region:number){
  const type=patterns[topic][0]
  if(region===1)return ['vessel','duct','airway','lung','tubule','spaces'].includes(type)||topic==='GYN-05'
  if(region===2)return type==='crypt'||type==='cordbrain'||type==='kidney'&&topic!=='GU-03'
  return region===4&&type==='blood'
}
