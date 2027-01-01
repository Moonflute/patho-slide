import {tissueFor} from '../sections/directory'
import Preview from '../human/Preview'
import {Box,Slice,Layers} from 'lucide-react'
import type {ScanKey} from '../wsi'
import {pairedTopic} from './pairing'
import {hasUnit,forScan} from '../human/route'


export default function AnatomyDock({id,go,anatomy,label}:{label:string;id:ScanKey;go:(s:string)=>void;anatomy:(id:string)=>void}){
  const topic=pairedTopic(id),model=forScan(id)
  const material=tissueFor(model)
  const series=model==='large-intestine'?'colon':model==='pancreas'?'pancreas':null
  return <>
    {model&&<>
      <Preview key={model} name={model} label={label} open={()=>anatomy(model)}/>
    </>}
    <div data-human={material?.id} className={series?"ps-model ps-has-series":"ps-model"}>
      <button onClick={()=>anatomy(model??'list')}><Box/>{model?'장기 해부':'장기 목록'}</button>
      {model&&hasUnit(model)&&<button onClick={()=>anatomy('unit/'+model)}><Layers/>조직 단위</button>}
      {material&&<button onClick={()=>anatomy('tissue/'+material.id)} title={material.name+' · '+material.method}>실제 조직 3D</button>}
      {series&&<button title="실제 연속 절편과 단면 재구성" onClick={()=>anatomy('series/'+series)}>연속 절편</button>}
      <button onClick={()=>go('cut/'+topic)}><Slice/>모의 절단</button>
    </div>
  </>
}
