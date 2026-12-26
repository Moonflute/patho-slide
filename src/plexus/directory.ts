export const plexusTitle='대장 신경총 3D'
export const specimens=[
  {id:'donor',label:'기증 대조군',topic:'근층간신경총의 세포체와 신경섬유',en:'Myenteric plexus'},
  {id:'margin',label:'근위 절제연',topic:'신경절과 이어지는 섬유 다발',en:'Proximal margin'},
  {id:'transition',label:'이행부',topic:'선형 신호와 점상 신호',en:'Transition zone'},
  {id:'distal',label:'원위부',topic:'근육층의 배경과 신경절의 구별',en:'Distal colon'}
] as const
export type Specimen=typeof specimens[number]['id']
export const sampleFor=(value?:string)=>specimens.find(s=>s.id===value)??specimens[0]
export const itemPath=(key:Specimen)=>'anatomy/plexus/'+key
export const source=(name:string)=>'./specimens/plexus/'+name
export const plexusTags='대장 결장 직장 장신경계 근육층사이신경얼기 아우어바흐 Auerbach enteric 신경절세포 소아 선천성 거대결장증 히르슈스프룽병 Hirschsprung HSCR 무신경절증 aganglionosis 면역형광 공초점 HuC/D ChAT nNOS 칼레티닌 칼레티닌염색 calretinin AChE 아세틸콜린에스터레이스 생검'
