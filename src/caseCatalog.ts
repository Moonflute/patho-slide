import {primary} from './atlasCatalog.ts'

export const organs=[['GI-01','대장','colon'],...primary] as const
export type CaseOrgan=typeof organs[number][0]
export const organIndex=(id:string)=>organs.findIndex(o=>o[0]===id)
export const groups=['기준','염증','양성 병변','악성·잠재 악성']
export const fields=[
  ['대장 점막','나란히 배열된 샘과 밝은 술잔세포를 찾으세요.'],
  ['활동성 궤양성 대장염','샘 안과 샘 주변에 모인 작은 염증세포를 살펴보세요.'],
  ['관상선종','샘이 촘촘해지고 핵이 길어지며 겹쳐 보이는 곳을 찾으세요.'],
  ['대장샘암','모양이 불규칙하고 서로 다른 방향으로 놓인 샘과 주변 기질을 비교하세요.'],
  ['위 점막','위오목 아래로 이어지는 샘과 분홍색 벽세포를 보세요.'],
  ['헬리코박터 위염','샘 사이에 증가한 작은 염증세포를 보세요. 사진만으로 원인균을 판정하지 않습니다.'],
  ['위저샘 용종','샘의 내강이 둥글게 늘어나 낭처럼 보이는 곳을 찾으세요.'],
  ['위 반지세포암','세포질의 밝은 점액이 핵을 한쪽으로 미는 모양을 보세요.'],
  ['회장 점막','손가락 모양의 융모와 그 안의 고유판을 구분하세요.'],
  ['셀리악병','융모가 낮아지는 변화와 상피 사이의 작은 림프구를 살펴보세요.'],
  ['십이지장 브루너샘 과오종','작은 점액샘이 모인 소엽을 위아래 두 배율에서 비교하세요.'],
  ['소장 신경내분비종양','비교적 균일한 세포로 된 둥지와 가는 혈관을 보세요. 등급과 악성도는 사진만으로 정할 수 없습니다.'],
  ['간 실질','간세포판과 그 사이로 이어지는 좁은 굴모세혈관을 찾으세요.'],
  ['지방간염 · 삼색염색','둥글고 빈 지방 공포와 푸른 섬유를 보세요. 모형은 H&E 색으로 공포와 염증을 표현합니다.'],
  ['간세포선종','비교적 균일한 간세포와 그 사이의 얇은 혈관을 보세요.'],
  ['간세포암','두꺼워진 간세포판과 불규칙한 세포 배열을 비교하세요.'],
  ['신장 겉질','사구체 다발과 그 주위의 밝은 공간, 세관을 찾으세요.'],
  ['급성 신우신염','세관 안과 간질에 모인 염증세포를 찾으세요.'],
  ['신장 호산성세포종','과립이 많은 분홍색 세포질과 둥근 핵을 살펴보세요.'],
  ['투명세포 신세포암','밝은 세포질과 섬세한 혈관을 보세요. 사진에는 육종양 분화도 포함됩니다.'],
  ['폐 실질','얇은 중격을 따라 이웃한 폐포의 경계를 보세요.'],
  ['급성 기관지폐렴','공기로 차 있던 폐포 안을 채우는 염증성 삼출물을 찾으세요.'],
  ['폐 과오종','연골과 지방 등 서로 다른 조직과 그 사이의 틈을 찾으세요.'],
  ['폐샘암 · 샘꽈리형','얇은 폐포벽과 대비되는 불규칙한 샘 구조를 확대해 보세요.'],
  ['유방 조직','지방과 섬유성 기질 속 유관과 소엽을 구분하세요.'],
  ['육아종성 유방염','큰 조직구가 모인 곳과 이를 둘러싼 작은 염증세포를 보세요.'],
  ['유방 섬유선종','증식한 섬유성 기질이 관을 좁은 틈처럼 누르는 모습을 찾으세요.'],
  ['유방 분비암','세포질 안의 공포와 미세한 분비 공간을 살펴보세요.'],
] as const
export function photo(i:number){
  const organ=Math.floor(i/4),key=i-organ-1
  const id=i%4?key:'normal-'+organ
  const credit=! (i%4)?(organ?'GTEx':'CPTAC')+' · CC BY 4.0':key===7?'Maruo et al. · CC BY 4.0':
    key===18?'Alsaket et al. · CC BY 3.0':key===20?'Mikael Häggström · CC0':
    ([0,4,19].includes(key)?'KGH':key===17?'Librepath':'Nephron')+' · CC BY-SA 3.0'
  return {url:'./lesions/'+id+'.webp',credit,link:'./wsi/'+(i%4?'lesions.html#case'+key:'source.html'+(organ?'#gtex':''))}
}
export function deckStart(n:number){
  const index=Math.max(0,n)
  return {index,indices:[0,1,2,3].map(k=>4*index+k),active:index*4+1,mode:'photo' as 'photo'|'model'|'both',four:false,highlight:false,zoom:1}
}
export type Deck=ReturnType<typeof deckStart>
