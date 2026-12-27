import {labs,type Lab} from './guide'
import {Field,Source} from './Desk'
import {ColorLab,SegmentLab,IhcLab,CoordsLab} from './Analysis'
import {IdentityLab,FocusLab,ScaleLab,TilesLab} from './Scan'
import {ConvLab,TrainLab,EmbedLab,MilLab} from './Learning'
import {ErrorsLab,MetricsLab,SplitLab,DriftLab} from './Validation'
import './desk.css'
import {BookOpenText} from 'lucide-react'

function Experiment({lab}:{lab:Lab}){
  switch(lab){
    case 'identity':return <IdentityLab/>
    case 'focus':return <FocusLab/>
    case 'tiles':return <TilesLab/>
    case 'ihc':return <IhcLab/>
    case 'train':return <TrainLab/>
    case 'metrics':return <MetricsLab/>
    case 'split':return <SplitLab/>
    case 'drift':return <DriftLab/>
    default:{
      const Run={color:ColorLab,segment:SegmentLab,coords:CoordsLab,scale:ScaleLab,conv:ConvLab,embed:EmbedLab,mil:MilLab,errors:ErrorsLab}[lab]
      return <Field>{s=><Run {...s}/>}</Field>
    }
  }
}
export default function Workbench({index,visit,consult}:{index:number;visit:(i:number)=>void;consult:()=>void}){
  const [id,name,question]=labs[index]
  return <>
    <section className="dx-desk" data-lab={id} aria-label={name}>
      <div className="dt-labbar"><h2><span>{String(index+1).padStart(2,'0')}</span>{question}</h2>
        <button onClick={consult} aria-haspopup="dialog"><BookOpenText/>관련 이론</button>
      </div>
      <Experiment lab={id}/>
    </section>
    <div className="dx-footer">
      <button onClick={()=>visit(index-1)}>‹ {labs[index-1]?.[1]??'기초 개념'}</button>
      <small>{index+1} / {labs.length}</small>
      <button onClick={()=>visit(index===labs.length-1?-1:index+1)}>{labs[index+1]?.[1]??'기초 개념'} ›</button>
    </div>
    <div className="dp-source">
      {!['focus','identity','ihc','train','metrics','split','drift'].includes(id)&&<Source/>}
      {id==='focus'&&<a href="./specimens/plexus.html#donor" target="_blank" rel="noreferrer">기증 결장 신경총 · CC BY 4.0 · 발췌 및 화면 가공 ↗</a>}
      {index<=3||id==='coords'?<a href="https://dicom.nema.org/medical/dicom/current/output/chtml/part03/sect_C.8.12.4.html" target="_blank" rel="noreferrer">DICOM · 슬라이드 좌표 ↗</a>:
       index<8?<a href="https://qupath.readthedocs.io/en/stable/docs/tutorials/cell_classification.html" target="_blank" rel="noreferrer">QuPath · 세포 분류 ↗</a>:
       index<12?<><a href="https://cs231n.github.io/convolutional-networks/" target="_blank" rel="noreferrer">Stanford · 합성곱 ↗</a>
       <a href="https://arxiv.org/abs/2010.11929" target="_blank" rel="noreferrer">ViT ↗</a>
       <a href="https://proceedings.mlr.press/v80/ilse18a.html" target="_blank" rel="noreferrer">어텐션 MIL ↗</a></>:
       <a href="https://scikit-learn.org/stable/modules/calibration.html" target="_blank" rel="noreferrer">확률 보정과 신뢰도 곡선 ↗</a>}
    </div>
  </>
}
