import {Box,ChevronDown} from 'lucide-react'

const tours=[
  ['model/GU-01','신장 사구체'],['model/HPB-01','간 소엽'],
  ['model/GI-08','소장 융모'],['model/CNS-02','소뇌 푸르키네세포'],
  ['model/EN-01','갑상샘 소포'],['model/TH-03','폐포와 중격'],['volume/L-06','과립구'],
]
export const hasSculpt=(id:string)=>tours.some(([path])=>path==='model/'+id)

export function SculptLink({name}:{name?:string}){
  return <label className="sculpt-link">
    {!name&&<Box/>}<strong>{name??'정밀 해부'}</strong><ChevronDown/>
    <select aria-label={name?'다른 정밀 모델 선택':'정밀 해부 바로가기'} value="" onChange={event=>{
      const next=event.target.value
      if(location.hash==='#'+next)window.dispatchEvent(new HashChangeEvent('hashchange'))
      else if(next)location.hash=next
    }}>
      <option value="" disabled>정밀 해부</option>
      {tours.map(([path,title])=><option key={path} value={path}>{title}</option>)}
    </select>
  </label>
}
