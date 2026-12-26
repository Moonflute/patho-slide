import type {Investigation} from '../cases/investigations.ts'

// A label describes the observation the question asks for. It does not
// diagnose why a reader chose a particular answer.
export const features={
  tissue:'조직 구조',plane:'절단 방향',cell:'세포·핵',stain:'염색 해석',
  control:'대조군',gene:'분자검사',sample:'검체 비교',field:'시야 선택',
  differential:'감별 진단',reading:'표본 분류',other:'기타'
}
export type Feature=keyof typeof features
export const guideFeatures:Record<string,Feature[]>={
  colon:['tissue','plane','tissue','differential'],
  kidney:['tissue','stain','tissue','plane'],
  breast:['tissue','stain','gene','gene'],
  blood:['cell','plane','cell','gene'],
  pancreas:['tissue','plane','stain','tissue'],
  lung:['tissue','stain','gene','gene'],
  plexus:['plane','cell','sample','control']
}
export const panelFeatures:Record<Investigation,Feature[]>={
  'her2-blocks':['cell','gene','sample'],
  'lobular-her2':['control','stain','gene'],
  'gastric-her2':['stain','gene','sample','sample','sample','sample'],
  've1-pattern':['control','stain','stain'],
  've1-sampling':['field','sample','field'],
  've1-sequence':['cell','stain','gene'],
  'braf-melanoma':['stain','stain','gene','gene','gene'],
  'melanoma-pten':['field','stain','sample','stain','control'],
  'gastric-kit':['cell','stain','gene'],
  sdhb:['cell','control','gene'],
  'glioma-idh':['sample','stain','stain','sample','stain','gene'],
  'glioma-arms':['gene','gene','differential'],
  'colon-mmr':['sample','stain','stain','stain','stain','gene'],
  'node-mmr':['cell','stain','sample','sample'],
  'egfr-shift':['sample','stain','stain','sample','differential'],
  'alk-pairs':['cell','stain','gene'],
  'alk-rna':['field','gene','gene','control']
}
export function selectedFeature(reason:string):Feature{
  if(reason==='저배율 구조')return 'tissue'
  return (Object.keys(features) as Feature[]).find(key=>features[key]===reason)??'reading'
}
