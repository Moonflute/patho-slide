import {families,directory} from '../blood/directory.ts'
import {cases} from './cases.ts'
import {branches,describeLabel} from './names.ts'
import {diagnoses,labels} from './source.ts'

export const keys=['cml-cp','cml-bp','b-all','t-all','mpal','aml','amml','amol','apl']
const examples=['과립구 성숙 호중구 분엽','모구 모세포기','림프모구','림프모구','혼합표현형 모구','골수모구','단핵모구','단핵구','전골수구']
export const bloodTerms=[
  ...cases.map((c,i)=>({
    id:keys[i],title:c.ko,sub:'골수도말 · '+c.abbr,
    tags:['백혈병 leukemia bone marrow Pappenheim',diagnoses[i],examples[i],c.genetics].join(' ')
  })),
  ...families.map(key=>{
    const item=directory[key]
    return {id:'pbc-'+key,title:item.ko,sub:'말초혈액 · '+item.en,tags:['도말 PBC MGG 3D',item.lab,item.keywords].join(' ')}
  }),
  ...branches.flatMap(({name,types})=>types.map(key=>{
    const {ko,en}=describeLabel(labels.indexOf(key))
    return {id:key,title:ko,sub:'골수도말 · '+en,tags:'bone marrow 골수 흡인 백혈병 Pappenheim '+name+' '+key}
  }))
]
