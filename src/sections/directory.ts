import type {Tissue} from './grids.ts'

// No image or volume imports. Shared by the home shelf, atlas and microscope.
export const series=[
  {id:'lobule',organ:'mammary-gland',scan:'breast',name:'유방 종말관소엽단위',short:'유방',method:'KRT8 광시트 형광',topic:'BR-01',
    search:'사람 유선 종말관 소엽 단위 관강 상피 내강 TDLU terminal duct lobular unit mammary gland lobule breast CK8 keratin luminal epithelium light sheet S-BIAD1136'},
  {id:'tubule',organ:'kidney',scan:'kidney',name:'신장 세뇨관과 간질',short:'신장',method:'연속 블록면 전자현미경',topic:'GU-01',
    search:'사람 콩팥 신세관 신장 세뇨관 간질 생검 kidney renal tubule interstitium SBF-SEM S-BIAD4204'},
  {id:'acinus',organ:'pancreas',scan:'pancreas',name:'췌장 외분비 조직',short:'췌장',method:'방사광 미세 CT',topic:'HPB-06',
    search:'사람 이자 췌장 샘꽈리 선방 도관 내분비 외분비 랑게르한스섬 인슐린 pancreas pancreatic exocrine acinus acini islet SRµCT X-ray S-BIAD2917'}
] as const satisfies ReadonlyArray<{id:Tissue;organ:string;scan:string;short:string;name:string;method:string;topic:string;search:string}>
export const tissueFor=(organ?:string)=>series.find(s=>s.organ===organ)
export const describe=(slug?:string)=>series.find(s=>s.id===slug)??series[0]
export const tissuePath=(id:Tissue)=>'anatomy/tissue/'+id
export const tissueTitle='인체 조직 3D'
