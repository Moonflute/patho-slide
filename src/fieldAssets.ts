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
  expiration=window.setTimeout(()=>recent.clear(),45000)
  return image
}
async function decode(url:string,hint:boolean){
  const img=new Image()
  img.decoding='async'
  if(hint)img.fetchPriority='low'
  img.src=url
  try{
    await img.decode()
    return img
  }catch(error){
    // Load the original drawing code only if a teaching plate is unsupported
    // or missing. This includes older browsers without an AVIF decoder.
    if(hint)throw error
    const match=synthetic.exec(url)
    if(!match)throw error
    const {teachingField}=await import('./teachingField')
    return teachingField(match[1],+match[2])
  }
}
export function openField(url:string,hint=false):Promise<Field>{
  if(!synthetic.test(url))return decode(url,false)
  const prior=recent.get(url)
  if(prior)return Promise.resolve(remember(url,prior))
  const inFlight=pending.get(url)
  if(inFlight)return hint?inFlight:inFlight.catch(()=>openField(url))
  const loading=decode(url,hint).then(img=>remember(url,img)).finally(()=>pending.delete(url))
  pending.set(url,loading)
  return loading
}
let plan:number|undefined
export function cancelHint(){clearTimeout(plan)}
export function hintField(url:string){
  cancelHint()
  if(!synthetic.test(url)||recent.has(url)||pending.has(url))return
  const {connection}=navigator as Navigator&{connection?:{saveData?:boolean;effectiveType?:string}}
  if(connection?.saveData||connection?.effectiveType?.includes('2g'))return
  // A deliberate hover or focus, never on initial load.
  plan=window.setTimeout(()=>{if(!document.hidden)void openField(url,true).catch(()=>{})},85)
}
