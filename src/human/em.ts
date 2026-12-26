import type {Anatomy} from './atlas.ts'
import {channels,grids} from './emData.ts'
import {cellField} from './cellLinks.ts'

export type Structure=keyof typeof channels
export type Field=typeof grids[number]
export type Axis=0|1|2
export type Point=[number,number,number] // array index [z,y,x]
export type Images={em:Uint8Array;ids:Uint8Array}
type Label=[string,string,string,string]
export const labels:Record<Structure,Label>={
  mito_mem:['미토콘드리아 막','Mitochondrial membranes','e99d62','안쪽으로 뻗는 능선(cristae)을 따라 단면을 넘기세요. 이 자료의 막 주석에는 바깥 경계와 능선이 함께 들어 있습니다.'],
  mito_lum:['미토콘드리아 내부','Mitochondrial interior','9b6771','막 주석 사이를 채우는 내부 영역입니다. 주석의 해상도만으로 기질과 막사이공간을 모두 구별하기는 어렵습니다.'],
  golgi:['골지체','Golgi apparatus','c78ba7','평평하고 휜 수조들이 나란히 포개진 모습을 보세요. 이웃한 소포와 떨어져 보이는지 여러 깊이에서 확인하세요.'],
  ves:['소포','Vesicle','f0c577','작은 막성 소포의 둥근 단면이 나타났다 사라집니다. 이 모양만으로 내용물이나 분비 방향을 정할 수 없습니다.'],
  endo:['엔도좀','Endosome','6aa5c3','막으로 둘러싸인 구획입니다. 유입된 물질은 엔도좀에서 재순환 또는 분해 경로로 분류됩니다.'],
  lyso:['리소좀','Lysosome','8bb778','막과 내부 전자밀도를 함께 보세요. 원자료에서 분류한 리소좀과 주위 엔도좀의 단면을 비교하세요.'],
  ld:['지질방울','Lipid droplet','eabc59','중성지질을 저장하며 표면은 인지질 단층입니다. 초미세구조와 파라핀 절편의 빈 공포 모양을 구분하세요.'],
  er:['소포체','Endoplasmic reticulum','7aafc6','관 모양과 납작한 주머니 모양이 이어집니다. 같은 구조가 절단 방향에 따라 원형 또는 길쭉하게 보입니다.'],
  eres:['소포체 출구 부위','ER exit site','76c0a5','소포체에서 분비 경로의 화물이 빠져나가는 부위입니다. 골지체로 이어지는 이동 경로는 정지 영상에서 직접 보이지 않습니다.'],
  ne:['핵막','Nuclear envelope','b095c8','핵질과 세포질을 가르는 경계입니다. 옆 단면으로 이동하며 핵공이 열리는 위치를 찾으세요.'],
  np:['핵공','Nuclear pore','dfab5d','핵막을 통과하는 부위입니다. 핵공은 방향에 따라 고리 또는 막이 끊긴 듯한 틈으로 보입니다.'],
  hchrom:['이질염색질','Heterochromatin','9870a9','조밀한 염색질 영역입니다. 핵막이나 핵소체와의 거리를 확인하세요.'],
  nhchrom:['핵소체 주변 이질염색질','Nucleolar heterochromatin','796990','핵소체 주변의 조밀한 염색질을 분리한 주석입니다. 핵소체와 경계를 맞대는 위치를 보세요.'],
  eu:['진정염색질','Euchromatin','9caecb','느슨하게 분포하는 염색질입니다. 이 구역에서 원자료가 명시적으로 주석한 범위만 표시합니다.'],
  nucleo:['핵소체','Nucleolus','c68090','별도 막이 없는 핵 안의 구조입니다. 리보솜 RNA의 합성과 가공, 리보솜 소단위체 조립에 관여합니다.'],
  mt:['미세소관','Microtubule','edbf72','긴 관을 3D에서 분리하고, 단면에서 가로로 자른 점과 세로로 자른 선을 대조하세요.'],
  cent_dapp:['중심립 원위부 부속물','Distal appendages','c98d77','모중심립의 원위부에 붙는 부속물의 일부입니다. 편평하게 잘린 면은 표본의 끝일 수 있습니다.'],
  cent_sdapp:['중심립 원위부 아래 부속물','Subdistal appendages','aa889e','중심립 옆에서 미세소관 고정에 관여하는 부속물입니다. 이 시야에는 중심립 전체가 포함되지 않습니다.']
}
export const context:Record<string,[string,string,string]>={
  '33':['능선의 방향','막 하나가 안쪽으로 접힌 모양을 따라가세요. 길게 보이던 막이 이웃 단면에서는 분리된 점처럼 보일 수 있습니다.','호산성 과립세포의 풍부한 미토콘드리아는 세포질의 호산성에 기여합니다. H&E로 능선까지 식별할 수는 없습니다.'],
  '37':['수조와 소포의 관계','골지체를 단독 표시하고 그 옆의 소포, 리소좀, 엔도좀을 하나씩 찾아보세요.','형질세포 핵 옆의 밝은 영역에는 발달한 골지체가 있습니다. 여기 보이는 Jurkat은 형질세포와 다른 T세포 계열 세포주입니다.'],
  '16':['핵막이 열리는 위치','핵소체와 주변 염색질을 구분하고 핵막으로 이동해 핵공의 모양이 어떻게 달라지는지 살펴보세요.','핵소체가 두드러지는 소견과 염색질이 짙어지는 소견을 나눠 기술하세요. 둘 다 반응성 변화에서 관찰될 수 있습니다.'],
  '14':['관이 연결되는 위치','소포체와 출구 부위를 선택한 뒤 다른 축에서 내강을 추적하세요. 개별 리보솜의 위치는 주석되지 않았습니다.','분비 단백질 합성이 왕성한 선방세포는 기저부에 리보솜이 결합된 소포체가 많아 H&E에서 호염기성을 띱니다.'],
  '4':['점과 선의 연속성','미세소관만 표시하고 서로 다른 방향의 관을 살펴보세요. 중심립 부속물이 포함된 부분을 찾아보세요.','H&E에서 개별 미세소관은 분해되지 않습니다. 세포골격 표지자인 케라틴이나 비멘틴은 중간섬유에 속합니다.'],
  '19':['지질방울의 경계','같은 지질방울이 절단 높이에 따라 작아지다가 사라집니다. 소포체가 가까이 놓인 곳을 찾으세요.','일상 파라핀 절편에서 지질이 빠진 자리는 공포처럼 보입니다. 빈 공간 모두를 지질방울로 해석할 수는 없습니다.']
}
export const gridFor=(id:string):Field=>grids.find(g=>g.key==='em-'+id)??grids[0]
export function modelFor(g:Field):Anatomy{
  const [id,name,,cell]=cellField(g.key.slice(3))
  const units:readonly Structure[]=g.units
  const parts=units.map((code,i)=>{
    const [ko,label,color]=labels[code]
    return {index:i+1,color,label,ko,code}
  })
  const task=context[id][1]
  return {...g,id:g.key,size:g.size.map(n=>n/1e6),mm:g.nm/1e6,name,english:cell+' · FIB-SEM',task,scan:null,
    section:'세포',topic:cellField(id)[2],parts,
    spec:{title:name,latin:cell,hint:task,parts:parts.map(p=>p.ko),materials:parts.map(p=>[p.color,p.index]),
      view:[id==='16'?-.7:-.45,id==='16'?-.57:.36,id==='16'?.8:id==='4'?.83:id==='37'||id==='33'?.87:1]}}
}
export function lookup(g:Field){
  const table=new Uint8Array(256)
  g.units.forEach((code,i)=>{for(const value of channels[code])table[value]=i+1})
  return table
}
export function decodeField(g:Field,buffer:ArrayBuffer):Images {
  const pixels=g.axes[0]*g.axes[1]*g.axes[2]
  if(buffer.byteLength!==pixels*2)throw Error('Invalid FIB-SEM field')
  return {em:new Uint8Array(buffer,0,pixels),ids:new Uint8Array(buffer,pixels)}
}
export const pointFor=(g:Field,selected:number):Point=>{
  const t=g.targets[selected-1]
  return t?[...t]:[g.position,Math.floor(g.axes[1]/2),Math.floor(g.axes[2]/2)]
}
export const indexOf=(g:Field,[z,y,x]:Point)=>(z*g.axes[1]+y)*g.axes[2]+x
export const bounded=(x:number,n:number)=>Math.max(0,Math.min(n-1,Math.round(x)))
export function plane(g:Field,axis:Axis,p:Point){
  const [z,y,x]=p,[nz,ny,nx]=g.axes,[sz,sy,sx]=g.step,[cx,cy,cz]=g.center
  // The mesh uses X right, Y up, Z toward the reader. The image uses
  // integer pixel centres. The Y cut is read from high to low Z for this reason.
  const origin=axis===2?z*ny*nx:axis===1?((nz-1)*ny+y)*nx:x
  const stepU=axis===0?ny*nx:1,stepV=axis===1?-ny*nx:nx
  const w=axis===0?nz:nx,h=axis===1?nz:ny
  const u=axis===0?z:x,v=axis===1?nz-1-z:y
  const du=axis===0?sz:sx,dv=axis===1?sz:sy
  const width=w*du,height=h*dv
  const left=((axis===0?-cz:-cx)-du/2)/g.nm,top=((axis===1?cz-(nz-1)*sz:cy)-dv/2)/g.nm
  const depth=[(x*sx-cx),(-y*sy-cy),(z*sz-cz)][axis]/g.nm
  const current=p[2-axis],count=g.axes[2-axis]
  function voxel(col:number,row:number):Point {
    col=bounded(col,w);row=bounded(row,h)
    return axis===0?[col,row,x]:axis===1?[nz-1-row,y,col]:[z,row,col]
  }
  return {axis,origin,stepU,stepV,w,h,u,v,du,dv,width,height,left,top,depth,current,count,voxel}
}
export type Section=ReturnType<typeof plane>

export type Tone={width:number;level:number}
export function defaultTone(g:Field):Tone{
  const [min,max]=g.window
  return {level:(min+max)/2,width:max-min}
}
// Build a display plane. None of the window/overlay settings are written
// back to the intensity or annotation buffers.
export function pixelsFor(source:Images,cut:Section,table:Uint8Array,colors:string[],tone:Tone,tint:number,selection:number){
  const {origin,stepU,stepV,w,h}=cut
  const out=new Uint8ClampedArray(4*w*h)
  const lut=new Uint8ClampedArray(256)
  const palette=[0,...colors.map(hex=>parseInt(hex,16))]
  for(let i=0;i<256;i++)lut[i]=127.5+255*(i-tone.level)/tone.width
  let n=0
  for(let y=0;y<h;y++){
    let p=origin+y*stepV
    for(let x=0;x<w;x++,p+=stepU){
      const g=lut[source.em[p]],id=table[source.ids[p]]
      if(id&&tint>0&&(!selection||selection===id)){
        const c=palette[id],a=tint*.01,b=g*(1-a)
        out[n++]=b+(c>>16)*a;out[n++]=b+((c>>8)&255)*a;out[n++]=b+(c&255)*a
      }else{out[n++]=g;out[n++]=g;out[n++]=g}
      out[n++]=255
    }
  }
  return out
}
export function tagName(n:number){
  return n===35?'세포질':n===28?'핵질':n===22?'핵공 바깥 구역':n===23?'핵공 안쪽 구역':
    n===30?'미세소관 벽':n===36?'미세소관 내강':n===26||n===27?'진정염색질':''
}
export function structureAt(g:Field,ids:Uint8Array,id:number){
  const pos=ids[id]
  const key=g.units[pos-1]
  return tagName(id)||(key?labels[key][0]:'미표시 영역')
}
