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

export {stains} from './stainGallery.ts'
