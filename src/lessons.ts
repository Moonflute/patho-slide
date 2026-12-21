import type { Stain } from './anatomy'

const colon = 'https://www.proteinatlas.org/learn/dictionary/normal/colon'
const slide = 'https://www.histologyguide.com/slideview/MH-123-colon/14-slide-1.html'
export const lessons = [
  {
    id: 'GI-01', name: '정상 대장 점막', english: 'Normal colonic mucosa',
    angle: 0, zoom: 200, stain: 'H&E' as Stain, url: slide,
    description: '절단 방향을 바꾸며 대장샘의 모양을 비교해 보세요.',
  },
  {
    id: 'E-08', name: '곧은 관상샘', english: 'Tubular gland',
    angle: 90, zoom: 200, stain: 'H&E' as Stain, url: colon,
    description: '대장샘은 점막 표면에서 안쪽으로 길게 이어집니다. 절단 위치를 조금씩 바꿔 샘 바닥이 보이는지 살펴보세요.',
  },
  {
    id: 'L-02', name: '술잔세포', english: 'Goblet cell',
    angle: 0, zoom: 400, stain: 'PAS' as Stain, url: 'https://www.mdpi.com/1422-0067/20/18/4580',
    description: '술잔세포의 점액은 H&E에서 옅게 보입니다. PAS로 바꿔 내강 쪽에 모인 자홍색 점액을 찾아보세요.',
  },
  {
    id: 'L-01', name: '흡수상피세포', english: 'Colonocyte',
    angle: 0, zoom: 400, stain: 'H&E' as Stain, url: colon,
    description: '흡수상피세포의 핵은 기저부에 가깝습니다. 샘의 바깥쪽에 늘어선 핵과 안쪽의 내강을 비교해 보세요.',
  },
  {
    id: 'T-01', name: '고유판', english: 'Lamina propria',
    angle: 45, zoom: 200, stain: 'H&E' as Stain, url: slide,
    description: '샘과 샘 사이를 채우는 성긴 결합조직이 고유판입니다. 상피의 규칙적인 핵 배열과 고유판에 흩어진 세포를 비교해 보세요.',
  },
]

// Keep the original five indices stable for previously saved observations.
const presets: [string,string,string,number,number,Stain,string][] = [
  ['GI-02','대장 병변 비교','Colorectal lesions',90,200,'H&E','같은 절단면에서 네 가지 샘의 내강과 기저부를 비교하세요.'],
  ['C-01','세포 한 개','Epithelial cell',0,800,'H&E','세포를 선택하고 핵과 세포질이 차지하는 부분을 살펴보세요.'],
  ['C-02','핵과 염색질','Nucleus',0,800,'H&E','핵 가장자리와 안쪽의 염색질이 어떻게 물드는지 살펴보세요.'],
  ['C-03','세포질과 극성','Cell polarity',0,800,'PAS','술잔세포의 핵과 점액이 각각 내강에서 얼마나 떨어져 있는지 비교하세요.'],
  ['E-03','단층원주상피','Simple columnar epithelium',90,400,'H&E','기저부의 핵과 내강 쪽 꼭대기면을 따라 상피의 배열을 확인하세요.'],
  ['S-01','절단 방향','Plane of section',45,200,'H&E','같은 대장샘을 가로, 사선, 세로로 잘라 보세요.'],
  ['H-01','기본 염색','Hematoxylin and eosin',0,400,'H&E','청자색 핵과 분홍색 세포질 및 고유판을 구별해 보세요.'],
  ['H-02','PAS와 점액','Periodic acid–Schiff',0,400,'PAS','점액과 기저막의 자홍색을 H&E와 비교하세요.'],
]
for(const [id,name,english,angle,zoom,stain,description] of presets) {
  lessons.push({id,name,english,angle,zoom,stain,description,url:stain==='PAS' ? lessons[2].url : slide})
}
export const cellLessons = ['L-01','L-02','C-01','C-02','C-03','E-03']
