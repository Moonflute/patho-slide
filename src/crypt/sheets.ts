import {count,group,wrap} from './view.ts'
import {still,type CryptId} from './directory.ts'

export type Sheet=ImageBitmap|HTMLImageElement
type Key=number|'preview'
const close=(image:Sheet)=>{if('close' in image)image.close()}

async function decode(blob:Blob):Promise<Sheet>{
  if(typeof createImageBitmap==='function'){
    try{return await createImageBitmap(blob)}catch{/* Try the browser's image decoder too. */}
  }
  const image=new Image()
  image.src=URL.createObjectURL(blob)
  try{await image.decode();return image}finally{URL.revokeObjectURL(image.src)}
}

// Keep at most three adjacent eight-frame sheets, plus the overview. Keep
// encoded blobs until leaving this example, so a second turn needs no I/O.
export class Sheets {
  private ready=new Map<Key,Sheet>()
  private pending=new Map<Key,AbortController>()
  private blobs=new Map<Key,Blob>()
  private failed=new Set<Key>()
  private current=0
  private direction=0
  private notify:()=>void
  private id:CryptId
  constructor(id:CryptId,notify:()=>void){this.id=id;this.notify=notify}

  private async request(key:Key){
    if(this.failed.has(key)||this.pending.has(key)||this.ready.has(key))return
    const controller=new AbortController()
    const signal=controller.signal
    this.pending.set(key,controller)
    try{
      let blob=this.blobs.get(key)
      if(!blob){
        const response=await fetch(still(this.id,key),{signal})
        if(!response.ok)throw Error('Could not fetch view')
        blob=await response.blob()
        if(signal.aborted)return
        this.blobs.set(key,blob)
      }
      const image=await decode(blob)
      if(signal.aborted){close(image);return}
      this.ready.set(key,image)
    }catch{
      if(signal.aborted)return
      this.failed.add(key)
      this.blobs.delete(key)
    }finally{
      if(!signal.aborted){
        this.pending.delete(key)
        if(key==='preview'||key===this.current)this.notify()
      }
    }
  }

  select(frame:number,direction:number){
    const index=Math.floor(wrap(frame)/group)
    this.current=index
    this.direction=direction
    const active=new Set<Key>(['preview',index,wrap(index-1,count),wrap(index+1,count)])
    for(const [key,image] of this.ready)if(!active.has(key)){
      close(image)
      this.ready.delete(key)
    }
    for(const [key,c] of this.pending)if(!active.has(key)){
      c.abort()
      this.pending.delete(key)
    }
    void this.request(index)
    void this.request('preview')
    if(direction)void this.request(wrap(index+Math.sign(direction),count))
  }
  read(frame:number){
    const key=Math.floor(wrap(frame)/group)
    const detail=this.ready.get(key)
    return {image:detail??this.ready.get('preview'),preview:!detail,error:this.failed.has(key),
      limited:this.failed.has('preview')}
  }
  retry(){
    this.failed.clear()
    this.select(this.current*group,this.direction)
    this.notify()
  }
  dispose(){
    for(const c of this.pending.values())c.abort()
    for(const b of this.ready.values())close(b)
    this.ready.clear()
    this.pending.clear()
    this.blobs.clear()
    this.failed.clear()
  }
}
