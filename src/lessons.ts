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
