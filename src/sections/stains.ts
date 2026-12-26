import {sizes} from './stainSizes.ts'
export type Stain=keyof typeof sizes
export const stains=Object.keys(sizes) as Stain[]
interface Spot {
  title:string;x:number;y:number;r:number;note:string;question:string
}
type Info={name:string;sites:Spot[]}
export const companion:Record<Stain,Info>={
  he:{name:'H&E',sites:[
    {title:'선방 세포',x:.57,y:.65,r:.039,
      question:'작은 무리를 이루는 세포의 핵과 분홍빛 과립은 각각 어디에 보이나요?',
      note:'췌장 선방의 핵은 바깥쪽, 호산성 과립은 좁은 내강 쪽에 모입니다. 비스듬히 잘리면 세포의 극성이 흐려 보일 수 있습니다.'},
    {title:'도관과 둘레 기질',x:.293,y:.213,r:.028,
      question:'둥근 내강을 둘러싼 세포와 주변 선방 세포의 배열은 어떻게 다른가요?',
      note:'둥근 내강을 한 겹의 상피가 두릅니다. 주위에 물결 모양의 분홍빛 결합조직이 보입니다.'},
    {title:'선방 사이의 밝은 부분',x:.326,y:.33,r:.033,
      question:'조금 밝게 보이는 세포군을 모두 췌도라고 판단할 수 있을까요?',
      note:'경계와 세포 배열, 주변 모세혈관을 함께 보세요. 다른 깊이에서 자른 인슐린 슬라이드로 이 지점의 개별 세포를 확인할 수는 없습니다.'}
  ]},
  insulin:{name:'인슐린',sites:[
    {title:'갈색 세포군',x:.345,y:.368,r:.043,
      question:'갈색 신호는 핵과 세포질 중 어디에 모이나요? 주변 세포도 같은 색인가요?',
      note:'군집을 이루는 세포의 세포질에 짙은 갈색 인슐린 신호가 보입니다. 췌도 베타세포를 지지하는 소견입니다.'},
    {title:'코어 가장자리',x:.662,y:.15,r:.062,
      question:'가장자리에 걸친 군집의 크기를 이 한 장에서 정할 수 있을까요?',
      note:'큰 갈색 세포군이 조직 가장자리에 걸쳐 있습니다. 채취 범위와 절단 위치가 관찰 면적에 영향을 줍니다.'},
    {title:'작은 양성 군집',x:.328,y:.645,r:.023,
      question:'작은 양성 군집만 보고 췌도 전체 크기를 어떻게 추정할 수 있을까요?',
      note:'양성 세포가 작은 무리로 보입니다. 인슐린은 베타세포를 표시하므로 이 면적을 췌도 전체 부피로 환산할 수 없습니다.'}
  ]},
  ki67:{name:'Ki-67',sites:[
    {title:'핵의 대조염색',x:.334,y:.29,r:.033,
      question:'핵이 푸르게 보이면 Ki-67 양성으로 셀 수 있을까요?',
      note:'관찰점에는 푸른 핵 대조염색이 두드러집니다. Ki-67 판독에는 뚜렷한 핵 신호와 유효한 양성 대조가 필요합니다.'},
    {title:'조직 틈새',x:.559,y:.484,r:.032,
      question:'틈새의 점상 침전과 실제 핵 신호를 어떻게 구별하나요?',
      note:'틈 주변의 작은 점은 핵 모양과 일치하는지 확인합니다. 세포 밖 색소는 양성 핵으로 세지 않습니다.'},
    {title:'판독 범위',x:.71,y:.74,r:.032,
      question:'이 시야 한 곳으로 증식 지수를 계산할 수 있을까요?',
      note:'세포군과 대조의 적절성을 먼저 확인합니다. 이 발췌 자료만으로 증식 지수나 음성 여부를 판정하지 않습니다.'}
  ]}
}

export function combination(ticket:string):[Stain,Stain]{
  const [part,l,r,extra]=ticket.split('-')
  const valid=(k:string):k is Stain=>Object.hasOwn(sizes,k)
  return part==='stains'&&extra===undefined&&valid(l)&&valid(r)&&l!==r?[l,r]:['he','insulin']
}
