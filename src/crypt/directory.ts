// Only the index and thumbnails are used by the study lists. Captions,
// questions and rotation data load after choosing a study.
export const rotationTitle='회전 영상'
export const cryptTitle='대장샘 3D'
export const crypts=[
  {id:'straight',name:'곧은 대장샘',en:'Straight crypt',detail:'술잔세포 점액과 기저막',tags:'정상 참고 점막 goblet mucin 기저막 MPO'},
  {id:'cryptitis',name:'대장샘염',en:'Cryptitis',detail:'상피의 호중구와 점액 감소',tags:'궤양성 대장염 UC IBD 움염 음와염 호중구 PAS 활동성'},
  {id:'abscess',name:'대장샘농양',en:'Crypt abscess',detail:'샘 속에 모인 호중구',tags:'궤양성 대장염 UC IBD 움농양 음와농양 미세농양 호중구 PAS 활동성'},
  {id:'twist',name:'대장샘의 비틀림',en:'Crypt distortion',detail:'색으로 구분한 네 개의 샘',tags:'궤양성 대장염 크론병 UC CD IBD 뒤틀림 구조 왜곡 만성 변화'}
] as const
export type CryptId=typeof crypts[number]['id']
export const cryptFor=(id?:string)=>crypts.find(c=>c.id===id)??crypts[0]
export const cryptTopic=(id:CryptId)=>id==='straight'?'GI-01':'GI-03'
export const cryptPath=(id:CryptId)=>'anatomy/crypt/'+id
export const still=(id:CryptId,key:string|number)=>'./specimens/crypt/'+id+'-'+key+'.webp'
