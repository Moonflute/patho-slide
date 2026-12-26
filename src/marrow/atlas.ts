import type {Label} from './source.ts'
import {describeLabel} from './names.ts'
import type {Family} from '../blood/samples.ts'

// Original annotation labels, including technical labels. These are not the
// 33 classes of the separate machine-learning experiment in the study.
type Description=[look:string,pitfall:string]
const notes:Record<Label,Description>={
  myelocytic_blast:['큰 핵 안에서 고운 염색질과 핵소체를 살피고, 좁은 세포질에 과립이나 막대 모양 봉입체가 있는지 봅니다.','세포질 과립이 적으면 림프모구와 겹칩니다. 계통 확인에 MPO와 면역표현형을 함께 봅니다.'],
  myeloid_precursor_cell:['핵소체, 핵의 편재, 일차과립과 특이과립이 어느 정도 보이는지 차례로 살핍니다.','원자료가 넓은 범주로 남긴 경우입니다. 특정 성숙 단계로 단정하지 않습니다.'],
  promyelocyte:['푸른 세포질에 짙은 자주색 일차과립이 모여 있는지 봅니다. 핵은 크고 핵소체가 남아 있을 수 있습니다.','일반 전골수구도 과립이 많습니다. 이 세포 이름만으로 APL을 뜻하지 않습니다.'],
  neutrophilic_myelocyte:['원형 또는 난원형의 치우친 핵, 응축되기 시작한 염색질과 고운 특이과립을 찾습니다.','후골수구와 비교해 핵의 한쪽이 얼마나 뚜렷하게 패였는지 봅니다.'],
  degranulated_neutrophilic_myelocyte:['핵의 위치와 모양을 먼저 보고 같은 시야의 다른 골수구와 과립 밀도를 비교합니다.','염색 상태나 도말 과정도 영향을 줍니다. 저과립 소견 하나로 이형성을 진단할 수 없습니다.'],
  neutrophilic_metamyelocyte:['핵의 한쪽이 들어가 콩팥 모양이 되고 염색질이 더 짙게 뭉칩니다.','핵이 더 길고 깊게 굽어 U자 모양을 이루는 띠호중구와 비교합니다.'],
  degranulated_neutrophilic_metamyelocyte:['창백해 보이는 세포질에서 남은 과립을 찾고 함입된 핵 윤곽을 따라갑니다.','회청색 세포질과 느슨한 염색질을 보이는 단핵구도 비교합니다.'],
  neutrophilic_band:['끝에서 끝까지 굽어진 핵의 두께와 연속성을 따라갑니다. 핵 사이가 가는 실처럼 좁아지는지 봅니다.','띠형과 분절형은 연속적인 변화입니다. 경계 사례에서는 개별 기록이 다를 수 있습니다.'],
  segmented_neutrophil:['짙은 핵엽 사이의 가는 연결부와 담홍색 세포질의 미세한 과립을 찾습니다.','세포가 겹친 부분에서는 서로 다른 세포의 핵을 한 세포의 엽으로 세기 쉽습니다.'],
  neutrophil_extracellular_trap:['세포 밖으로 늘어진 그물 모양의 보랏빛 물질을 따라갑니다. 연구팀이 부여한 형태 분류입니다.','도말 중 늘어난 핵 물질과 겹쳐 보입니다. 이 영상만으로 NET 형성 기전을 증명할 수 없습니다.'],
  eosinophilic_myelocyte:['둥글거나 타원형인 핵 옆에 주황빛 특이과립과 더 짙은 미성숙 과립이 섞여 있는지 봅니다.','호중성 골수구의 더 작고 옅은 과립과 비교합니다.'],
  eosinophilic_metamyelocyte:['붉은 과립 사이에서 한쪽이 움푹 들어간 핵을 찾습니다.','과립이 핵의 가장자리를 가릴 수 있습니다. 여러 초점이 없는 단일 스캔이라는 점을 감안합니다.'],
  eosinophilic_band:['크고 주황빛을 띠는 과립 안쪽에서 연속된 띠 모양 핵을 찾습니다.','겹친 핵엽을 따라갈 때 가는 연결부가 있는지 다시 봅니다.'],
  segmented_eosinophil:['흔히 두 엽인 핵과 크기가 비교적 고른 붉은 특이과립을 함께 봅니다.','호염기구의 과립은 청자색이고 핵 위를 덮는 경우가 많습니다.'],
  basophilic_myelocyte:['분엽이 뚜렷하지 않은 핵과 굵고 청자색인 과립을 찾습니다.','과립의 색과 크기만으로 비만세포와 구별하기 어렵습니다. 핵 위치와 윤곽도 살핍니다.'],
  basophilic_metamyelocyte:['자주색 과립 사이로 부분적으로 들어간 핵 윤곽이 보이는지 확인합니다.','촘촘한 과립 아래에서 가려진 핵의 연결을 추정해 분엽 수를 정하지 않습니다.'],
  basophilic_band:['불규칙한 짙은 과립과 길게 굽은 핵의 연속성을 함께 살핍니다.','염색 과정에서 과립이 빠진 듯한 빈 공간이 남을 수 있습니다.'],
  segmented_basophil:['굵고 불균일한 자주색 과립의 분포를 보고 그 사이로 나뉜 핵엽을 따라갑니다.','호산구와 비교할 때 색조뿐 아니라 과립이 핵 경계를 얼마나 가리는지도 봅니다.'],
  monocytic_blast:['부드러운 염색질과 핵소체, 넓고 푸른 세포질과 돌기 또는 공포가 있는지 봅니다.','골수모구나 전단핵구와 형태가 겹칩니다. CD64, CD14, lysozyme 등의 발현 양상을 같이 검토합니다.'],
  promonocyte:['깊게 접히거나 패인 핵과 비교적 고운 염색질, 회청색 세포질의 미세한 과립을 찾습니다.','성숙 단핵구와 구분이 어려울 수 있습니다. 단핵구 분화를 보이는 AML에서는 모구에 준해 계수합니다.'],
  monocyte:['접힌 핵 안의 성긴 염색질과 넓은 회청색 세포질, 작은 공포를 살핍니다.','핵소체가 뚜렷하고 염색질이 고우면 미성숙 단계도 함께 검토합니다.'],
  macrophage:['큰 세포 안에서 치우친 핵, 풍부한 세포질과 다양한 내용물의 공포를 찾습니다.','단순한 세포 중첩과 세포 안에 포획된 물질을 구별해 봅니다.'],
  pseudo_gaucher_cell:['핵이 한쪽으로 밀리고 세포질에 옅은 결이나 구겨진 종이 같은 무늬가 있는지 봅니다.','세포 교체가 빠른 상황에서 보일 수 있습니다. 유전성 고셔병은 별도의 임상·효소 평가가 필요합니다.'],
  phagocytosis:['큰 세포의 경계 안에 다른 세포나 파편이 둘러싸여 있는지 봅니다.','하나의 포식 소견으로 혈구탐식성 림프조직구증을 진단할 수 없습니다.'],
  lymphocytic_blast:['핵이 차지하는 비율, 비교적 고운 염색질, 핵소체와 얇은 세포질을 확인합니다.','B계열과 T계열 구분에는 세포질·표면 CD3, CD19와 다른 B계열 표지자 등을 종합합니다.'],
  lymphoid_precursor_cell:['주위 림프구와 핵 크기, 염색질 질감, 세포질 폭을 비교합니다.','정상 B계열 전구세포도 모구처럼 보일 수 있습니다. 면역표현형의 연속성을 함께 봅니다.'],
  lymphoidocyte:['원자료의 Lymphoidocyte 표지를 유지했습니다. 핵과 세포질의 비율을 다른 림프계 표지와 비교합니다.','연구의 통합 분류에서는 기타 세포에 포함됩니다. 특정 계통이나 종양성을 전제하지 않습니다.'],
  prolymphocyte:['성숙한 작은 림프구와 비교해 크기와 핵소체의 뚜렷함을 확인합니다.','형태를 기술한 분류입니다. 이 세포만으로 림프증식성 질환을 분류할 수 없습니다.'],
  lymphocyte:['짙게 뭉친 염색질, 둥근 핵과 그 바깥의 좁은 세포질을 찾습니다.','작은 림프모구와 크기가 겹칩니다. 염색질과 핵소체를 같이 봅니다.'],
  plasma_cell:['치우친 핵, 굵게 배열된 염색질, 푸른 세포질과 핵 옆의 밝은 부위를 살핍니다.','형태로 경쇄 제한을 판정할 수 없습니다. 반응성 변화에서도 형질세포가 보입니다.'],
  proerythroblast:['큰 둥근 핵과 핵소체, 짙은 청색 세포질을 찾고 핵 옆의 옅은 부분을 확인합니다.','다른 계통의 모구와 겹칠 수 있습니다. 주변 적혈계 성숙 단계가 함께 보이는지 확인합니다.'],
  basophilic_erythroblast:['둥근 핵의 굵어진 염색질과 균일하게 짙푸른 세포질을 봅니다.','원적혈모구에 비해 크기가 작아지고 핵소체가 덜 두드러지는 경향이 있습니다.'],
  polychromatic_erythroblast:['짙게 응축되는 핵과 회청색에서 분홍빛이 섞인 세포질을 살핍니다.','헤모글로빈 축적과 잔여 RNA가 함께 색조에 영향을 줍니다. 주변 성숙 적혈구를 기준으로 봅니다.'],
  orthochromatic_erythroblast:['작고 매우 짙은 핵과 성숙 적혈구에 가까운 분홍빛 세포질을 찾습니다.','핵 크기가 작은 림프구와 혼동될 때는 핵의 농축과 세포질의 색을 함께 봅니다.'],
  erythrocyte:['핵이 없는 원반형 윤곽과 가운데가 옅은 부분을 살핍니다. 인접한 세포의 상대 크기를 재는 기준입니다.','도말 두께와 겹침에 따라 중앙의 창백한 부분이 달라집니다. 일부만 표지된 자료입니다.'],
  promegakaryocyte:['큰 세포에서 핵이 접히거나 갈라지기 시작하는지, 푸른 세포질에 과립이 생기는지 봅니다.','성숙 거핵세포보다 과립이 적을 수 있습니다. 다른 큰 미성숙 세포와 구분합니다.'],
  megakaryocyte:['주위 골수세포보다 훨씬 큰 윤곽, 다엽성 핵과 넓은 과립성 세포질을 따라가 봅니다.','도말 과정에서 경계가 찢어지거나 핵만 남을 수 있습니다. 핵엽을 여러 세포로 세지 않습니다.'],
  micromegakaryocyte:['주변 골수계 세포와 크기를 대조하고 작고 둥글거나 분엽이 적은 핵과 과립성 세포질을 살핍니다.','필요하면 CD41·CD61 등을 참고합니다. 이 표지 하나로 이형성 질환을 진단할 수 없습니다.'],
  thrombocyte:['적혈구보다 훨씬 작은 무핵 조각에 보랏빛 과립이 모여 있는지 봅니다.','염색 침전물과 비교하고 같은 초점에 있는지 확인합니다. 혈소판은 선택적으로 표지됐습니다.'],
  giant_platelet:['근처 적혈구만큼 크거나 더 큰 무핵 조각에서 중앙의 과립과 옅은 주변부를 살핍니다.','유핵세포의 세포질 조각 또는 작은 혈소판이 뭉친 것과 구별합니다.'],
  thrombocyte_aggregate:['뭉친 자색 물질의 가장자리에서 개별 혈소판의 경계를 찾아봅니다.','응집이 있는 상황에서 보이는 혈소판의 개수를 실제 혈중 수치로 환산할 수 없습니다.'],
  unknown_blast:['미세한 염색질과 핵소체를 확인하고 세포질의 양과 과립 유무를 기록합니다.','모구로 보이더라도 계통을 형태로 정할 수 없는 경우입니다. 혼합표현형백혈병과 동의어가 아닙니다.'],
  mitosis:['짙고 굵게 응축된 염색체의 배열과 두 방향으로 벌어지는 양상을 봅니다.','핵 파편이나 짓눌린 세포와 비교합니다. 단일 분열상으로 증식률을 추정하지 않습니다.'],
  spicule:['세포가 조밀하게 모인 진한 부위에서 주변의 얇게 펴진 부분까지 따라가 봅니다.','입자 가운데는 여러 겹이 겹쳐 개별 세포 판독에 적합하지 않을 수 있습니다.'],
  smudge_cell:['세포질 경계가 사라지고 핵 물질이 끌리거나 퍼진 부분을 찾습니다.','도말 과정에서도 생길 수 있습니다. 하나의 짓눌린 세포로 특정 림프계 질환을 진단하지 않습니다.'],
  damaged_cell:['핵과 세포질의 일부가 소실되거나 찌그러져 원래 윤곽이 남아 있는지 살핍니다.','남은 일부 구조에서 정상적인 핵 형태를 추정해 세부 분류하지 않습니다.'],
  artifact:['주변 혈구와 색과 경계가 다른 얼룩이나 침전물, 도말 자국을 살펴봅니다.','세포 안의 과립처럼 보이더라도 인접 세포 밖에 같은 입자가 보이는지 확인합니다.'],
  technically_unfit:['겹침, 초점, 도말의 두께와 손상 여부를 먼저 점검합니다.','원자료에 개별 제외 사유가 기록된 것은 아닙니다. 분류 연습에서는 제외됩니다.'],
  no_consensus_found:['같은 위치에 남은 판독 기록을 나란히 확인하고 어떤 형태가 서로 겹쳐 보이는지 짚어봅니다.','원자료에서는 최종 분류를 정하지 않았습니다. 아래 기록 중 빈도가 높은 답도 정답으로 처리하지 않습니다.']
}

export {branches} from './names.ts'
export function lexicon(label:number){
  const tag=describeLabel(label)
  const [look,pitfall]=notes[tag.key]
  return {...tag,look,pitfall}
}
export function peripheral(t:number):Family|undefined{
  if(t===7||t===8)return 'neutrophil'
  if(t===13)return 'eosinophil'
  if(t===17)return 'basophil'
  if(t>=2&&t<=6)return 'ig'
  if(t===20)return 'monocyte'
  if(t===28)return 'lymphocyte'
  if(t>=30&&t<34)return 'erythroblast'
  if(t===38||t===39)return 'platelet'
}
export const order=['cml','granules','band','micro','giants','phagocyte','precursor','myeloid','spicule','lymphoid','advanced','ball','plasma','bcell','tall','erythroid','mixed','aml','monoblast','histiocyte','discordant','monocytic','apl'] as const
type FieldName=typeof order[number]
export const feature:Record<FieldName,[string,Label]>={
  cml:['호중구 성숙 단계','neutrophilic_myelocyte'],
  granules:['과립 색과 분엽','segmented_eosinophil'],
  band:['띠형과 분절형','neutrophilic_band'],
  micro:['미세거핵세포','micromegakaryocyte'],
  giants:['거핵세포 군집','megakaryocyte'],
  phagocyte:['가성 고셔세포','pseudo_gaucher_cell'],
  precursor:['전거핵세포','promegakaryocyte'],
  myeloid:['호산성 골수구','eosinophilic_myelocyte'],
  spicule:['골수 입자 가장자리','spicule'],
  lymphoid:['전골수구와 골수구','promyelocyte'],
  advanced:['모구와 성숙 세포','lymphocytic_blast'],
  ball:['림프모구 군집','lymphocytic_blast'],
  plasma:['모구와 도말 손상','smudge_cell'],
  bcell:['림프모구와 겹침','lymphocytic_blast'],
  tall:['림프모구의 핵','lymphocytic_blast'],
  erythroid:['적혈모구 성숙 단계','proerythroblast'],
  mixed:['여러 계통의 형태','lymphocytic_blast'],
  aml:['골수모구와 단핵모구','myelocytic_blast'],
  monoblast:['단핵모구의 세포질','monocytic_blast'],
  histiocyte:['대식세포와 혈소판','macrophage'],
  discordant:['판독 차이','no_consensus_found'],
  monocytic:['단핵모구의 핵','monocytic_blast'],
  apl:['모구와 분열상','mitosis']
}
export function featureAt(id:string){return feature[id as FieldName]}
