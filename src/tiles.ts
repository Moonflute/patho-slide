import {imageBlob} from './imageRequest.ts'
import {tileFile} from './tileFile.ts'
import {nearby, tilePlan, type Reference, type scanFor} from './wsi.ts'

export type Viewport={w:number;h:number;k:number;angle:number}
export type TileState={sample:number;level:'base'|'mixed'|'detail';status:'error'|'preview'|'fine';count:number;missing:number}
export const tileRoot=(key:string)=>'./wsi/'+key+'/'
type Tile=HTMLImageElement|ImageBitmap
function release(tile?:Tile){if(tile&&'close' in tile)tile.close()}

async function decode(url:string,signal:AbortSignal,low:boolean,fetched:()=>void):Promise<Tile>{
  // Decode a fetched blob off the main thread when supported. Keep a
  // regular image path for older clients and partial bitmap support.
  if(typeof createImageBitmap==='function'){
    const blob=await imageBlob(url,signal,low)
    if(signal.aborted)throw signal.reason
    fetched()
    try{return await createImageBitmap(blob)}
    catch{if(signal.aborted)throw signal.reason}
  }
  return new Promise<HTMLImageElement>((resolve,reject)=>{
    if(signal.aborted){reject(signal.reason);return}
    const image=new Image()
    image.decoding='async'
    if(low)image.fetchPriority='low'
    const abort=()=>{image.removeAttribute('src');reject(signal.reason)}
    signal.addEventListener('abort',abort,{once:true})
    const done=()=>{
      signal.removeEventListener('abort',abort)
      image.onload=image.onerror=null
      if(!signal.aborted&&image.naturalWidth)resolve(image)
      else reject(Error('Missing tile'))
    }
    image.onload=()=>image.decode().then(done,done)
    image.onerror=done
    image.src=url
  })
}
export function tileViewer(canvas:HTMLCanvasElement,failed:(error:boolean)=>void,scan:ReturnType<typeof scanFor>, report?:(info:TileState)=>void) {
  const ctx=canvas.getContext('2d',{alpha:false})!
  // A canvas may be reused when switching slides. Clear the previous
  // specimen before updating labels and before the first new frame.
  if(canvas.dataset.quality){
    ctx.clearRect(0,0,canvas.width,canvas.height)
    canvas.style.transform=''
    delete canvas.dataset.tiles
    delete canvas.dataset.level
  }
  canvas.dataset.quality='preview'
  const cache=new Map<string,Tile>()
  const pending=new Map<string,AbortController>()
  const decoding=new Set<AbortController>()
  const errors=new Set<string>()
  const base=new Image()
  const small=matchMedia('(max-width:800px), (pointer:coarse)').matches
  const connection=(navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string}}).connection
  const preload=!connection?.saveData&&!/2g|3g/.test(connection?.effectiveType??'')
  let capacity=small?22:48
  const parallel=preload?(small?6:8):5
  let queue:string[]=[]
  let cameraChanged=true
  let geometry:ReturnType<typeof layout>
  const drawn=new Set<string>()
  let idle=0,moved=false
  let raf=0,disposed=false
  let view:Reference
  let drawWidth=0,settle=0
  let box:Viewport|undefined
  let baseline:{x:number;y:number;k:number;w:number;h:number}|undefined
  // The tissue bitmap is centred on the last rendered camera. Keep the
  // registration exact while the compositor moves it under the annotation
  // canvas. Redraw when a margin is exhausted or input settles.
  function position(v:Viewport){
    if(!baseline)return false
    const {x,y,k,w,h}=baseline
    const rx=(x-view.x)*scan.mpp/v.k,ry=(y-view.y)*scan.mpp/v.k,zoom=k/v.k
    canvas.style.transform='translate(-50%,-50%) rotate('+v.angle+'deg) translate('+rx+'px,'+ry+'px) scale('+zoom+')'
    return zoom<1.7&&zoom>.6&&Math.abs(rx)*2+v.w<=w*zoom-3&&Math.abs(ry)*2+v.h<=h*zoom-3
  }
  function redraw(){
    settle=0;schedule()
  }
  function schedule(){
    if(!raf&&!disposed&&!settle) raf=requestAnimationFrame(paint)
  }
  // A completed transfer can yield its slot before decoding finishes.
  // Limit overlap to avoid accumulating undisplayed bitmaps on a slow CPU.
  const buffer=small?1:2
  function pump(){
    if(disposed||settle)return
    while(queue.length&&pending.size<parallel+Math.min(decoding.size,buffer)){
      const key=queue.shift()!
      if(!errors.has(key)&&!cache.has(key)&&!pending.has(key))request(key)
    }
  }
  function request(key:string,speculative=false){
    const controller=new AbortController()
    pending.set(key,controller)
    const origin=view
    function fetched(){
      if(!disposed&&pending.get(key)===controller&&!speculative&&queue.length){
        decoding.add(controller)
        pump()
      }
    }
    function done(tile?:Tile){
      decoding.delete(controller)
      // A cancelled fetch can resolve after a new request for the same key.
      if(disposed||pending.get(key)!==controller){release(tile);return}
      pending.delete(key)
      if(tile){
        cache.set(key,tile)
        while(cache.size>capacity){
          const oldest=cache.keys().next().value!
          release(cache.get(oldest))
          cache.delete(oldest)
        }
      }else if(!speculative)errors.add(key)
      pump()
      // Commit the last ready tile before the next frame. Earlier arrivals
      // are batched, and panning or a newer view must retain scheduling.
      if(!speculative&&!pending.size&&!queue.length&&!settle&&!cameraChanged&&view===origin){
        cancelAnimationFrame(raf)
        paint()
      }else if(!speculative||view!==origin)schedule()
    }
    const url=tileRoot(scan.key)+tileFile(scan.key,key)
    decode(url,controller.signal,speculative,fetched).then(done,()=>done())
  }
  function layout(){
    const targetW=box?.w??canvas.clientWidth,targetH=box?.h??canvas.clientHeight
    if(!targetW||!targetH)return
    const margin=box?(small?78:148):0
    const fullW=box?Math.ceil((targetW+margin*2)/64)*64:targetW
    const fullH=box?Math.ceil((targetH+margin*2)/64)*64:targetH
    const ratio=Math.min(devicePixelRatio,small?1.46:1.7,(small?1320:2240)/fullW,(small?1380:2112)/fullH)
    const w=Math.round(targetW*ratio),h=Math.round(targetH*ratio)
    if(!w||!h)return
    const wide=Math.round(fullW*ratio),high=Math.round(fullH*ratio)
    const plan=tilePlan(drawWidth?{...view,zoom:82000/drawWidth}:view,w,h,report?(small?900:1240):760)
    return {plan,fullW,fullH,w,h,wide,high}
  }
  function paint(){
    raf=0
    if(!view||disposed||settle)return
    const frame=geometry??layout()
    if(!frame)return
    geometry=frame
    const {plan,fullW,fullH,w,h,wide,high}=frame
    const reset=cameraChanged||canvas.width!==wide||canvas.height!==high
    cameraChanged=false
    if(reset){
      drawn.clear()
      // At a new field, old off-screen tiles must not occupy all slots.
      // Keep requests in the overlap while the camera moves.
      if(pending.size){
        const visible=new Set(plan.tiles.map(t=>t.key))
        for(const [key,controller] of pending){
          if(visible.has(key))continue
          pending.delete(key)
          decoding.delete(controller)
          controller.abort()
        }
      }
    }
    if(canvas.width!==wide)canvas.width=wide
    if(canvas.height!==high)canvas.height=high
    if(box&&reset){
      baseline={x:view.x,y:view.y,k:box.k,w:fullW,h:fullH}
      canvas.style.width=fullW+'px';canvas.style.height=fullH+'px'
      position(box)
    }
    const {left,top,scale,quality,tiles}=plan
    capacity=Math.max(tiles.length+parallel,small?22:48)
    const offX=(wide-w)*.5,offY=(high-h)*.5
    if(reset){
      ctx.fillStyle=report?'#bcc1c7':'#e7e9e9'
      ctx.fillRect(0,0,wide,high)
    }
    const px=(x:number)=>Math.round((x-left)*scale+offX)
    const py=(y:number)=>Math.round((y-top)*scale+offY)
    if(reset&&base.naturalWidth)ctx.drawImage(base,px(0),py(0),px(scan.width)-px(0),py(scan.height)-py(0))
    // Until the requested level arrives, keep previously decoded neighbours
    // registered in slide coordinates. Do not start requests for stale views.
    if(reset&&cache.size&&(box||tiles.some(tile=>!cache.has(tile.key)))){
      const right=left+(w+offX)/scale,bottom=top+(h+offY)/scale
      const live=new Set(tiles.map(t=>t.key))
      const levels=[]
      for(const [key,image] of cache){
        if(live.has(key))continue
        const [z,row,col]=key.split('/')
        const s=z==='detail'?128:scan.side*2**(scan.maxLevel-Number(z))
        const u=Number(col)*s,v=Number(row)*s
        if(u>=right||v>=bottom||u+s<=left-offX/scale||v+s<=top-offY/scale)continue
        levels.push({u,v,s,image})
      }
      for(const {u,v,s,image} of levels.sort((a,b)=>b.s-a.s)){
        ctx.drawImage(image,px(u),py(v),px(Math.min(u+s,scan.width))-px(u),py(Math.min(v+s,scan.height))-py(v))
      }
    }
    let missing=0,broken=false,coarsePainted=false
    queue=[]
    // Keep the overview visible during a fling. Only the newest viewport
    // supplies work to the bounded download queue, with the centre first.
    for(const {x,y,key,stride} of tiles){
      const image=cache.get(key)
      if(!image){
        missing++
        if(errors.has(key)) broken=true
        else if(!pending.has(key))queue.push(key)
        continue
      }
      // Repaint only newly decoded pixels. A late coarse tile can cover
      // native detail at the edge of a mixed field, so restore it last.
      if(drawn.has(key)&&!(coarsePainted&&stride===128&&quality==='mixed'))continue
      if(stride!==128)coarsePainted=true
      drawn.add(key)
      cache.delete(key)
      cache.set(key,image)
      ctx.drawImage(image,px(x),py(y),px(Math.min(x+stride,scan.width))-px(x),py(Math.min(y+stride,scan.height))-py(y))
    }
    pump()
    const status=broken?'error':missing?'preview':'fine'
    canvas.dataset.quality=status
    const sample=quality==='detail'?scan.mpp/4:scan.mpp*plan.stride/scan.side
    report?.({sample,level:quality,status,count:tiles.length,missing})
    canvas.dataset.tiles=String(tiles.length)
    canvas.dataset.level=quality
    if(!report&&scan.key!=='colon')canvas.title=quality==='detail'?'약 '+(scan.mpp/4).toFixed(2)+' µm/픽셀':quality==='mixed'?'고해상도 영역 경계':'전체 스캔 · 약 '+scan.mpp.toFixed(2)+' µm/픽셀'
    clearTimeout(idle)
    if(!missing&&view.zoom&&preload&&moved){
      idle=window.setTimeout(()=>{
        if(disposed||document.hidden||pending.size)return
        for(const key of nearby(scan.key,plan,small?2:4)){
          if(!cache.has(key)&&!pending.has(key)&&!errors.has(key))request(key,true)
        }
      },small?440:230)
    }
    failed(broken)
  }
  base.onload=()=>{cameraChanged=true;schedule()}
  base.src=tileRoot(scan.key)+'0/0/0.webp'
  const observer=new ResizeObserver(()=>{cameraChanged=true;geometry=undefined;schedule()})
  if(!report)observer.observe(canvas)
  return {
    set(r:Reference,widthUm=0,viewport?:Viewport){
      queue=[];cameraChanged=true;geometry=undefined
      drawWidth=widthUm;box=viewport
      if(view&&(view.x!==r.x||view.y!==r.y||view.zoom!==r.zoom))moved=true
      clearTimeout(idle);clearTimeout(settle);settle=0
      const first=!view
      view=r
      if(first&&box){
        // The measured pane already provides the final pixel dimensions.
        // Start its centre tiles now, before the first animation frame.
        geometry=layout()
        if(geometry){
          queue=geometry.plan.tiles.map(t=>t.key)
          capacity=Math.max(queue.length+parallel,small?22:48)
          pump()
        }
      }
      if(box&&position(box)){
        canvas.dataset.quality='motion'
        settle=window.setTimeout(redraw,84)
        return
      }
      schedule()
    },
    retry(){errors.clear();clearTimeout(settle);redraw()},
    dispose(){
      disposed=true;clearTimeout(idle);clearTimeout(settle);base.onload=null
      cancelAnimationFrame(raf)
      observer.disconnect()
      base.removeAttribute('src')
      for(const request of pending.values())request.abort()
      for(const tile of cache.values())release(tile)
      pending.clear();decoding.clear();cache.clear()
    },
  }
}
