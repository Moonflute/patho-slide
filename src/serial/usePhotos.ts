import {useEffect,useRef,useState} from 'react'
import {photo,sequence,type Frame,type Key} from './library'

function load(path:string,stop:AbortSignal,priority:'high'|'low'){
  const img=new Image()
  img.decoding='async';img.fetchPriority=priority
  img.src=path
  const cancel=()=>img.removeAttribute('src')
  stop.addEventListener('abort',cancel,{once:true})
  return img.decode().then(()=>img).finally(()=>stop.removeEventListener('abort',cancel))
}
function remember(cache:Map<string,HTMLImageElement>,path:string,img:HTMLImageElement){
  cache.delete(path);cache.set(path,img)
  if(cache.size>4)cache.delete(cache.keys().next().value!)
}

export function usePhotos(id:Key,frame:Frame,showHigh:boolean,playing:boolean){
  const seq=sequence(id),index=seq.indexOf(frame)
  const [thumbs,change]=useState<Array<HTMLImageElement|undefined>>([])
  const [motion,update]=useState<Array<HTMLImageElement|undefined>>([])
  const [error,failed]=useState('')
  const [reload,retry]=useState(0)
  const full=useRef(new Map<string,HTMLImageElement>())
  const [photos,set]=useState(new Map<string,HTMLImageElement>())
  const lowPath=photo(id,frame,'low')
  const highPath=showHigh&&frame.box?photo(id,frame,'high'):''
  const low=photos.get(lowPath),high=photos.get(highPath)
  function ready(i:number,img:HTMLImageElement){
    // Reuse the decoded filmstrip images in both viewports.
    change(prev=>{const list=prev.slice();list[i]=img;return list})
  }
  useEffect(()=>{
    failed('')
    if(playing)return
    const cache=full.current
    const ctrl=new AbortController()
    const {signal}=ctrl
    async function get(path:string){
      try{
        const img=cache.get(path)??await load(path,signal,'high')
        if(signal.aborted)return
        remember(cache,path,img)
        set(new Map(cache))
      }catch{if(!signal.aborted)failed('촬영 사진을 불러오지 못했습니다.')}
    }
    // Coalesce transient requests when scrubbing the section slider. Never
    // issue a native-size request just to play a sequence.
    const base=window.setTimeout(()=>void get(lowPath),cache.size?55:0)
    const detail=highPath?window.setTimeout(()=>void get(highPath),105):0
    return ()=>{ctrl.abort();window.clearTimeout(base);window.clearTimeout(detail)}
  },[lowPath,highPath,playing,reload])
  useEffect(()=>{
    if(!playing||!showHigh)return
    const ctrl=new AbortController()
    // Keep a short lead on playback. These small previews specifically cover
    // the 40× region, which occupies only ~1/16 of the filmstrip thumbnail.
    for(let d=0;d<3;d++){
      const i=(index+d)%seq.length,f=seq[i]
      if(!f.box||motion[i]||full.current.has(photo(id,f,'high')))continue
      void load(photo(id,f,'motion'),ctrl.signal,'low').then(img=>{
        if(!ctrl.signal.aborted)update(prev=>{const next=prev.slice();next[i]=img;return next})
      }).catch(()=>{}) // the 10× preview stays visible on a missed prefetch
    }
    return ()=>ctrl.abort()
  },[index,playing,seq,id,showHigh])
  const layers={preview:thumbs[index],low,high:high??(highPath?motion[index]:undefined)}
  const missed=()=>failed('미리보기 일부를 읽지 못했습니다.')
  return {layers,thumbs,ready,missed,error,reload,retry:()=>retry(n=>n+1),native:!!high}
}
