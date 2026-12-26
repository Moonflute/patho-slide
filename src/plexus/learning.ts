import type {Specimen} from './directory.ts'
import {dims,defaultDisplay,type Vec,type Axis,type Display} from './grid.ts'
import {resetView,type View} from './raster.ts'

export type Spot={name:string;p:Vec;mask:number;task:string}
export const observations:Record<Specimen,Spot[]>={
  donor:[
    {name:'세포체 묶음',p:[123,73,25],mask:1,task:'주황색으로 둥글게 모인 HuC/D 신호를 찾으세요. 같은 위치에서 위아래로 6층씩 옮겨 세포체 윤곽이 사라지는지 확인하세요.'},
    {name:'nNOS와 겹침',p:[125,117,20],mask:3,task:'nNOS와 HuC/D를 하나씩 켜 보세요. 점이 겹쳐 보이면 XZ로 바꿔 같은 깊이인지 확인하세요. 투영에서의 겹침만으로 동시 발현을 판단할 수 없습니다.'},
    {name:'ChAT의 분포',p:[80,102,21],mask:5,task:'가로로 이어지는 연두색 신호를 따라가다 HuC/D와 비교하세요. 세포체 외에 돌기와 배경 신호가 함께 보일 수 있습니다.'}
  ],
  margin:[
    {name:'분기부 세포체',p:[90,76,18],mask:1,task:'여러 다발이 만나는 곳에서 둥근 주황색 신호들을 찾으세요. 절제연의 이 한 시야에 세포체가 보여도 절제연 전체의 분포는 알 수 없습니다.'},
    {name:'한쪽으로 뻗는 다발',p:[61,15,16],mask:4,task:'연두색 띠를 아래로 따라가며 폭이 달라지는 곳을 찾아보세요. 밝기와 폭은 이 영상의 대비와 표면 기준에 따라 달라집니다.'},
    {name:'서로 다른 높이',p:[32,110,25],mask:3,task:'청록색 신호가 좌우로 이어지는 층을 찾은 뒤 위쪽 분기와 같은 높이인지 YZ에서 확인하세요.'}
  ],
  transition:[
    {name:'굵은 선형 신호',p:[67,99,14],mask:2,task:'청록색 신호가 이어지는 경로를 따라가세요. HuC/D를 추가해 둥근 세포체와 비슷한 윤곽을 따로 찾아보세요.'},
    {name:'점상 신호',p:[114,35,8],mask:4,task:'강한 점들이 모인 곳을 중심으로 연속된 깊이를 넘기세요. 점 하나를 뉴런 한 개로 세지 말고 형태와 다른 표지를 확인하세요.'},
    {name:'국소적 겹침',p:[109,65,14],mask:7,task:'주황색 신호와 주변 연두색·청록색 신호의 위치를 비교하세요. 세 채널에 함께 보이는 밝은 점에는 비특이 신호도 포함될 수 있습니다.'}
  ],
  distal:[
    {name:'평행한 띠',p:[62,121,2],mask:7,task:'시야 아래쪽의 밝은 띠를 한 표지씩 분리하세요. 여러 채널에 비슷하게 나타나는 근육 배경을 둥근 세포체와 구별하세요.'},
    {name:'깊이에 따른 소실',p:[48,45,7],mask:1,task:'위쪽 평행한 결이 아래쪽과 같은 깊이까지 보이는지 비교하세요. 신호 소실에는 촬영 깊이와 배경의 영향도 있습니다.'},
    {name:'깊은 점상 신호',p:[98,108,43],mask:4,task:'깊은 곳에 남은 점을 확인하고 앞뒤 층을 살펴보세요. 이 부분의 밝은 점이나 어두운 영역만으로 무신경절증을 판정할 수 없습니다.'}
  ]
}
export const channels=[
  {name:'HuC/D',caption:'신경세포체',dye:'594',note:'뉴런의 세포체를 찾는 표지입니다. 둥근 윤곽을 여러 층에서 추적하세요.'},
  {name:'nNOS',caption:'신경형 NO 합성효소',dye:'488',note:'신경형 산화질소 합성효소입니다. 산화질소를 쓰는 뉴런의 세포체와 돌기를 살필 때 씁니다. 신호만으로 억제 기능을 증명하지 않습니다.'},
  {name:'ChAT',caption:'콜린 아세틸전이효소',dye:'647',note:'아세틸콜린 합성에 관여하는 효소입니다. 콜린성 신경의 표지이며, 생검에서 보는 분해 효소 AChE와 구별합니다.'}
]

export type Mode='surface'|'volume'|'mip'
export type DisplayState=Display&{
  axis:Axis;p:Vec;radius:number;threshold:number;trim:-1|0|1;mode:Mode;plane:boolean
}
export const modes=['surface','volume','mip'] as const
export function initial(id:Specimen):DisplayState{
  return {...defaultDisplay,p:[...observations[id][0].p],axis:2,radius:0,threshold:21,trim:0,mode:'surface',plane:true}
}

// Links contain only a bounded field, channel state and camera pose. No
// reading history, annotations or patient data are encoded.
export function address(state:DisplayState,view:View){
  const {axis,p,radius,threshold,trim,mode,plane,channels,gain,smooth,mono}=state
  const {matrix,zoom,x,y}=view
  const flags=+plane+2*+smooth+4*+mono
  const lens=[zoom,x,y,...matrix].map(v=>Math.round(10000*v))
  return 'view-'+[...p,axis,radius,threshold,trim,modes.indexOf(mode),channels,Math.round(100*gain),flags,...lens].join('~')
}
export function open(id:Specimen,slug=''){
  const standard={state:initial(id),view:resetView(),target:0}
  if(/^spot-[1-3]$/.test(slug)){
    const target=Number(slug.slice(-1))-1
    const item=observations[id][target]
    return {...standard,target,state:{...standard.state,p:item.p,channels:item.mask}}
  }
  if(slug.length>182||!/^view--?\d+(~-?\d+){22}$/.test(slug))return standard
  const [a,b,c,axis,radius,threshold,trim,mode,channels,g,flags,...lens]=slug.slice(5).split('~').map(Number)
  const p:Vec=[a,b,c]
  const [zoom,x,y,...matrix]=lens.map(v=>v/10000)
  if(p.some((v,i)=>v<0||v>=dims(id)[i])||axis<0||axis>2||![0,2,5].includes(radius)||
    threshold<8||threshold>75||trim< -1||trim>1||!modes[mode]||channels<1||channels>7||g<40||g>240||
    flags<0||flags>7||zoom<.37||zoom>6||Math.abs(x)>zoom||Math.abs(y)>zoom)return standard
  // Require an approximately orthonormal, right-handed rotation.
  const [u,v,w]=[matrix.slice(0,3),matrix.slice(3,6),matrix.slice(6)]
  if([u,v,w].some(row=>Math.abs(Math.hypot(...row)-1)>.001))return standard
  const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]
  if(cross.some((k,i)=>Math.abs(k-w[i])>.001)||Math.abs(u.reduce((s,t,i)=>s+t*v[i],0))>.001)return standard
  return {state:{p,axis:axis as Axis,radius,threshold,trim:trim as -1|0|1,mode:modes[mode],
    channels,gain:g/100,plane:!!(flags&1),smooth:!!(flags&2),mono:!!(flags&4)},view:{matrix,zoom,x,y},target:-1}
}
