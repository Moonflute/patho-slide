import {home} from './anatomy'
import {defaultAngle} from './atlasCatalog'
import {initialCamera,volumeName} from './volumeView'
import type {Source} from './volumeData'
import type {Pose} from './tissueVolume'
import type {Reply,Request} from './atlasWorker'

export function volumeEngine(canvas:HTMLCanvasElement,source:Source,ready:(request?:Request,scale?:number)=>void,onError?:()=>void){
  const ctx=canvas.getContext('2d')!
  const camera='topic' in source?initialCamera(source.topic):home
  const angle='topic' in source?defaultAngle(source.topic):0
  const poster=new Image()
  let worker:Worker|undefined
  let requestedFine=-1,previewAt=0,slow=0
  let latest:Pose|undefined,ids:Uint8Array|undefined
  let serial=0,previewPending=false,settled=false,key='',timer=0,disposed=false
  let showStill=false,homeView=false,failed=false,pendingPick:(()=>void)|undefined
  const base=new URL('./specimens/',document.baseURI).href

  function start(){
    if(worker||disposed)return
    worker=new Worker(new URL('./atlasWorker.ts',import.meta.url),{type:'module'})
    worker.onmessage=onFrame
    if(onError)worker.onerror=()=>{if(!disposed)onError()}
    worker.postMessage({source,base})
  }
  // Leave the first paint to the section and the matching pre-rendered
  // pose. Rapid navigation does not fetch intermediate 3D volumes.
  const warm=window.setTimeout(start,95)
  function request(fine:boolean){
    if(!latest||previewPending||disposed||fine&&requestedFine===serial)return
    const width=canvas.clientWidth,height=canvas.clientHeight
    // A single-pane switch can hide this canvas during the settle timer.
    // Forget the key so restoring that exact size schedules the missed pass.
    if(!width||!height){key='';return}
    start()
    const cap=fine?1580000:slow>=2?21600:width<500?30800:42500
    if(!fine)previewAt=performance.now()
    const ratio=Math.min(fine?Math.max(width<500?1.45:1.1,Math.min(2,devicePixelRatio)):1,
      Math.sqrt(cap/(width*height)))
    const w=Math.round(width*ratio),h=Math.round(height*ratio)
    const message:Request={...latest,w,h,fine,serial}
    if(fine)requestedFine=serial
    previewPending=!fine
    worker!.postMessage(message)
  }
  function showPose(){
    if(!homeView||disposed||!poster.naturalWidth)return
    if(!canvas.clientWidth||!canvas.clientHeight){key='';return}
    const w=canvas.width=Math.round(canvas.clientWidth*1.5),h=canvas.height=Math.round(canvas.clientHeight*1.5)
    const size=Math.min(w,h)
    ctx.imageSmoothingQuality='high'
    ctx.drawImage(poster,(w-size)/2,(h-size)/2,size,size)
    canvas.dataset.backend='volume-still'
    canvas.dataset.pose=[angle,0,50,null].join(',')
    canvas.dataset.quality=showStill?'fine':'preview'
    ready()
  }
  function render(pose:Pose){
    const next=JSON.stringify([canvas.clientWidth,canvas.clientHeight,pose])
    if(key===next)return
    key=next;latest=pose;serial++;settled=false;pendingPick=undefined
    clearTimeout(timer)
    canvas.dataset.quality='preview'
    homeView=!failed&&!pose.open&&!pose.mask&&pose.selected===null&&
      pose.stain==='H&E'&&pose.angle===angle&&!pose.azimuth&&pose.position===50&&
      pose.pitch===camera.pitch&&pose.yaw===camera.yaw&&pose.zoom===camera.zoom
    showStill=homeView&&canvas.clientWidth<500
    if(homeView){
      ids=undefined
      if(!poster.src)poster.src=new URL(volumeName(source)+'-3d.webp',base).href
      else showPose()
      if(!showStill)request(true)
      return
    }
    request(false)
    // A cut preview is cheap and the final pass can be interrupted by
    // another drag. Wait just over two display frames for the next move.
    timer=window.setTimeout(()=>{settled=true;request(true)},pose.open?36:76)
  }
  poster.onload=showPose
  poster.onerror=()=>{
    failed=true
    if(latest&&homeView&&!disposed){key='';render(latest)}
  }
  function onFrame({data}:MessageEvent<Reply>){
    const {w,h,fine,serial:id,angle,azimuth,position,selected}=data.request
    if(!fine){
      previewPending=false
      const cost=performance.now()-previewAt
      if(cost>28)slow=Math.min(5,slow+1)
      else if(cost<13)slow=Math.max(0,slow-1)
    }
    if(disposed||showStill&&!pendingPick)return
    if(homeView&&!fine){
      // A pending drag preview must not overwrite a restored home pose.
      if(!showStill||pendingPick)request(true)
      return
    }
    if(id===serial||!fine&&!homeView){
      if(fine)homeView=false
      if(canvas.width!==w)canvas.width=w
      if(canvas.height!==h)canvas.height=h
      ctx.putImageData(new ImageData(data.pixels as Uint8ClampedArray<ArrayBuffer>,w,h),0,0)
      ids=data.ids
      canvas.dataset.backend='volume'
      canvas.dataset.pose=[angle,azimuth??0,position,selected].join(',')
      canvas.dataset.quality=fine?'fine':'preview'
      ready(data.request,data.scale)
      if(fine&&id===serial&&pendingPick){pendingPick();pendingPick=undefined}
    }
    if(!fine){
      if(id!==serial)request(false)
      else if(settled)request(true)
    }
  }
  return {
    render,
    inspect(){
      if(!ids&&showStill){
        showStill=false
        request(true)
      }
      return ids
    },
    pick(x:number,y:number,select:(id:number|null)=>void){
      const pick=()=>{
        const id=x>=0&&x<1&&y>=0&&y<1?ids?.[Math.floor(y*canvas.height)*canvas.width+Math.floor(x*canvas.width)]:0
        select(id?id-1:null)
      }
      if(ids&&canvas.dataset.quality==='fine')pick()
      else{pendingPick=pick;request(true)}
    },
    dispose(){disposed=true;clearTimeout(warm);clearTimeout(timer);worker?.terminate()},
  }
}
