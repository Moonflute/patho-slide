import type {Tissue} from './grids.ts'

// Each volume ends with one bit per voxel. These are optional overlays
// computed from the delivered values, never part of the raw slice.
export const aids={
  lobule:{title:'상피 고리',note:'고리에서 연속된 강한 KRT8 신호입니다. 금색 윤곽과 입체 표면은 밝기 기준으로 추정한 범위입니다.'},
  tubule:{title:'세뇨관 한 곳',note:'세뇨관 상피에서 이어지는 짙은 신호를 표시합니다. 명암으로 추정했으므로 실제 경계와 다를 수 있습니다. Z축 비율은 추정치입니다.'},
  acinus:{title:'균질 영역',note:'금색 윤곽은 주변의 명암 변화가 적은 구역입니다. 같은 위치의 3D를 돌려 보세요. 이 표시만으로 췌도나 혈관을 구분할 수 없습니다.'}
} as const satisfies Record<Tissue,{title:string;note:string}>

export function packed(signal:Uint8Array){
  const start=signal.byteOffset+signal.length,n=Math.ceil(signal.length/8)
  if(signal.buffer.byteLength<start+n)return
  return new Uint8Array(signal.buffer,start,n)
}
export function member(roi:Uint8Array,i:number){
  return !!(roi[i>>3]&(1<<(i&7)))
}

export function outline(mask:Uint8Array,dims:number[],axis:number,i:number,j:number,depth:number){
  const width=dims[i],height=dims[j],stride=[1,dims[0],dims[0]*dims[1]]
  const stepX=stride[i],stepY=stride[j],base=depth*stride[axis]
  let path=''
  for(let y=0;y<height;y++){
    for(let x=0,k=base+y*stepY;x<width;x++,k+=stepX){
      if(!member(mask,k))continue
      if(!x||!member(mask,k-stepX))path+='M'+x+' '+y+'v1'
      if(!y||!member(mask,k-stepY))path+='M'+x+' '+y+'h1'
      if(x+1===width||!member(mask,k+stepX))path+='M'+(x+1)+' '+y+'v1'
      if(y+1===height||!member(mask,k+stepY))path+='M'+x+' '+(y+1)+'h1'
    }
  }
  return path
}
