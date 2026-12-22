import type { Specimen } from './anatomy'

export const cases = {
  normal: {
    name: '정상 대장 점막', short: '정상', english: 'Normal colonic mucosa', feature: '곧은 관상샘',
    hint: '비슷한 간격으로 선 곧은 샘과 기저부에 나란히 놓인 핵을 살펴보세요.',
    difference: '같은 샘도 비스듬히 자르면 단면이 길어지거나 샘 사이 간격이 달라 보입니다.',
  },
  hp: {
    name: '과형성 용종', short: '과형성 용종', english: 'Hyperplastic polyp', feature: '표면 쪽 톱니 모양',
    hint: '표면 쪽의 별 모양 내강을 따라가 보세요. 이 예시에서는 아래로 갈수록 톱니 모양이 줄고 샘 바닥이 곧습니다.',
    difference: '표면의 톱니 모양만으로 SSL과 구분할 수 없습니다. 종단면에서 기저부까지 포함되는지 확인합니다.',
  },
  ssl: {
    name: '무경성 톱니모양병변', short: 'SSL', english: 'Sessile serrated lesion', feature: '확장되고 휘어진 샘 바닥',
    hint: '종단면에서 샘 바닥이 넓어지고 옆으로 휘는 부분을 살펴보세요. 이 모형에서는 깊은 쪽까지 내강의 톱니 모양이 이어집니다.',
    difference: '기저부가 잘리면 과형성 용종처럼 보일 수 있습니다. 절단 방향 하나만으로 판단하지 않습니다.',
  },
  adenoma: {
    name: '관상선종', short: '관상선종', english: 'Tubular adenoma', feature: '밀집한 샘과 핵의 가성중층화',
    hint: '샘이 촘촘해지고 길고 진한 핵이 서로 다른 높이에 놓여 여러 층처럼 보입니다. 정상 점막의 핵 배열과 비교하세요.',
    difference: '샘의 밀집과 핵의 변화는 따로 확인합니다. 이 모형으로 이형성의 등급이나 침윤을 평가할 수 없습니다.',
  },
}
export const structures: Record<string, { english:string; location:string; detail:string; limit:string }> = {
  '대장샘': {english:'Colonic crypt',location:'점막 표면에서 점막근판 쪽으로 이어지는 관',detail:'정상 대장샘은 표면 쪽으로 열리고 아래는 막혀 있습니다.', limit:'같은 샘도 절단 각도에 따라 길이와 단면이 다르게 보입니다.'},
  '내강': {english:'Lumen', location:'대장샘 안의 공간', detail:'샘을 가로로 자르면 고리 안에, 길게 자르면 상피 사이의 통로에 해당합니다.',limit:'절단면이 중심에서 벗어나면 내강이 포함되지 않을 수 있습니다.'},
  '세포핵': {english:'Nucleus',location:'정상 샘 상피의 기저부 쪽',detail:'헤마톡실린에 의해 핵이 청자색을 띱니다. 핵의 높이와 염색질 분포를 살펴보세요.',limit:'절단 방향과 초점에 따라서도 핵의 크기와 색이 달라 보입니다.'},
  '점액': {english:'Mucin',location:'술잔세포의 내강 쪽 세포질',detail:'점액 과립이 모여 술잔처럼 넓어진 부분입니다.',limit:'PAS는 기저막 등 다른 당질 성분도 물들입니다.'},
  '술잔세포': {english:'Goblet cell',location:'샘 상피에서 점액을 분비하는 세포',detail:'점액을 담은 위쪽은 넓고, 핵은 좁은 기저부 쪽에 자리합니다.',limit:'절편에 점액 부분만 포함되면 핵이 보이지 않을 수 있습니다.'},
  '흡수상피세포': {english:'Colonocyte',location:'샘 내강을 따라 늘어선 원주세포',detail:'내강을 향하는 미세융모와 기저부 쪽의 길쭉한 핵을 비교하세요.',limit:'미세융모의 개별 모양은 3D에서 확대하여 표현했습니다.'},
  '선종 상피세포': {english:'Adenomatous epithelium',location:'관상선종의 샘 상피',detail:'길고 진하게 물드는 핵이 세포마다 다른 높이에 놓여 여러 층처럼 보입니다.',limit:'세포 한 개의 모양만으로 병변을 판정할 수 없습니다.'},
  '고유판': {english:'Lamina propria',location:'대장샘과 샘 사이의 성긴 결합조직',detail:'분홍색 섬유 사이로 서로 다른 크기와 모양의 세포핵이 흩어져 있습니다.',limit:'샘의 단면 모양과 간격에 따라 고유판이 차지하는 면적도 달라 보입니다.'},
}
export const references = {
  serrated:'https://www.pathologyoutlines.com/topic/colonserratedlesions.html',
  adenoma:'https://www.pathologyoutlines.com/topic/colontumoradenoma.html',
  official:'https://pathologyoutlinesblog.wordpress.com/2022/02/page/2/',
  normal:'https://www.proteinatlas.org/learn/dictionary/normal/colon',
  slide:'https://www.histologyguide.com/slideview/MH-123-colon/14-slide-1.html',
  pas:'https://www.mdpi.com/1422-0067/20/18/4580',
}
export function sourceFor(specimen: Specimen) {
  return specimen === 'normal' ? references.slide : specimen === 'adenoma' ? references.adenoma : references.serrated
}

// External micrographs for visual comparison. Do not load third-party
// photographs with the viewer or include them in the generated specimens.
export const micrographs:Record<Specimen,string> = {
  normal:'https://commons.wikimedia.org/wiki/File:Micrograph_of_normal_large_intestinal_crypts.jpg',
  hp:'https://commons.wikimedia.org/wiki/File:Hyperplastic_polyp_--_high_mag.jpg',
  ssl:'https://commons.wikimedia.org/wiki/File:Sessile_serrated_adenoma_3_intermed_mag.jpg',
  adenoma:'https://webpath.med.utah.edu/GIHTML/GI068.html',
}
