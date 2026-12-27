// Only the generated 1320 × 990 plates can enter this cache. Never infer
// clinical photographs or draw a substitute if an actual photograph fails.
type Field=HTMLCanvasElement|HTMLImageElement
const synthetic=/^\.\/specimens\/field-([A-Z]+-\d{2})-(\d)\.(?:avif|webp)$/
const pending=new Map<string,Promise<Field>>()
const recent=new Map<string,Field>()
let expiration:number|undefined
function remember(url:string,image:Field){
  recent.delete(url)
  recent.set(url,image)
  // Less than 20 MiB of decoded 8-bit RGBA pixels in the four plates.
  if(recent.size>4)recent.delete(recent.keys().next().value!)
  clearTimeout(expiration)
  expiration=window.setTimeout(()=>{recent.clear();if(!tasks.size)stop()},45000)
  return image
}
// One reusable renderer. Drop speculative work when there is an active job.
// The source key also identifies users' existing annotations.
let worker:Worker|undefined
let offline=false,busy=false
const skipped=Symbol('no longer visible')
type Task={id:string;index:number;resolve:(c:HTMLCanvasElement)=>void;reject:(reason?:unknown)=>void}
const tasks=new Map<string,Task>()
const users=new Map<string,number>()
// Stop queued plates from piling up when the operator scrolls quickly
// through choices. Never cancel the other pane of a comparison.
export function watchField(url:string,other?:string){
  const list=[url,other??''].filter(k=>synthetic.test(k))
  for(const k of list)users.set(k,(users.get(k)??0)+1)
  return ()=>{
    for(const k of list){
      const count=users.get(k)!-1
      if(count)users.set(k,count)
      else users.delete(k)
    }
  }
}
function next(){
  for(const [url,job] of tasks){
    if(users.has(url)){
      worker!.postMessage({url,id:job.id,index:job.index})
      return
    }
    tasks.delete(url)
    job.reject(skipped)
  }
  busy=false
}
function stop(){
  worker?.terminate()
  worker=undefined
  busy=false
}
function render(url:string,id:string,index:number){
  return new Promise<HTMLCanvasElement>((resolve,reject)=>{
    if(!worker){
      worker=new Worker(new URL('./fieldWorker.ts',import.meta.url),{type:'module'})
      worker.onerror=e=>{
        e.preventDefault()
        stop()
        offline=true
        for(const job of tasks.values())job.reject()
        tasks.clear()
      }
      worker.onmessage=({data:{url,bitmap}}:MessageEvent<{url:string;bitmap:ImageBitmap}>)=>{
        const job=tasks.get(url)!
        tasks.delete(url)
        try{
          const canvas=document.createElement('canvas')
          canvas.width=bitmap.width;canvas.height=bitmap.height
          canvas.getContext('2d')!.drawImage(bitmap,0,0)
          job.resolve(canvas)
        }catch{job.reject()}finally{bitmap.close();next()}
      }
    }
    tasks.set(url,{id,index,resolve,reject})
    if(!busy){busy=true;worker.postMessage({url,id,index})}
  })
}

async function decode(url:string,hint:boolean){
  const match=synthetic.exec(url)
  if(!match){
    const img=new Image()
    img.decoding='async'
    img.src=url
    await img.decode()
    return img
  }
  if(!offline&&typeof Worker!=='undefined'&&typeof OffscreenCanvas!=='undefined'){
    try{return await render(url,match[1],+match[2])}
    catch(error){if(error===skipped)throw error;offline=true}
  }
  if(hint)throw Error('Skipping speculative local drawing')
  const {teachingField}=await import('./teachingField')
  return teachingField(match[1],+match[2])
}
export function openField(url:string,hint=false):Promise<Field>{
  if(!synthetic.test(url))return decode(url,false)
  const prior=recent.get(url)
  if(prior)return Promise.resolve(remember(url,prior))
  const inFlight=pending.get(url)
  if(inFlight)return hint?inFlight:inFlight.catch(error=>{
    if(!users.has(url))throw error
    return openField(url)
  })
  const loading=decode(url,hint).then(img=>remember(url,img)).finally(()=>pending.delete(url))
  pending.set(url,loading)
  return loading
}
let plan:number|undefined
export function quickField(url:string){
  if(!import.meta.env.PROD||!synthetic.test(url))return
  const cached=recent.get(url)
  if(cached)return Promise.resolve(cached)
  return decode(url.replace('/field-','/thumb-').replace('.avif','.webp'),false)
}
export function cancelHint(){clearTimeout(plan)}
export function hintField(url:string){
  cancelHint()
  if(!synthetic.test(url)||recent.has(url)||pending.has(url))return
  const {connection}=navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}
  if(connection?.saveData||connection?.effectiveType?.includes('2g'))return
  // A deliberate hover or focus, never on initial load.
  plan=window.setTimeout(()=>{if(!document.hidden&&!pending.size)void openField(url,true).catch(()=>{})},85)
}
