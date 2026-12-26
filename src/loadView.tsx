import {useEffect,useState,type ComponentType,type ReactNode} from 'react'

// Show a downloaded workspace as soon as it is available. These are
// independent dialogs, so there is no need to synchronise their reveal
// with the suspense boundary around a slide or its inner inspectors.
export function loadView<P extends object>(
  importer:()=>Promise<{default:ComponentType<P>}>,
  placeholder:ReactNode=<div className="toast" role="status">학습 자료 읽는 중…</div>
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
