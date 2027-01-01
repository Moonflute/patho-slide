// Build-time index. Opening a specimen does not need the model generators.
import {isStudy} from './foundations.ts'
import {hasVolume} from './practical.ts'
import {isOrgan} from './atlasCatalog.ts'
import {specimens} from './sculptCatalog.ts'
import type {Topic} from './catalog.ts'

export function modelList(topics:Topic[]) {
  const list=[]
  for(const t of topics){
    const id=t.id,study=isStudy(id)
    if(study&&!hasVolume(id))continue
    const precise=!!specimens[id]||id==='L-06'
    const type=study?'세포·조직':isOrgan(id)||id==='GI-01'||id==='GI-02'?'장기·병변':'대장 기초'
    const path=study?'volume/'+id:precise?'model/'+id:id
    const poster=precise?(study?'L-06-0':id)+'-sculpt':study?id+'-practice':(isOrgan(id)?id:'colon-normal')+'-3d'
    list.push({...t,type,path,precise,poster:'./specimens/'+poster+'-card.webp'})
  }
  return list.sort((a,b)=>Number(b.precise)-Number(a.precise))
}
