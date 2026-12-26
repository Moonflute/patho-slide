import {useEffect,useRef,useState} from 'react'
import {imageBlob} from '../imageRequest'
import {details} from './details'
import {available,restoreFocus} from './native'
import {source,type Specimen} from './directory'

async function decode(data:Uint8Array,id:Specimen,key:keyof typeof details,z:number,signal:AbortSignal){
  const expected=details[key]
  const part=await imageBlob(source(key+'.vol'),signal)
  if(part.size!==expected.size)throw Error('Missing source data')
  const stream=part.stream().pipeThrough(new DecompressionStream('deflate'))
  const pixels=restoreFocus(data,id,z,new Uint8Array(await new Response(stream).arrayBuffer()))
  if(crypto?.subtle){
    const result=await crypto.subtle.digest('SHA-256',pixels)
    const hash=Array.from(new Uint8Array(result),v=>v.toString(16).padStart(2,'0')).join('')
    if(hash!==expected.pixels)throw Error('Invalid focal plane')
  }
  return pixels
}

// Rendering the pooled section never waits for a detail request. Do not
// queue transfers while sweeping Z or when only the volume is visible.
export function useNative(data:Uint8Array,id:Specimen,z:number,wanted:boolean){
  const key=wanted?available(id,z):undefined
  const cache=useRef(new Map<string,Uint8Array>())
  const [received,show]=useState<{key:string;raw?:Uint8Array}>()
  const [retry,again]=useState(0)
  useEffect(()=>{
    if(!key||cache.current.has(key))return
    const controller=new AbortController()
    const {signal}=controller
    const t=window.setTimeout(()=>{
      decode(data,id,key,z,signal).then(raw=>{
        if(!signal.aborted){cache.current.set(key,raw);show({key,raw})}
      }).catch(()=>{if(!signal.aborted)show({key})})
    },145)
    return ()=>{clearTimeout(t);controller.abort()}
  },[id,key,data,z,retry])
  const raw=key?cache.current.get(key):undefined
  return {raw,failed:!!key&&received?.key===key&&!raw,reload:()=>{show(undefined);again(n=>n+1)}}
}
