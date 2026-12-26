import {labels,type Label} from './source.ts'

const names:Record<Label,string>={
  myelocytic_blast:'골수모구',
  myeloid_precursor_cell:'골수계 전구세포',
  promyelocyte:'전골수구',
  neutrophilic_myelocyte:'호중성 골수구',
  degranulated_neutrophilic_myelocyte:'과립이 적은 호중성 골수구',
  neutrophilic_metamyelocyte:'호중성 후골수구',
  degranulated_neutrophilic_metamyelocyte:'과립이 적은 호중성 후골수구',
  neutrophilic_band:'띠호중구',
  segmented_neutrophil:'분절호중구',
  neutrophil_extracellular_trap:'호중구 세포외 덫 표지',
  eosinophilic_myelocyte:'호산성 골수구',
  eosinophilic_metamyelocyte:'호산성 후골수구',
  eosinophilic_band:'띠호산구',
  segmented_eosinophil:'분절호산구',
  basophilic_myelocyte:'호염기성 골수구',
  basophilic_metamyelocyte:'호염기성 후골수구',
  basophilic_band:'띠호염기구',
  segmented_basophil:'분절호염기구',
  monocytic_blast:'단핵모구',
  promonocyte:'전단핵구',
  monocyte:'단핵구',
  macrophage:'대식세포',
  pseudo_gaucher_cell:'가성 고셔세포',
  phagocytosis:'포식 소견',
  lymphocytic_blast:'림프모구',
  lymphoid_precursor_cell:'림프계 전구세포',
  lymphoidocyte:'림프계 모양 세포',
  prolymphocyte:'전림프구',
  lymphocyte:'림프구',
  plasma_cell:'형질세포',
  proerythroblast:'원적혈모구',
  basophilic_erythroblast:'호염기성 적혈모구',
  polychromatic_erythroblast:'다염성 적혈모구',
  orthochromatic_erythroblast:'정염성 적혈모구',
  erythrocyte:'적혈구',
  promegakaryocyte:'전거핵세포',
  megakaryocyte:'거핵세포',
  micromegakaryocyte:'미세거핵세포',
  thrombocyte:'혈소판',
  giant_platelet:'거대혈소판',
  thrombocyte_aggregate:'혈소판 응집',
  unknown_blast:'계통 미정 모구',
  mitosis:'유사분열상',
  spicule:'골수 입자',
  smudge_cell:'짓눌린 세포',
  damaged_cell:'손상 세포',
  artifact:'인공물',
  technically_unfit:'판독 부적합',
  no_consensus_found:'합의 미도달',
}
type Group=[name:string,start:Label]
const groups:Group[]=[
  ['골수계 · 호중구','myelocytic_blast'],['호산구','eosinophilic_myelocyte'],['호염기구','basophilic_myelocyte'],
  ['단핵구 · 조직구','monocytic_blast'],['림프계','lymphocytic_blast'],['적혈계','proerythroblast'],
  ['거핵세포 · 혈소판','promegakaryocyte'],['기타 · 기술적 소견','unknown_blast']
]
export const branches=groups.map(([name,key],i)=>({
  name,types:labels.slice(labels.indexOf(key),groups[i+1]?labels.indexOf(groups[i+1][1]):undefined)
}))

export function describeLabel(label:number){
  const key=labels[label]
  const en=key[0].toUpperCase()+key.slice(1).replaceAll('_',' ')
  return {key,ko:names[key],en}
}
