// Subject links used by the tissue and cell exercises without importing volume data.
export const cellFields=[
  ['33','미토콘드리아와 능선','C-06','HeLa'],
  ['37','골지체와 리소좀','C-05','Jurkat'],
  ['16','핵공과 핵소체','C-02','HeLa'],
  ['14','소포체와 출구 부위','C-04','HeLa'],
  ['4','미세소관과 중심립 부속물','C-08','HeLa'],
  ['19','지질방울','C-12','HeLa']
] as const
const connections:Record<string,string>={
  'C-01':'16','C-02':'16','C-03':'37','C-04':'14','C-05':'37',
  'C-06':'33','C-07':'37/lyso','C-08':'4','C-12':'19','H-11':'37',
}
export const emFor=(id:string)=>Object.hasOwn(connections,id)?'anatomy/cell/'+connections[id]:undefined
export const cellField=(key:string)=>cellFields.find(f=>f[0]===key)??cellFields[0]
