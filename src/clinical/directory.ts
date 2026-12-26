import type {Plate} from './plates.ts'
import type {ScanKey} from '../wsi.ts'

export type Entry={
  id:string;title:string;sub:string;tags:string;poster:Plate;reading:ScanKey;topic:string;related:string[]
}
export const studies=[
  {id:'mmr',title:'대장 · MMR과 내부 대조',sub:'MLH1 · PMS2 · MSH2 · MSH6',poster:'mmr-A',reading:'coad',topic:'GI-01',related:[],
    tags:'colorectal carcinoma dMMR pMMR MSI Lynch DNA mismatch repair 대장암 결장 선암 린치 증후군 불일치 복구 결손 소실 고정 불량 MLH1 methylation BRAF'},
  {id:'membrane',title:'신장 · 사구체 기저막',sub:'PAS · PASM · Masson · EM · IF',poster:'spike-B',reading:'ccrcc',topic:'GU-01',related:['pas','if'],
    tags:'신장 사구체 신염 신증후군 immune deposit spike GBM silver 은염색 면역형광 IgG1 메산지움 메산지엄 상피하 침착 전자현미경 면역복합체'},
  {id:'crescent',title:'신장 · 반월체와 침착물',sub:'항GBM · 막성신병증 · PLA2R',poster:'gbm-A',reading:'ccrcc',topic:'GU-01',related:['if','pas'],
    tags:'anti GBM MN PAS PASM 은염색 Masson EM C3 IgG IF 면역형광 선상 과립상 crescent 막성 신병증 사구체신염 면역글로불린 보체'},
  {id:'liver',title:'간 · 섬유화와 가교',sub:'H&E · Masson · Reticulin',poster:'fibrosis-D',reading:'lihc',topic:'HPB-01',related:['9','ret'],
    tags:'간 섬유증 문맥역 세망섬유 그물섬유 마손 삼색염색 담관낭종 소아 fibrosis trichrome bridging septa Batts Ludwig'},
  {id:'pulmonary',title:'폐 · 샘암과 편평 분화',sub:'TTF-1 · Napsin A · p40 · p63',poster:'lung-B',reading:'luad',topic:'TH-03',related:['ck'],
    tags:'폐암 폐선암 편평세포암 허파 비소세포암 NSCLC lung adenocarcinoma squamous carcinoma napsinA NKX2-1 TP63'},
  {id:'mucin',title:'폐 · 점액의 위치',sub:'PAS-D · AB–PAS · Mucicarmine',poster:'mucin-J',reading:'luad',topic:'TH-03',related:['alc','pas'],
    tags:'폐 선암 편평세포암 기관지 mucin PASD Alcian blue ABPAS 점액소 점액염색 뮤시카민 뮤시카르민 알시안블루 글리코겐 봉입 상피 기질'},
  {id:'barrett',title:'식도 · 장상피화생',sub:'Alcian–PAS · Ki-67 · MUC2 · MUC5AC · MUC6',poster:'cle-C',reading:'esca',topic:'GI-04',related:['alc','pas'],
    tags:'바렛식도 술잔세포 원주상피 고블렛세포 알시안 식도염 Barrett esophagus oesophagus intestinal metaplasia pyloric glands goblet mucin'},
  {id:'receptor',title:'유방 · 핵과 세포막',sub:'H&E · ER · PR · HER2',poster:'nst1-B',reading:'brca',topic:'BR-01',related:['her','fish'],
    tags:'유방암 침윤성 유방암 NST hormone receptor estrogen progesterone ERBB2 에스트로겐 프로게스테론 호르몬 수용체'},
  {id:'er-low',title:'유방 · 국소적인 ER 발현',sub:'생검과 절제 · 내부 대조',poster:'er-B',reading:'brca',topic:'BR-01',related:[],
    tags:'유방암 ER low positive core biopsy estrogen receptor 호르몬 약양성 에스트로겐 양성률 불일치 이질성'},
  {id:'lobular',title:'유방 · 침윤성 소엽암',sub:'HER2 IHC · FISH · E-cadherin',poster:'ilc1-B',reading:'brca',topic:'BR-01',related:['her','fish'],
    tags:'ILC E cadherin p120 catenin CTNND1 CDH1 ERBB2 HER2 CEP17 증폭 ISH 소엽성 유방암 침윤소엽암 유전자 세포접착'}
] as const satisfies readonly Entry[]
export type Lesson=typeof studies[number]['id']
export const findStudy=(id:string)=>studies.find(s=>s.id===id)
export function stainPath(reading?:{key:ScanKey;stain?:string}){
  const key=studies.find(s=>s.reading===reading?.key)?.id??reading?.stain
  return key?'stain/'+key:'stain'
}
// Share the original panel with the H-03 stain viewer and old direct links.
export const photoURL=(id:Plate)=>id==='cle-C'?'./lesions/alc.webp':'./specimens/ih-'+id+'.webp'
