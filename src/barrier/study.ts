import type {Level,Vector} from './volumes.ts'
import {grids,type Field} from './fields.ts'
import type {Axis} from './raster.ts'

export const sequence:Level[]=['loop','wall','slit']
export type Landmark={label:string;term:string;at:Vector;axis:Axis;read:string;question:string}
type Lesson={name:string;density:number;intro:string;sites:Landmark[]}
export const lessons:Record<Level,Lesson>={
  loop:{name:'모세혈관 고리',density:126,
    intro:'가운데 밝은 내강에서 혈관벽을 따라 아래쪽으로 내려가세요. 점선은 다음 시야의 범위입니다.',
    sites:[
      {label:'모세혈관 내강',term:'Capillary lumen',at:[104,85,40],axis:2,
        read:'고리 안쪽의 밝은 공간입니다. 내강 가장자리를 따라 얇고 진한 선이 이어지는지 앞뒤 단면에서 확인하세요.',
        question:'혈액이 흐르는 쪽과 소변이 모이는 쪽 중 어디일까요?'},
      {label:'혈관벽',term:'Capillary wall',at:[94,151,40],axis:2,
        read:'여기서는 벽이 한 줄처럼 보입니다. 혈관벽 시야로 들어가 안쪽의 얇은 내피와 바깥쪽의 돌기를 나눠 보세요.',
        question:'이 선의 어느 쪽에 내피가 있고 어느 쪽에 발돌기가 있을까요?'},
      {label:'발세포 쪽',term:'Podocyte side',at:[84,157,40],axis:2,
        read:'고리 바깥의 세포질이 돌출됩니다. 이 배율에서는 개별 발돌기 사이의 틈을 구별하기 어렵습니다.',
        question:'바깥쪽 세포질은 어느 세포에 해당할까요?'},
      {label:'요공간 쪽',term:'Urinary space',at:[114,166,40],axis:2,
        read:'모세혈관 바깥쪽의 밝은 공간입니다. 내강과 비슷한 밝기여서 벽과의 위치 관계로 구별합니다.',
        question:'가운데 밝은 내강과 이 밝은 공간은 어떻게 구분할까요?'}
    ]},
  wall:{name:'여과장벽',density:119,
    intro:'내강 쪽 내피에서 연속된 사구체기저막을 지나 발돌기까지 추적하세요. 휠로 이웃 단면을 확인하세요.',
    sites:[
      {label:'내피',term:'Endothelium',at:[151,84,66],axis:2,
        read:'내강에 닿는 얇은 세포질입니다. 단면에서 짧게 끊겨 보이는 부위를 발돌기 시야에서 다른 방향으로 살펴보세요.',
        question:'밝은 내강에 직접 닿는 얇은 세포질은 무엇일까요?'},
      {label:'사구체기저막',term:'Glomerular basement membrane',at:[171,95,66],axis:2,
        read:'내피와 발돌기 사이를 따라 굽은 띠가 이어집니다. 비스듬히 자르면 두꺼워 보여 이 화면에서 두께를 판정할 수 없습니다.',
        question:'양쪽의 세포를 가르는 연속적인 띠는 무엇일까요?'},
      {label:'발돌기',term:'Foot process',at:[153,118,66],axis:2,
        read:'기저막 바깥에서 둥근 단면이 반복됩니다. 깊이를 바꾸면 이웃 돌기와의 관계가 달라지는지 보세요.',
        question:'기저막 바깥에서 반복되는 둥근 구조는 무엇일까요?'},
      {label:'돌기 사이 공간',term:'Interpedicellar space',at:[167,122,66],axis:2,
        read:'두 돌기 사이 밝은 공간이 요공간으로 열립니다. 발돌기 기저부의 좁은 틈과 구분하세요.',
        question:'여기 보이는 밝은 공간은 어느 쪽으로 이어질까요?'}
    ]},
  slit:{name:'발돌기',density:115,
    intro:'4 nm 간격의 원자료입니다. 얇은 내피의 창과 기저막 바깥 발돌기 사이의 틈을 구별해 보세요.',
    sites:[
      {label:'내피의 창 후보',term:'Endothelial fenestra',at:[210,92,68],axis:2,
        read:'내강 쪽 얇은 층이 둥글게 끊겨 보입니다. XZ면으로 바꿔 개구부를 확인하세요. 한 장만으로는 인공물과 구별하기 어렵습니다.',
        question:'이곳은 내피 쪽일까요, 발돌기 쪽일까요?'},
      {label:'창을 따라 본 면',term:'En face · endothelium',at:[210,92,68],axis:1,
        read:'같은 좌표를 다른 방향에서 본 모습입니다. 깊이를 움직여 주변의 얇은 내피와 둥근 틈이 이어지는지 보세요.',
        question:'단면 방향을 바꿔도 둥근 개구부가 보일까요?'},
      {label:'사구체기저막',term:'Glomerular basement membrane',at:[206,132,68],axis:2,
        read:'내피의 창 아래로도 기저막의 띠가 계속됩니다. 영상의 명암만으로 기저막의 분자 조성을 구별할 수 없습니다.',
        question:'내피가 끊겨 보이는데도 이어지는 띠는 무엇일까요?'},
      {label:'발돌기',term:'Podocyte foot process',at:[136,219,68],axis:2,
        read:'기저막 바깥쪽에 접하는 돌기입니다. 이웃 단면에서 윤곽을 따라가며 한 돌기가 잘린 방향을 확인하세요.',
        question:'이 돌기의 어느 쪽에 기저막이 붙어 있나요?'},
      {label:'발돌기 사이',term:'Filtration slit region',at:[101,195,68],axis:2,
        read:'발돌기 사이의 밝은 틈을 기저막 쪽으로 따라가세요. 이 영상에서 슬릿막이나 네프린 분자를 직접 식별할 수는 없습니다.',
        question:'발돌기 사이의 밝은 공간과 내피의 창은 기저막의 어느 쪽에 있나요?'}
    ]}
}
export const plane:[Axis,Axis][]=[[1,2],[0,2],[0,1]]
export const planeNames=['YZ','XZ','XY'] as const
export const initial=(level:Level):Vector=>({loop:[94,150,40],wall:[171,91,69],slit:[206,132,68]} as const)[level].slice() as Vector
export const valid=(test?:string):Level=>test==='wall'||test==='slit'?test:'loop'
export const physical=(level:Level,v:Vector)=>v.map((n,i)=>grids[level].origin[i]+n*grids[level].step) as Vector
export const mapped=(level:Level,v:Vector)=>v.map((n,i)=>(n-grids[level].origin[i])/grids[level].step) as Vector
export function locate(level:Level,nm:Vector){
  const point=mapped(level,nm).map(Math.round) as Vector
  return point.every((v,i)=>v>=0&&v<grids[level].dims[i])?point:undefined
}
export function nextField(level:Level){
  const next=sequence[sequence.indexOf(level)+1]
  if(!next)return
  const {origin,step,dims}=grids[next]
  const min=mapped(level,origin.map(n=>n-.5*step) as Vector)
  const size=dims.map(n=>n*step/grids[level].step) as Vector
  return {min,size,next}
}
export function entry(level:Level,ticket?:string){
  const [axis,...p]=((ticket&&/^[012](-\d{1,3}){3}$/.test(ticket))?ticket:'').split('-').map(Number)
  if(Number.isInteger(axis)&&axis>=0&&axis<=2&&p.length===3&&p.every((v,i)=>Number.isInteger(v)&&v>=0&&v<grids[level].dims[i])){
    return {axis:axis as Axis,p:p as Vector}
  }
  return {axis:2 as Axis,p:initial(level)}
}
export const viewPath=(level:Level,axis:Axis,v:Vector)=>'barrier/'+level+'/'+[axis,...v].join('-')
export const sizeText=(nm:number)=>nm<1000?Math.round(nm)+' nm':+((nm/1000).toFixed(3))+' µm'
export function bar(scale:number,maxWidth:number,step:number){
  const range=maxWidth*step/scale
  const power=10**Math.floor(Math.log10(range))
  const nm=(range>=5*power?5:range>=2*power?2:1)*power
  return {label:sizeText(nm),length:nm*scale/step}
}

export function section(level:Field,axis:Axis,depth:number,data:Uint8Array,black:number,white:number){
  const [a,b]=plane[axis],{dims}=grids[level]
  const stride=[1,dims[0],dims[0]*dims[1]]
  const planeSize=dims[a]*dims[b]
  const image=new Uint8ClampedArray(planeSize*4)
  const rgba=new Uint32Array(image.buffer),f=255/(white-black)
  for(let y=0,q=0;y<dims[b];y++){
    let i=depth*stride[axis]+y*stride[b]
    for(let x=0;x<dims[a];x++,q++,i+=stride[a]){
      const g=Math.min(255,Math.max(0,Math.round((data[i]-black)*f)))
      rgba[q]=0xff000000|g*65793
    }
  }
  return {width:dims[a],height:dims[b],image}
}
