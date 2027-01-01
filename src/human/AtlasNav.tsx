import type {ReactNode} from 'react'
import {Box,Grid2X2,Layers,Microscope,Slice} from 'lucide-react'
import {StudyNav} from '../sections/StudyNav'
import './anatomy.css'

type Props={path:string;title:string;children?:ReactNode;shelf?:boolean;link:(id:string)=>void;go:(id:string)=>void;back:()=>void}
export default function AtlasNav({path,title,children,shelf=false,link,go,back}:Props){
  const id=path.split('/')[0]
  function index(page:string){
    if(id===page)return
    if(history.state?.psFrom?.split('/').slice(0,2).join('/')==='anatomy/'+page)back()
    else link(page)
  }
  return <div className="ha-top" data-shelf={shelf}>
    <h2><Box/>{title}</h2>
    <button className="ha-collection" aria-pressed={id==='list'} onClick={()=>index('list')}><Grid2X2/>장기 목록</button>
    <button className="ha-collection" aria-pressed={id==='units'} onClick={()=>index('units')}><Layers/>조직 도해</button>
    <button className="ha-collection" aria-pressed={id==='cells'} onClick={()=>index('cells')}><Microscope/>세포 EM</button>
    <button className="ha-to-cuts" onClick={()=>go('start/cuts')}><Slice/>3D 절단</button>
    {shelf&&<button className="ha-all" onClick={()=>go('start/models')}>모델 전체</button>}
    <StudyNav {...{link,path}}/>
    {children}
  </div>
}
