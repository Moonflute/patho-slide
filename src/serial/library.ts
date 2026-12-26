import {frames} from './frames.ts'

export type Point={x:number;y:number}
export type Window=readonly [number,number,number,number]
export type Affine=readonly [number,number,number,number,number,number]
export type Frame={n:number;m:Affine;box?:Window}
export type Key=keyof typeof frames
export type SetInfo={id:Key;title:string;english:string;study:string;note:string}
export const sets:SetInfo[]=[
  {id:'colon',title:'대장 · 샘의 횡단면',english:'Colonic crypts',study:'GI-01',
    note:'샘 D를 선택하고 절편을 넘겨 보세요. 주변 샘과의 위치 관계를 먼저 확인한 뒤 밝은 세포질의 배열을 구분합니다.'},
  {id:'border',title:'대장 · 점막 경계',english:'Mucosa and subjacent tissue',study:'GI-01',
    note:'샘이 모인 영역과 그 아래 옅은 분홍색 다발을 구별하세요. 절편마다 어느 쪽이 더 넓게 포함되었는지 비교합니다.'},
  {id:'fold',title:'대장 · 샘의 방향',english:'Gland orientation',study:'GI-01',
    note:'둥글고 길쭉한 샘 단면이 한 시야에 함께 나타납니다. 샘의 기울기와 절단 방향이 윤곽에 주는 영향을 생각해 보세요.'},
  {id:'pancreas',title:'췌장 · 세포와 기질',english:'Cells and stroma',study:'HPB-06',
    note:'세포가 밀집한 부분과 옅은 섬유성 띠를 구분하세요. 고배율 촬영 위치가 절편마다 달라지므로 먼저 촬영 범위를 확인합니다.'},
  {id:'septum',title:'췌장 · 섬유성 띠',english:'Fibrous bands',study:'HPB-06',
    note:'시야를 비스듬히 가르는 분홍색 띠의 방향과 폭을 따라가세요. 절편 변형과 실제 구조의 차이를 한 장만으로 구분하기는 어렵습니다.'},
  {id:'edge',title:'췌장 · 조직 가장자리',english:'Tissue edge',study:'HPB-06',
    note:'조직 가장자리의 불규칙한 윤곽과 내부 세포 배열을 살펴보세요. 가장자리의 압착이나 접힘이 소견에 영향을 줄 수 있습니다.'},
]
export const getSet=(slug?:string)=>sets.find(s=>s.id===slug)??sets[0]
export const sequence=(id:Key):readonly Frame[]=>frames[id].frames
export const isColon=(id:Key)=>frames[id].code==='c'
export const photo=(id:Key,f:Frame,size:'preview'|'low'|'high'|'motion')=>
  './specimens/seq-'+frames[id].code+(size==='high'||size==='motion'?'4':'1')+'-'+f.n+(size==='preview'||size==='motion'?'-s':'')+'.webp'
