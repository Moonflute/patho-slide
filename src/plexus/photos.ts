export type Paper='layers'|'wall'|'markers'|'biopsy'|'control'
export type Box=[left:number,top:number,width:number,height:number]
export type Photo={paper:Paper;box:Box;label:string;field:string;note:string;spot?:[x:number,y:number,size:number]}
export type Pair={key:string;title:string;task:string;detail:string;photos:[Photo,Photo]}
const proximal:Photo={paper:'wall',box:[6,6,704,273],label:'근위 유신경절 구역',field:'그림 2A · HuC/D, S100B, DAPI',spot:[234,179,80],
  note:'윤상근 아래에서 종주근 위로 이어진 신경절들을 따라가세요. 빨간 HuC/D는 뉴런, 노란 S100B는 신경교세포를 찾는 단서입니다.'}
const changing:Photo={paper:'wall',box:[6,284,704,272],label:'이행부',field:'그림 2B · HuC/D, S100B, DAPI',spot:[364,458,38],
  note:'신경절이 드문드문 보입니다. 우측 위 삽입 사진에는 세포체를 포함하는 신경절과 세포체가 보이지 않는 굵은 신경 다발이 따로 표시돼 있습니다.'}
const noCells:Photo={paper:'wall',box:[6,561,516,265],label:'무신경절 구역',field:'그림 2C · HuC/D, S100B, DAPI',spot:[360,750,23],
  note:'저자가 흰 화살촉으로 표시한 신경교세포가 보입니다. 신경교세포 신호가 있다는 사실만으로 신경절의 존재를 판단할 수 없습니다.'}
export const stains=['DAPI','HuC/D','S100B','합성']
export function channelPair(n:number):[Photo,Photo]{
  const x=[7,200,392,585][n]
  return [0,1].map(row=>({
    paper:'markers',box:[x,row?200:8,187,187],label:row?'이행부 신경절':'근위 유신경절 구역',field:'그림 3'+(row?'B':'A')+' · '+stains[n],
    note:row?'다른 쪽 사진과 별개의 신경절입니다. 신경절 하나에 포함된 세포와 장벽의 단위 길이당 신경절 분포를 구분하세요.':'점선 내 핵을 모두 뉴런으로 셀 수 없습니다. 빨간 HuC/D와 노란 S100B를 분리해 본 뒤 합성과 대조하세요.'
  })) as [Photo,Photo]
}
const sections:Pair[]=[
  {key:'wall',title:'신경절 분포',task:'같은 두 근육층 사이에서 신경절이 이어지는 간격을 비교하세요.',
    detail:'그림에 표시된 점막 쪽이 위입니다. 이행부에도 신경절이 남을 수 있습니다. 일부 고배율 시야만으로 이행부 전체의 범위를 정할 수 없습니다.',photos:[proximal,changing]},
  {key:'wall-layers',title:'근육층 찾기',task:'두 사진에서 윤상근과 종주근 사이를 찾으세요.',
    detail:'H&E에서는 점막 쪽이 아래, 형광에서는 위입니다. 서로 다른 조직과 배율입니다. 같은 세포의 위치를 대응시키지 마세요.',
    photos:[{paper:'layers',box:[0,0,738,630],label:'이행부 · H&E',field:'그림 1 · 결장벽',spot:[388,218,86],
      note:'두꺼운 윤상근과 그 위 종주근을 먼저 찾으세요. 원 그림의 속이 찬 화살표는 근육 단위의 경계입니다. 빈 화살표는 같은 단위 안의 얕은 함몰입니다.'},proximal]},
  {key:'wall-distal',title:'원위부 대조',task:'근층간신경총 자리에서 뉴런 표지와 신경교세포 표지를 구별하세요.',
    detail:'원위부의 신경교세포 신호와 이행부 삽입 사진의 굵은 다발을 신경절로 오인하지 않도록 주의합니다. 두 사진의 시야 폭은 다릅니다.',photos:[changing,noCells]},
  {key:'wall-markers',title:'뉴런과 신경교',task:'DAPI, HuC/D, S100B를 바꿔 가며 같은 신경절 안의 분포를 비교하세요.',
    detail:'각 신경절에서 같은 시야의 표지를 바꿉니다. DAPI는 핵, HuC/D는 뉴런, S100B는 신경교세포의 확인을 돕습니다. 이 논문의 형광 색은 3D 실습과 다릅니다.',photos:channelPair(3)}
]

const he:Photo={paper:'biopsy',box:[2,1,336,202],label:'히르슈스프룽병 배제',field:'그림 1a · H&E · 파라핀 20×',spot:[146,160,21],
  note:'저자가 표시한 두 화살표 사이의 점막하 신경절세포를 살핍니다. 주변의 가늘고 긴 핵과 세포질의 폭을 비교하세요.'}
const hs:Photo={paper:'biopsy',box:[341,1,334,202],label:'히르슈스프룽병',field:'그림 1b · H&E · 파라핀 10×',spot:[555,168,32],
  note:'검은 화살표가 가리키는 굵은 신경 다발을 찾으세요. 다발 안의 길쭉한 핵과 신경절세포를 구별합니다.'}
const fibers:Photo={paper:'control',box:[335,8,325,231],label:'신경섬유 · 고배율',field:'그림 1B · 칼레티닌',spot:[525,155,36],
  note:'점막고유판에서 가늘고 짙은 갈색 선을 따라가세요. 샘의 상피세포나 둥근 갈색 점과 모양이 다릅니다.'}
const mast:Photo={paper:'control',box:[335,246,325,367],label:'히르슈스프룽병',field:'그림 1C · 칼레티닌',spot:[571,528,34],
  note:'저자는 비만세포를 내부 양성 대조로 설명합니다. 산재한 갈색 세포가 있어도 점막 신경섬유의 선형 양성 반응으로 해석하지 않습니다.'}
const biopsy:Pair[]=[
  {key:'biopsy',title:'H&E',task:'점막하층에서 신경절세포와 굵은 신경 다발을 구별하세요.',
    detail:'조직의 채취 위치와 점막하층의 충분성, 절편 수준을 먼저 확인합니다. 이 두 시야는 원배율이 다릅니다. 한 시야에서 세포가 보이지 않는 것만으로는 확진할 수 없습니다.',photos:[he,hs]},
  {key:'biopsy-ache',title:'AChE',task:'갈색 섬유가 점막근판과 점막고유판 어느 곳까지 올라오는지 살펴보세요.',
    detail:'아세틸콜린에스터레이스 효소조직화학입니다. 점막의 양성 섬유 증가가 진단에 도움을 줍니다. 연령과 절편 상태가 반응에 영향을 줄 수 있습니다. ChAT 면역형광과 구별하세요.',
    photos:[{...he,box:[2,207,336,200],field:'그림 1c · AChE · 동결 10×',spot:[64,341,26],note:'국소적인 섬유 신호가 주로 점막하층과 점막근판에 국한됩니다.'},
      {...hs,box:[341,207,334,200],field:'그림 1d · AChE · 동결 10×',spot:[566,340,35],note:'점막근판을 따라 진하게 보이는 섬유와 점막고유판 안으로 올라가는 가는 가지를 확인하세요.'}]},
  {key:'biopsy-cal',title:'칼레티닌',task:'점막의 가는 신경섬유가 염색되는 곳을 찾고 AChE와 대비하세요.',
    detail:'점막 신경섬유의 소실은 적절한 대조와 검체 조건에서 무신경절증을 지지합니다. 점막하 신경절세포와 H&E 소견을 함께 봅니다.',
    photos:[{...he,box:[2,411,336,202],field:'그림 1e · 칼레티닌 · 파라핀 10×',spot:[225,532,36],note:'샘의 바닥과 점막근판에 가까운 가는 갈색 선을 확인하고, 아래쪽의 굵은 갈색 구조와 비교하세요.'},
      {...hs,box:[341,411,334,202],field:'그림 1f · 칼레티닌 · 파라핀 10×',spot:[481,528,54],note:'저자는 이 시야에서 칼레티닌 양성 신경섬유가 보이지 않는다고 보고했습니다. 내부 대조의 예를 다음 사진에서 확인하세요.'}]},
  {key:'biopsy-control',title:'내부 대조',task:'갈색의 가는 신경섬유와 흩어진 비만세포를 구별하세요.',
    detail:'칼레티닌은 비만세포도 염색할 수 있습니다. 점막 내 신경섬유의 유무와 내부 대조가 작동했는지를 따로 기록합니다. 앞의 생검과 다른 연구의 사진입니다.',
    photos:[{paper:'control',box:[7,8,324,604],label:'양성 신경섬유',field:'그림 1A · 칼레티닌',spot:[124,316,42],
      note:'샘 사이와 바닥, 점막근판과 점막하층에 걸친 가는 갈색 신경섬유를 찾으세요. 왼쪽 아래 신경절세포도 양성입니다.'},mast]},
  {key:'biopsy-fiber',title:'고배율',task:'점막고유판의 신경섬유를 고배율에서 따라가세요.',
    detail:'두 시야의 촬영 배율이 다릅니다. 섬유 모양과 단일 세포의 점상 양성 반응을 구분하는 연습입니다.',photos:[fibers,mast]}
]
export const lessons={wall:sections,biopsy}
export const paperLabels:Record<Paper,string>={layers:'Yang 외 · 2022',wall:'Yang 외 · 2022',markers:'Yang 외 · 2022',biopsy:'Beltman 외 · 2022',control:'Romero 외 · 2024'}
