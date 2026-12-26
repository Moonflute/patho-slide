import {useEffect,useState} from 'react'
import {appearance} from '../materials'
import type {Anatomy} from './atlas'

type Finish='tissue'|'sponge'|'muscle'|'lobular'|'mineral'
type Sheets=Record<Finish,HTMLCanvasElement>
let paper:Sheets|undefined
let work:Promise<void>|undefined
function prepare(){
  return work??=new Promise<void>(done=>{
    const worker=new Worker(new URL('./cutSurfaceWorker.ts',import.meta.url),{type:'module'})
    worker.onmessage=({data}:MessageEvent<Record<Finish,Uint8ClampedArray<ArrayBuffer>>>)=>{
      worker.terminate()
      const out={} as Sheets
      for(const key of Object.keys(data) as Finish[]){
        const el=document.createElement('canvas')
        el.width=el.height=256
        el.getContext('2d')!.putImageData(new ImageData(data[key],256,256),0,0)
        out[key]=el
      }
      paper=out
      done()
    }
    worker.onerror=()=>{worker.terminate();done()}
  })
}
export function useFinish(enabled:boolean){
  const [sheets,set]=useState(paper)
  useEffect(()=>{
    if(!enabled||sheets)return
    let current=true
    prepare().then(()=>{if(current)set(paper)})
    return ()=>{current=false}
  },[enabled,sheets])
  return enabled?sheets:undefined
}

type Material={id:number;path:Path2D;area:number;angle:number;shared?:boolean}
// The 2D key stays flat. On the illustrated face a broad light and narrow
// bevel help separate capsule, parenchyma, muscle and connective tissue.
export function finish(ctx:CanvasRenderingContext2D,model:Anatomy,sheets:Sheets|undefined,scale:number){
  const light=ctx.createLinearGradient(-.72,-.9,.55,.95)
  light.addColorStop(0,'#ffdab666')
  light.addColorStop(.44,'#ffd3a71e')
  light.addColorStop(.68,'#73302716')
  light.addColorStop(1,'#42121c61')
  const layers=new Map<Finish,CanvasPattern>()
  function pattern(key:Finish){
    if(!sheets)return
    const old=layers.get(key)
    if(old)return old
    const layer=ctx.createPattern(sheets[key],'repeat')
    if(layer)layers.set(key,layer)
    return layer
  }
  return function paint({id,path,area,angle}:Material,selected:boolean){
    ctx.fillStyle=light;ctx.fill(path,'evenodd')
    if(!sheets||area*scale*scale<20)return
    const label=model.parts[id-1].label,profile=appearance(model.id,label)
    const pyramid=label.includes('pyramid')
    const fibrous=pyramid||profile==='muscle'||profile==='connective'
    const key=profile==='gland'||profile==='fat'?'lobular':profile==='bone'?'mineral':
      profile==='lung'?'sponge':fibrous?'muscle':'tissue'
    const layer=pattern(key)
    if(!layer)return
    const strength=profile==='cornea'||profile==='vessel'?.23:profile==='cartilage'||profile==='brain'?.51:
      profile==='skin'?.61:profile==='lung'?.76:key==='lobular'?.75:fibrous?.52:.63
    const factor=selected?.63:1
    const s=.00385
    const r=pyramid?angle:angle*.39+.24
    const cos=Math.cos(r),sin=Math.sin(r)
    const x=fibrous?s*2.8:s,y=fibrous?s*.72:s
    layer.setTransform(new DOMMatrix([x*cos,x*sin,-y*sin,y*cos,id*.14,id*.07]))
    ctx.fillStyle=layer
    ctx.globalAlpha=strength*factor
    ctx.fill(path,'evenodd')
    const grain=pattern('tissue')
    if(grain){
      grain.setTransform(new DOMMatrix([.00185,0,0,.00185,.29,.54]))
      ctx.globalAlpha=.42*strength*factor
      ctx.fillStyle=grain;ctx.fill(path,'evenodd')
    }
    ctx.globalAlpha=1
    if(area*scale*scale<240)return
    const line=1/scale
    ctx.lineWidth=line*4.3;ctx.strokeStyle='#45161e1d';ctx.stroke(path)
    ctx.lineWidth=line*2.3;ctx.strokeStyle='#ffe3ba48';ctx.stroke(path)
  }
}
