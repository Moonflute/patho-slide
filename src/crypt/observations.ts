import type {CryptId} from './directory.ts'

export type Field={key:string;name:string;figure:string;relation:string;caption:string;inspect?:string[]}
type Lesson={
  label:string;title:string;probe:string;signal:string
  fields:Field[]
  question:string;options:string[];correct:number;feedback:string
}

const plane='같은 재구성의 광학 단면'
const near='인접 조직의 절편 · 같은 위치를 맞춘 사진이 아닙니다.'
const series='같은 원그림의 재구성'
const annotation='하늘색은 PAFhy 신호와 세포 크기로 저자가 표시한 호중구입니다.'
export const lessons:Record<CryptId,Lesson>={
  straight:{
    label:'점막 구조',title:'곧은 대장샘과 술잔세포',
    probe:'샘을 돌리며 녹색 점액이 내강을 따라 배열되는 모습을 보세요.',
    signal:'녹색은 다당류에 반응하는 PAFhy 형광입니다. 술잔세포 안의 점액과 얇은 기저막을 구분하세요.',
    fields:[
      {key:'plane',name:'광학 단면',figure:'3B',relation:plane,
        caption:'왼쪽 점선 안의 샘을 오른쪽에서 확대한 모습입니다. 빨간 화살촉은 술잔세포 점액, 주황색은 기저막, 노란색은 호중구 과립을 가리킵니다.',
        inspect:['직교 단면','샘 확대']},
      {key:'tissue',name:'점막 전체',figure:'3B',relation:series,
        caption:'사람 대장 점막의 3D 재구성입니다. 여러 샘이 비슷한 방향으로 나란히 뻗는 모습과 왼쪽 아래 100 μm 눈금을 확인하세요.'},
      {key:'crypt',name:'샘 분리',figure:'3C',relation:'한 샘을 단계별로 분리해 표시',
        caption:'왼쪽부터 조직 내 위치, 배경과 겹친 샘, 분리한 샘, 샘 안쪽의 점액 순입니다. 형광은 샘 전체의 세포 경계를 뜻하지 않습니다.',
        inspect:['점막 안의 위치','한 샘과 점액']},
      {key:'mpo',name:'MPO 대조',figure:'3D',relation:'별도 형광 시야 · 점막 고유판 부근',
        caption:'노란 화살촉에서 녹색 PAFhy와 붉은 MPO 신호를 대조하세요. 호중구의 과립도 PAFhy 양성일 수 있습니다. PI는 핵을 보여 줍니다.'}
    ],
    question:'샘 옆의 작은 녹색 신호를 해석할 때 무엇을 함께 봐야 할까요?',
    options:['녹색이면 모두 술잔세포의 점액이다.','세포의 위치와 모양, MPO 신호를 함께 본다.','녹색의 밝기로 이형성을 판정한다.'],correct:1,
    feedback:'PAFhy는 점액과 기저막, 일부 호중구 과립까지 보여 줍니다. MPO 대조의 노란 화살촉이 단서입니다.'
  },
  cryptitis:{
    label:'궤양성 대장염',title:'샘염과 술잔세포 점액 감소',
    probe:'두 갈래의 아래쪽을 돌려 보며 하늘색 점들이 모인 곳을 찾으세요.',
    signal:annotation+' 이 그림은 샘 주변의 호중구도 포함합니다.',
    fields:[
      {key:'plane',name:'광학 단면',figure:'5A',relation:plane,
        caption:'오른쪽 위 166 μm와 아래 279 μm의 샘을 비교하세요. 아래쪽 빨간 화살촉 부근에 밝은 점액 신호가 줄어 있습니다.',
        inspect:['166 μm','279 μm']},
      {key:'he',name:'H&E',figure:'5A',relation:near,
        caption:'고유판에 염증세포가 많습니다. 저자들은 이 유리 슬라이드에서 전형적 샘염을 찾지 못했습니다. 상피 안과 주변 고유판을 구분하세요.',
        inspect:['저배율','확대 부위']},
      {key:'pas',name:'PAS',figure:'5A',relation:near,
        caption:'자홍색 점액이 남은 샘과 인접한 샘을 대조하세요. 절편에서 점액량 차이가 보이더라도 회전 영상 속 특정 샘을 지목할 수 없습니다.',
        inspect:['저배율','확대 부위']},
      {key:'tissue',name:'점막 전체',figure:'5A',relation:series,
        caption:'왼쪽은 점막 전체입니다. 오른쪽에서 회색 조직 속 녹색 두 갈래 샘이 어디에 놓이는지 보세요.'}
    ],
    question:'전형적인 샘염을 확인하는 핵심 소견은 무엇인가요?',
    options:['고유판에만 있는 림프구','샘 간격의 변화','샘 상피 안으로 들어간 호중구'],correct:2,
    feedback:'샘염은 상피 안의 호중구를 확인합니다. 고유판의 염증이나 점액 감소만으로 확정할 수 없습니다. 이 연구의 인접 절편에서도 전형적인 모습이 보이지 않았습니다.'
  },
  abscess:{
    label:'궤양성 대장염',title:'샘 안에 모인 호중구와 샘농양',
    probe:'휘어진 샘의 바닥부터 위쪽까지 하늘색으로 이어지는 부분을 따라가세요.',
    signal:annotation+' 여기서는 미세농양과 이어지는 호중구만 표시했습니다.',
    fields:[
      {key:'plane',name:'광학 단면',figure:'5B',relation:plane,
        caption:'샘 전체에서 빨간 화살촉의 높이를 찾으세요. 244 μm와 282 μm의 단면을 오가며 같은 샘의 내강과 벽이 어떻게 달라지는지 보세요.',
        inspect:['244 μm','282 μm']},
      {key:'he',name:'H&E',figure:'5B',relation:near,
        caption:'오른쪽 확대 부위에서 심한 염증과 샘의 파괴를 보세요. 이 절편에서는 저자들도 전형적인 샘농양을 확인하지 못했습니다.',
        inspect:['저배율','확대 부위']},
      {key:'pas',name:'PAS',figure:'5B',relation:near,
        caption:'저배율에서 남아 있는 샘의 점액과 파괴된 부위를 구분하세요. 이 사진에도 회전 영상과 같은 전형적인 샘농양이 나타나지 않습니다.',
        inspect:['저배율','확대 부위']},
      {key:'tissue',name:'점막 전체',figure:'5B',relation:series,
        caption:'왼쪽 점막에서 하나의 휘어진 샘을 골라 오른쪽에 녹색으로 강조했습니다. 눈금은 100 μm입니다.'},
      {key:'examples',name:'다른 샘',figure:'5C',relation:'같은 논문에 실린 별개 예시 두 개',
        caption:'두 예시에서 각각 녹색 원신호와 하늘색 호중구 분포를 비교하세요. 두 번째 샘에서는 아래쪽에 집중되어 있습니다.',
        inspect:['첫째 샘','둘째 샘']}
    ],
    question:'인접 H&E에서 전형적인 샘농양이 보이지 않을 때 가장 타당한 설명은 무엇인가요?',
    options:['다른 절단 위치와 샘의 파괴 정도를 함께 고려한다.','3D에서도 샘농양이 없다고 확정한다.','하늘색으로 보이는 점은 모두 미생물이다.'],correct:0,
    feedback:'샘농양의 단서는 샘 내강에 모인 호중구입니다. 이 연구에서는 조직 파괴와 관찰 위치 차이를 고려해야 합니다. 절편 하나로 전체 샘의 상태를 단정할 수 없습니다.'
  },
  twist:{
    label:'궤양성 대장염',title:'함께 비틀리는 네 개의 대장샘',
    probe:'한 색을 정한 뒤 샘을 돌려 다른 세 샘과 어떻게 감기는지 보세요.',
    signal:'빨강, 초록, 파랑, 노랑은 각각 분리한 샘의 표면입니다. 색은 샘을 구분하기 위해 저자가 붙였습니다.',
    fields:[
      {key:'separate',name:'샘별 분리',figure:'8A',relation:'위에는 원래 위치, 아래에는 각 샘의 표면',
        caption:'왼쪽부터 빨강, 초록, 파랑, 노랑 순입니다. 각각의 샘을 선택해 휜 방향을 본 뒤 전체 회전 영상에서 다시 찾으세요.',
        inspect:['빨강','초록','파랑','노랑']},
      {key:'crypt',name:'함께 보기',figure:'8A',relation:'같은 네 샘의 재구성과 표면',
        caption:'서로 이웃한 샘들이 같은 방향으로 감깁니다. 저자들은 이를 나선 계단 모양의 샘으로 기술했습니다.'},
      {key:'tissue',name:'점막 전체',figure:'8A',relation:series,
        caption:'공초점 형광 현미경으로 재구성한 점막입니다. 녹색은 PAFhy 신호입니다. 회전 영상의 네 가지 표면색과 구분하세요.'},
      {key:'compare',name:'다른 증례',figure:'8C',relation:'질환군별 별도 대표 시야',
        caption:'왼쪽부터 궤양성 대장염, 크론병, 염증성 장질환이 없는 대조군입니다. 이 연구에서 두 질환 모두에서 비틀린 샘이 관찰됐습니다.',
        inspect:['궤양성 대장염','크론병','대조군']}
    ],
    question:'네 색으로 재구성한 장면에서 알 수 있는 것은 무엇인가요?',
    options:['염색 강도에 따른 네 단계','인접한 여러 샘이 비슷한 방향으로 휜 구조','궤양성 대장염을 단독으로 확진하는 표지'],correct:1,
    feedback:'색은 개별 샘을 구분합니다. 이 논문은 궤양성 대장염과 크론병 모두에서 이 구조를 관찰했습니다. 구조 왜곡과 현재의 호중구성 염증은 구분해서 읽습니다.'
  }
}

export function fieldNote(id:CryptId,field:Field,site:number){
  if(!site||!field.inspect)return field.caption
  const name=field.inspect[site-1]
  switch(field.key){
    case 'plane':
      if(id==='straight')return site===1?'점선 안의 가로 단면을 찾은 뒤 샘 확대로 바꿔 보세요.':'빨간 화살촉은 점액, 주황색은 기저막, 노란색은 호중구 과립입니다.'
      if(id==='cryptitis')return site===1?'166 μm 높이에서 밝은 점액의 위치를 살펴본 뒤 279 μm와 비교하세요.':'279 μm 높이입니다. 빨간 화살촉 부근에서 줄어든 점액 신호를 보세요.'
      return site===1?'244 μm 높이입니다. 빨간 화살촉 부근의 내강과 그 둘레를 282 μm에서 다시 확인하세요.':'282 μm 높이입니다. 244 μm와 비교해 같은 샘의 단면이 얼마나 달라졌는지 살펴보세요.'
    case 'he':
      if(site===1)return '점선 상자는 원저자가 선택한 부위입니다. 샘의 윤곽과 주변 점막을 확인하고 확대 부위로 전환하세요.'
      return id==='cryptitis'?'고유판의 염증과 상피 안의 호중구를 구별하세요. 저자는 이 절편에서 전형적인 샘염을 확인하지 못했습니다.':'심한 염증과 샘의 파괴를 보세요. 이 절편에서는 저자도 전형적인 샘농양을 확인하지 못했습니다.'
    case 'pas':
      if(site===1)return '점액이 자홍색으로 남아 있는 샘의 분포를 먼저 본 뒤 점선 안을 확대하세요.'
      return id==='cryptitis'?'자홍색 점액이 남은 샘과 염증이 있는 주위를 대조하세요. 회전 영상의 어느 샘인지 특정할 수 없습니다.':'염증으로 샘이 파괴된 부분입니다. 이 절편에서 내강에 모인 호중구를 확정하기 어려운 이유를 생각해 보세요.'
    case 'examples':return name+'입니다. 녹색 원신호와 오른쪽의 하늘색 호중구 표시를 대조하세요.'
    case 'crypt':return site===1?'점막에서 강조한 한 샘의 위치와 방향을 확인하세요.':'회색 배경과 겹친 모습, 분리한 샘, 샘 속 점액을 차례로 보세요.'
    case 'separate':return name+'으로 표시한 샘입니다. 위쪽은 원래 위치, 아래쪽은 분리한 표면입니다.'
    case 'compare':return name+'의 개별 예시입니다. 나선형 구조 하나로 궤양성 대장염과 크론병을 구분할 수 없습니다.'
    default:return field.caption
  }
}
