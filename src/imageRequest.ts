// Retry a transient interruption once, only for visible work. A changed
// specimen, camera or section cancels the wait as well as the transfer.
function pause(signal:AbortSignal){
  return new Promise<void>((resolve,reject)=>{
    if(signal.aborted){reject(signal.reason);return}
    function cancel(){
      clearTimeout(timer)
      reject(signal.reason)
    }
    const timer=setTimeout(()=>{
      signal.removeEventListener('abort',cancel)
      resolve()
    },240)
    signal.addEventListener('abort',cancel,{once:true})
  })
}

export async function imageBlob(url:string,signal:AbortSignal,low=false){
  const options:RequestInit={signal,priority:low?'low':'auto'}
  for(let attempt=0;;attempt++){
    let res:Response|undefined
    try{
      res=await fetch(url,options)
      if(!res.ok)throw Error('HTTP '+res.status)
      return await res.blob()
    }catch(error){
      if(low||attempt||signal.aborted)throw error
      if(res&&!res.ok){
        if(![408,500,502,503,504].includes(res.status)||res.headers.has('Retry-After'))throw error
        void res.body?.cancel().catch(()=>{})
      }
      await pause(signal)
    }
  }
}

export async function photoImage(path:string,signal:AbortSignal,priority:'auto'|'high'|'low'='auto'){
  for(let attempt=0;;attempt++){
    if(signal.aborted)throw signal.reason
    const image=new Image()
    image.decoding='async'
    image.fetchPriority=priority
    const cancel=()=>image.removeAttribute('src')
    signal.addEventListener('abort',cancel,{once:true})
    try{
      image.src=path
      await image.decode()
      return image
    }catch(error){
      if(attempt||signal.aborted||priority==='low')throw error
    }finally{
      signal.removeEventListener('abort',cancel)
    }
    await pause(signal)
  }
}
