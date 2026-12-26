import {organs,photo} from './caseCatalog.ts'
import {companions,pairFor} from './wsi.ts'

// Fractional positions refer to the published crops. These are teaching
// landmarks, not diagnoses or boundaries inferred from the pixels.
export const findings=[
  [.45,.39],[.52,.52],[.57,.41],[.75,.57],
  [.32,.56],[.45,.43],[.54,.51],[.58,.62],
  [.55,.53],[.64,.48],[.51,.76],[.38,.56],
  [.53,.44],[.32,.46],[.56,.51],[.48,.65],
  [.56,.55],[.51,.49],[.31,.38],[.44,.54],
  [.35,.34],[.53,.54],[.58,.58],[.76,.39],
  [.39,.34],[.67,.42],[.56,.46],[.56,.55],
] as const
export function another(i:number) {
  const organ=Math.floor(i/4),key=organs[organ][2]
  if(i%4===0)return {...photo(i),url:'./lesions/second-'+organ+'.webp',note:'기준 표본의 두 번째 관찰점입니다. 같은 장기 안의 구조와 염색 차이를 살펴보세요.'}
  if(i%4===2&&organ!==2||i===11){
    const by=[1,4,6].includes(organ)?'KGH':'Nephron'
    return {url:'./lesions/alt'+organ+'.webp',credit:by+' · CC BY-SA 3.0',link:'./wsi/extra.html#alt'+organ,note:''}
  }
  if(i%4===3){
    const {link,credit}=pairFor(companions[key])
    return {link,credit,url:'./lesions/second-'+(organ+7)+'.webp',note:'별도 종양 스캔의 첫 관찰점입니다. 원래 사진과 조직형·배율이 다를 수 있습니다.'}
  }
}
export const stains=[
  ['alc','PAS · Alcian blue','Cabibi et al. · CC BY 2.5','장상피화생이 있는 식도 원주상피에서 진한 청색 점액을 담은 술잔세포를 찾으세요.','H-03',0],
  ['pas','PAS','KGH · CC BY-SA 3.0','위샘암에서 세포질의 자홍색 점액을 찾으세요.','H-03',2],
  ['9','삼색염색','Nephron · CC BY-SA 3.0','지방간염에서 푸른 섬유와 붉은 간세포를 비교하세요.','H-04',0],
  ['ret','세망섬유','Nephron · CC BY-SA 3.0','간세포선종에서 간세포판 사이의 그물 모양을 따라가세요.','H-04',1],
  ['iron','철 염색','M. Häggström · CC0','간에서 푸르게 염색된 철과 주변 색소를 구별해 보세요.','H-05',0],
  ['pas2','PAS · 식도','CoRus13 · CC BY-SA 4.0','식도 표면을 따라 보이는 자홍색 선 모양의 진균 성분을 관찰하세요.','H-06',3],
  ['ihc','p16 면역염색','M. Häggström · CC0','자궁 장액성 암종의 핵과 세포질에서 갈색 신호를 비교하세요.','H-07',0],
  ['her','HER2 면역염색','Nitta et al. · CC BY 2.5','강한 갈색 신호가 세포막을 따라 둘러싸는 모양을 관찰하세요.','H-07',1],
  ['ck','저분자량 케라틴','Nephron · CC BY-SA 3.0','비교적 진한 갈색으로 보이는 샘의 상피와 주변 조직을 구별하세요.','H-08',0],
  ['if','피부 직접면역형광','Emmanuelm · CC BY 3.0','표피와 진피 사이의 굽은 경계를 따라 녹색 형광 띠를 찾으세요.','H-09',2],
  ['fish','HER2 FISH','Halilovic et al. / M. Häggström · CC BY 4.0','푸른 핵 안에서 두 색의 점 신호를 따로 세어 보세요.','H-10',1],
  ['sem','기도 상피 · SEM','C. Daghlian · Public domain','주사전자현미경으로 본 표면입니다. 단면 도식과 비교해 긴 섬모와 짧은 미세융모를 구별하세요.','H-11',1],
  ['pap','Papanicolaou','Nephron · CC BY-SA 3.0','소변 세포검사 사진에서 핵이 짙게 염색된 세포와 넓은 세포질을 찾으세요.','H-12',1],
  ['congo','Congo red','M. Feldman · CC BY 2.0','십이지장에서 주황빛 침착물을 찾으세요. 일반광으로 본 사진입니다.','H-05',1],
] as const
