import {useImperativeHandle,useLayoutEffect,useMemo,useRef,useState,type ReactNode,type Ref} from 'react'
import {RotateCcw} from 'lucide-react'
import {orbit,type Pose,type MeshData,type Orbit} from '../sculptGL'
import {labelAtlas,ProjectionContext} from './projection'
import type {Anchor} from '../atlasLabels'
import {planeVector} from './framing'
import {ruler} from './ruler'
import {isBloodVessel,meshFile,type Anatomy} from './atlas'
import './anatomy.css'
export type Flags={choice:number;hidden:number[];focus:boolean;clip:boolean;plane:Plane;atlas:boolean;names:boolean}
export type Plane={axis:number;angle:number;depth:number;reverse:boolean}
export const basePlane:Plane={axis:2,angle:0,depth:0,reverse:false}
export const initial:Flags={choice:0,hidden:[],focus:false,clip:false,plane:basePlane,atlas:false,names:true}
// HRA regional vessels end at the limits of the included anatomy. Show the bowel
// contour by default. The original branch geometry is available as its own layer.
export const opening=(m:Anatomy):Flags=>m.id==='large-intestine'?
  {...initial,hidden:m.parts.filter(isBloodVessel).map(p=>p.index)}:
  m.id==='eye'?{...initial,hidden:[5,6,8,9,14]}:
  m.id==='esophagus'?{...initial,hidden:[8]}:m.id==='lung-ct'?{...initial,hidden:[13]}:initial
const palette=['bc6a53','779ca6','e5a248','a06889','93a453','5082b7','de8b97','a38653','776cb0','527e67','dd715e','b2aba1']
export function pigments(data:Anatomy,flags:Flags){
  return data.parts.map(({index,color})=>index===flags.choice?'eeac4b':flags.atlas?palette[(index+10)%palette.length]:color)
}
export type CameraRef={zoom:(k:number)=>void;home:()=>void;look:(yaw:number,pitch:number)=>void;turn:(yaw:number,pitch?:number)=>void;tap:(x:number,y:number)=>void;get:()=>Pose|undefined;pose:(p:Pose)=>void}
type Props={cap?:ReactNode;blind?:boolean;ref?:Ref<CameraRef>;model:Anatomy;flags:Flags;onPick:(index:number)=>void;onData?:(m:MeshData)=>void;small?:boolean;onPose?:(p:Pose)=>void;active?:boolean}
export function AnatomyView({ref,model,flags,onPick,onData,onPose,small=false,active=true,cap,blind=false}:Props){
  const canvas=useRef<HTMLCanvasElement>(null)
  const [state,set]=useState<'loading'|'ready'|'failed'|'partial'>('loading')
  const [labels,show]=useState<Anchor[]>([])
  const [reload,retry]=useState(0)
  const camera=useRef<Orbit|null>(null)
  const bar=useRef<HTMLSpanElement>(null)
  const {bus,settled}=useMemo(()=>labelAtlas(model.parts.length,show),[model])
  const cb=useRef({onData,onPick,onPose})
  useLayoutEffect(()=>{cb.current={onData,onPick,onPose}})
  useImperativeHandle(ref,()=>({
    zoom:k=>camera.current?.zoom(k),home:()=>camera.current?.reset(),
    look:(yaw,pitch)=>camera.current?.orient({yaw,pitch,x:0,y:0}),
    turn:(yaw,pitch=0)=>camera.current?.rotate(yaw,pitch),tap:(x,y)=>camera.current?.pick(x,y),
    get:()=>camera.current?.pose(),pose:p=>camera.current?.orient(p)
  }))
  useLayoutEffect(()=>{
    if(!active)return
    set('loading')
    show([])
    const el=canvas.current!
    let resolution=0
    const viewer=orbit(el,model.id,model.spec,{
      labelsByMaterial:model.parts.map(p=>p.label),
      url:meshFile(model.id),preview:'./specimens/turn-'+model.id+'.vol',small,
      motion:()=>{el.dataset.quality='motion'},zoom:()=>{},labels:l=>{if(!small)show(l)},status:set,
      mesh:small||!onData?undefined:m=>cb.current.onData?.(m),
      preparing:f=>bus.layer?.prepare(f),
      submitted:f=>{
        bus.frame=f;bus.layer?.draw(f)
        if(bar.current&&resolution!==f.pxPerUnit){
          resolution=f.pxPerUnit
          const {width,label}=ruler(resolution/model.mm,68)
          bar.current.style.setProperty('--size',width+'px')
          bar.current.textContent=label
        }
      },onIDs:small?()=>{}:settled,
      cover:(x,y)=>bus.layer?.pick(x,y),
      pick:i=>cb.current.onPick(i),onPose:p=>cb.current.onPose?.(p)
    })
    camera.current=viewer
    return ()=>{viewer.dispose();camera.current=null}
  },[model,reload,small,active])
  const colors=useMemo(()=>{
    const out=new Float32Array(model.parts.length*4)
    pigments(model,flags).forEach((hex,i)=>{
      const n=parseInt(hex,16),muted=flags.choice&&flags.choice!==i+1?.81:1
      out.set([(n>>16)/255*muted,((n>>8)&255)/255*muted,(n&255)/255*muted,flags.hidden.includes(i+1)?-1:i+1],i*4)
    })
    return out
  },[model,flags.choice,flags.atlas,flags.hidden])
  useLayoutEffect(()=>{
    const {clip,plane:{axis,depth,reverse},focus,choice}=flags
    camera.current?.set({group:focus?choice:0,cut:clip?(reverse?-depth:depth):null,axis,
      direction:planeVector(flags.plane),palette:colors,focus:choice})
  },[model,active,reload,flags,colors])
  return <div className={'ha-render'+(small?' ha-mini':'')} data-model={model.id} data-status={state}>
    <canvas ref={canvas} tabIndex={0} aria-label={model.name+' 3D 해부 모형. 드래그로 회전, Shift와 드래그로 이동, 휠로 확대, 클릭으로 구조 선택'}/>
    {cap&&<ProjectionContext.Provider value={bus}>{cap}</ProjectionContext.Provider>}
    {!small&&<span ref={bar} className="ha-ruler" title="화면에 평행한 길이 기준"/>}
    {active&&state==='loading'&&<div className="ha-wait">형태 읽는 중…</div>}
    {state==='failed'&&<button className="ha-reload" onClick={()=>retry(n=>n+1)}><RotateCcw/>다시 불러오기</button>}
    {!small&&flags.names&&labels.map(({id,x,y,side,row})=>{
      const p=model.parts[id-1]
      if(!p||blind&&id===flags.choice)return null
      const end=side==='left'?17:83
      return <div key={id} className={'ha-annotation '+side+(id===flags.choice?' ha-picked':'')}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <polyline vectorEffect="non-scaling-stroke" points={[x*100,y*100,end,row*100,side==='left'?2:98,row*100].join(' ')}/>
        </svg>
        <i style={{left:x*100+'%',top:y*100+'%'}}/>
        <button title={p.label} onClick={()=>onPick(id)} style={{top:row*100+'%'}}>{p.ko}</button>
      </div>
    })}
  </div>
}
