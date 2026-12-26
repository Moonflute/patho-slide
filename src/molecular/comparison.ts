import {alignment,ablAlignment,type Pdb} from './structures.ts'

export type Registration={rotate:readonly number[];translate:readonly number[];core:number;rmse:number}
type Study={
  codes:[Pdb,Pdb];ligands:[string,string];fit:Registration;reference:string;caption:string
  reading:[string,string,string]
}
const kras:Study={
  codes:['4OBE','6GOD'],ligands:['GDP','GppNHp'],fit:alignment,
  reference:'Switch I·II를 제외한',
  caption:'독립된 두 결정 구조입니다. GppNHp는 GTP 유사체이며 중간 반응 단계는 표시하지 않습니다.',
  reading:[
    'β 인산과 Lys16은 양쪽에서 가깝습니다. 같은 방향에서 고리와 인산기의 배치를 비교하세요.',
    'Thr35 산소와 Mg²⁺ 사이가 오른쪽에서 좁아집니다. 두 구조의 각도를 같이 돌려 깊이 차이를 확인하세요.',
    'Gly60 질소와 말단 인산 산소를 봅니다. 왼쪽은 β 인산, 오른쪽은 γ 인산이므로 서로 다른 산소입니다.',
  ]
}
const abl:Study={
  codes:['2HYY','2GQG'],ligands:['이매티닙','다사티닙'],fit:ablAlignment,
  reference:'인산 결합 고리와 활성화 분절을 제외한',
  caption:'각각 다른 억제제가 결합한 ABL1 키나아제 도메인입니다. BCR::ABL1 전체 구조와 약물 효능은 이 비교로 알 수 없습니다.',
  reading:[
    'Thr315의 곁사슬 산소와 각 억제제 질소 사이의 거리입니다. 두 구조 모두 이 자리는 트레오닌입니다.',
    'DFG 모티프의 Phe382 곁사슬 끝(CZ)과 αC 나선의 Glu286 Cα를 비교하세요. 두 결정에서 고리가 향하는 방향이 달라집니다.',
    '경첩 부위 Met318의 주사슬 질소를 기준으로 약물 고리의 서로 다른 질소를 비교합니다. 점선은 두 원자의 위치를 잇습니다.',
  ]
}
export function comparison(id:Pdb){
  if(kras.codes.includes(id))return kras
  if(abl.codes.includes(id))return abl
}
