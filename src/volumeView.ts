import {home} from './anatomy.ts'
import {patterns,type TopicCode} from './atlasCatalog.ts'
import type {Source} from './volumeData.ts'

// Orthographic margins of an open block, shared by the live ray caster
// and the precomputed opening view.
export const cutExtent={w:6.4,h:6.49}

// Pitch, yaw and magnification. Look into an opening along its axis,
// or across a thin layer so that the cut face remains visible.
const views:Partial<Record<TopicCode,[number,number,number]>>={
  'GI-03':[.69,.34,1.016],'GI-04':[.31,.426,1.025],'GI-06':[.538,-.372,1],
  'GI-07':[.46,.36,1.017],'GI-09':[.866,.251,1.161],'GI-10':[.589,.47,1.01],
  'GI-11':[.63,-.393,1.031],'GI-12':[.52,.661,1.09],
  'HPB-01':[.91,.237,1.06],'HPB-02':[.83,.568,1.04],'HPB-03':[.683,-.251,1.036],
  'HPB-04':[.586,.282,1.031],'HPB-05':[.461,.37,1.14],'HPB-07':[.697,.549,1.054],
  'CV-01':[.632,.272,1.265],'CV-02':[.323,.386,1.191],'CV-03':[.389,-.57,1],
  'CV-04':[.296,-.379,1.097],'CV-05':[.271,.374,1.144],
  'HEM-01':[.919,.207,1.231],'HEM-04':[.837,-.376,1.057],'HEM-05':[.733,.326,1.061],
  'HEM-06':[.564,-.326,1.059],'TH-01':[.445,.54,1.154],'TH-02':[.42,-.229,1.011],
  'TH-04':[.618,-.455,1.012],'TH-05':[.313,.35,1.061],'TH-06':[.788,.142,1.201],
  'ENT-01':[.372,-.263,1.067],'ENT-02':[.381,.61,1.246],'ENT-04':[.993,.352,1.045],
  'ENT-05':[.35,.6,1.074],'ENT-06':[.28,-.251,1.049],'ENT-07':[.693,.565,1.093],
  'GU-02':[.632,.401,1.013],'GU-03':[.753,-.381,1.085],
  'GU-04':[.83,.488,1.106],'GU-05':[.38,-.381,1.038],'GU-06':[.699,-.31,1.15],
  'AND-01':[.696,.31,1.06],'AND-02':[.672,.381,1.021],'AND-03':[.627,-.242,1.04],
  'AND-04':[.412,.468,1.005],'GYN-01':[.429,.401,1.03],'GYN-02':[.31,.345,1.061],
  'GYN-03':[.927,.18,1.068],'GYN-04':[.354,-.39,1.031],'GYN-05':[.991,.213,1.344],
  'GYN-08':[.832,.32,1.194],'BR-02':[.315,-.236,1.169],'BR-03':[.814,-.318,1.167],
  'EN-03':[.814,.275,1.102],'EN-04':[.27,.253,1.062],
  'SK-01':[.33,.348,1.063],'SK-02':[.192,-.131,1.126],'SK-03':[.571,.237,1.039],
  'SK-04':[.272,.221,1.069],'MSK-02':[.224,.496,1.082],'MSK-04':[.315,-.469,1.023],
  'NM-01':[.69,-.256,1.071],'NM-02':[.673,.261,1.03],
  'CNS-01':[.314,-.235,1.074],'CNS-02':[.253,.315,1.067],'CNS-03':[1.102,.159,1.194],
  'CNS-04':[.239,.371,1.066],'CNS-05':[.47,-.29,1.071],
  'EYE-01':[.418,.619,1.279],'EYE-02':[.392,-.306,1.076],'EYE-03':[.234,.318,1.113],
  'EYE-04':[.673,.323,1.206],'EYE-05':[.27,.312,1.108],
}
export function initialCamera(topic:TopicCode){
  const preset=views[topic]
  if(preset)return {pitch:preset[0],yaw:preset[1],zoom:preset[2]}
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
  if(region===1)return ['vessel','duct','airway','lung','tubule','spaces'].includes(type)||topic==='GYN-05'||topic==='GYN-08'
  if(region===2)return type==='crypt'||type==='cordbrain'||type==='kidney'&&topic!=='GU-03'
  return region===4&&type==='blood'
}
