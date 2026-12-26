import {useEffect,useState} from 'react'
import type {Study} from './grid'
import {reading,type Data} from './tomogram'

type Loaded={data:Data;worker:Worker}
export function useStudy(study?:Study,project=false){
  const [loaded,set]=useState<Loaded>()
  const [error,fail]=useState(false),[progress,update]=useState(0),[version,reload]=useState(0)
  useEffect(()=>{
    fail(false);update(0)
    if(!study){set(undefined);return}
    const worker=new Worker(new URL('./tomogramWorker.ts',import.meta.url),{type:'module'})
    worker.onerror=()=>fail(true)
    worker.onmessage=({data})=>{
      if(data.error)fail(true)
      if(data.progress)update(data.progress)
      if(data.buffer){
        try{set({worker,data:reading(study,data.buffer)})}
        catch{fail(true)}
      }
    }
    const suffix=study==='chest'?'':'-p2'
    worker.postMessage({study,project,url:new URL('./specimens/study-'+study+suffix+'.vol',document.baseURI).href})
    return ()=>worker.terminate()
  },[study,project,version])
  const ready=loaded?.data.study===study?loaded:undefined
  return {ready,error,progress,retry:()=>reload(v=>v+1)}
}
