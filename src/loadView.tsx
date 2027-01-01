import {useEffect,useState,type ComponentType,type ReactNode} from 'react'

// Reuse modules across page visits and share any preload already in flight.
export function loadView<P extends object>(
  importer:()=>Promise<{default:ComponentType<P>}>,
  placeholder:ReactNode=<div className="toast" role="status">자료를 여는 중…</div>
){
  let ready:ComponentType<P>|undefined
  let pending:Promise<void>|undefined
  const start=()=>pending??=importer().then(module=>{ready=module.default})
  function View(props:P){
    const [Component,publish]=useState(()=>ready)
    const [failed,fail]=useState(false)
    useEffect(()=>{
      if(Component)return
      let live=true
      start().then(()=>{if(live)publish(()=>ready)},()=>{if(live)fail(true)})
      return ()=>{live=false}
    },[Component])
    if(Component)return <Component {...props}/>
    if(failed)return <div className="toast" role="alert">
      자료를 열 수 없습니다. <button onClick={()=>location.reload()}>새로고침</button>
    </div>
    return placeholder
  }
  return Object.assign(View,{prepare:()=>{void start().catch(()=>{})}})
}
