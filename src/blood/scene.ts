import type {Family} from './samples'
import type {Request} from './raster'
import type {Plane} from './study'
import {aligned,dot,facing,frontScale,initial,limit,magnify,onPlane,project,turnMatrix,type Lens,type Vector} from './plane'

type Appearance={mask:number;opacity:number;plane:Plane|null}
type Panel={canvas:HTMLCanvasElement;marker:HTMLElement}
type Config={
  change:(zoom:number)=>void;error:()=>void;status:(selected:number,pinned:boolean)=>void
  loaded:(covered:boolean,empty:boolean)=>void
}
type View={request:Request;key:string;index:number}
type Output=View&{pixels:ArrayBuffer}
type Job={serial:number;views:View[];started:number}
type Message={particles:Float32Array}|{pixels:ArrayBuffer[]}
type Channel={worker:Worker;active?:Job;waiting:boolean;spare:ArrayBuffer[]}

// Offload both refinement and interaction. A full render cannot block the
// first motion frame. Only retain a single pending pose per channel.
export function orbit(nodes:Panel[],kind:Family,appearance:Appearance,hooks:Config){
  const controller=new AbortController(),{signal}=controller
  const latest:Array<Output|undefined>=[]
  const start=(props:{kind:Family;particles?:Float32Array},fine:boolean)=>{
    const worker=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'})
    const channel:Channel={worker,waiting:false,spare:[]}
    worker.onerror=fail
    worker.onmessage=({data}:MessageEvent<Message>)=>{
      if(signal.aborted||failed)return
      if('particles' in data){
        fast=start({kind,particles:data.particles},false)
        if(interacting)queue(false)
      }else finish(channel,data.pixels,fine)
    }
    worker.postMessage(props,props.particles?[props.particles.buffer]:[])
    return channel
  }
  let failed=false,fast:Channel|undefined,serial=0,still=-1,budget=88200
  let lens=initial(facing(appearance.plane)),flat=initial()
  let targetId=0,target:Vector|null=null,interacting=false,raf=0,timer=0
  const detail=start({kind},true)
  function fail(){
    if(!failed&&!signal.aborted){failed=true;hooks.error()}
  }
  const pixelAt=(output:Output,x:number,y:number)=>{
    const {w,h}=output.request
    const u=Math.floor(x+.5),v=Math.floor(y+.5)
    return u<0||v<0||u>=w||v>=h?0:new Uint8Array(output.pixels,w*h*4)[v*w+u]
  }
  function place(){
    for(let i=0;i<nodes.length;i++){
      const {marker}=nodes[i],frame=latest[i]
      marker.hidden=true
      if(!frame||!target)continue
      const {w,h,cx,cy,matrix,scale}=frame.request
      const [u,v]=project(matrix,target)
      const a=cx+u*scale,b=cy-v*scale
      if(a<0||b<0||a>=w||b>=h)continue
      // Adjacent pixels on an oblique cut can round to opposite sides
      // of a fine boundary. Only mark the same structure on the exposed cap.
      const expected=128|targetId
      let found=false
      for(let y=-1;y<=1&&!found;y++)for(let x=-1;x<=1;x++)
        if(pixelAt(frame,a+x,b+y)===expected){found=true;break}
      if(!found)continue
      marker.hidden=false
      marker.style.left=((a+.5)*100/w)+'%'
      marker.style.top=((b+.5)*100/h)+'%'
    }
  }
  function pin(point:Vector|null,id=0){
    target=point;targetId=id;place();hooks.status(id,!!target)
  }
  function display(output:Output){
    const {request,index,pixels}=output,{w,h,matrix,fine,mask,cut,normal}=request
    const {canvas}=nodes[index],ctx=canvas.getContext('2d')
    if(!ctx){fail();return}
    if(canvas.width!==w)canvas.width=w
    if(canvas.height!==h)canvas.height=h
    ctx.putImageData(new ImageData(new Uint8ClampedArray(pixels,0,w*h*4),w,h),0,0)
    canvas.dataset.quality=fine?'fine':'motion'
    canvas.dataset.pose=matrix.map(v=>v.toFixed(4)).join(',')
    canvas.dataset.plane=cut===null?'off':[...normal!,cut].map(v=>v.toFixed(4)).join(',')
    canvas.dataset.mask=String(mask)
    if(fine){
      const back=!!normal&&!index&&dot(matrix,normal,6)<=.01
      const empty=new Uint8Array(pixels,w*h*4).every(v=>v===0)
      canvas.dataset.empty=String(empty)
      canvas.dataset.away=String(back)
    }
  }
  function finish(channel:Channel,data:ArrayBuffer[],fine:boolean){
    const job=channel.active
    if(!job)return
    const ms=performance.now()-job.started
    if(!fine)budget=limit(budget*(ms>16?.78:ms<9?1.07:1),42000,112000)
    // During continuous motion accept the latest completed fast frame.
    // A late reply must never overwrite a sharper image of the same pose.
    if(job.serial===serial&&(fine||still<serial)||!fine&&interacting&&job.serial>still){
      if(fine)still=job.serial
      for(let i=0;i<data.length;i++){
        const view=job.views[i]
        const prior=latest[view.index]
        if(prior)(prior.request.fine?detail:fast??channel).spare[view.index]=prior.pixels
        latest[view.index]={...view,pixels:data[i]}
        display(latest[view.index]!)
      }
      place()
      if(fine){
        const main=nodes[0].canvas.dataset,last=nodes[nodes.length-1].canvas.dataset
        hooks.loaded(main.away==='true',last.empty==='true')
      }
    }else job.views.forEach(({index},i)=>{channel.spare[index]=data[i]})
    channel.active=undefined
    if(channel.waiting)queue(fine)
  }
  function queue(fine:boolean){
    const channel=fine?detail:fast
    if(!channel||failed||signal.aborted)return
    if(channel.active){channel.waiting=true;return}
    channel.waiting=false
    if(fine&&interacting||!fine&&!interacting)return
    const {plane,mask,opacity}=appearance
    const slice=plane?aligned(plane):undefined
    const views:View[]=[],buffers:ArrayBuffer[]=[]
    for(let i=0;i<nodes.length;i++){
      const c=nodes[i].canvas,width=c.clientWidth,height=c.clientHeight
      if(!width||!height)continue
      const l=i?flat:lens,matrix=i?slice!:l.matrix
      const area=fine?(i?351000:440000):i?budget*.68:budget
      const ratio=Math.min(fine?Math.max(1.4,devicePixelRatio):1,Math.sqrt(area/(width*height)))
      const w=Math.max(1,Math.round(width*ratio)),h=Math.max(1,Math.round(height*ratio))
      const cut=plane?plane.depth*.01:null,normal=slice?.slice(6)
      const key=[width,height,mask,l.zoom,l.x,l.y,cut,normal?.join(','),i||opacity,...matrix].join('/')
      // The optical section is already aligned with the fixed solid
      // plane. Orbiting the 3D view needn't recalculate it.
      const prev=latest[i]
      if(prev?.key===key&&(prev.request.fine||!fine))continue
      const scale=Math.min(w,h)*frontScale*l.zoom
      const request:Request={w,h,matrix,cx:w*(.5+l.x)-.5,cy:h*(.5+l.y)-.5,scale,cut,
        normal,planeOnly:i===1,opacity,mask,fine}
      const reuse=channel.spare[i]
      if(reuse&&reuse.byteLength===5*w*h){request.buffer=reuse;buffers.push(reuse)}
      delete channel.spare[i]
      views.push({request,index:i,key})
    }
    if(!views.length)return
    channel.active={views,serial,started:performance.now()}
    channel.worker.postMessage(views.map(v=>v.request),buffers)
  }
  function request(quick=true){
    serial++
    interacting=quick
    clearTimeout(timer)
    if(!raf)raf=requestAnimationFrame(()=>{raf=0;queue(!interacting)})
    if(quick)timer=window.setTimeout(()=>request(false),100)
  }
  function set(next:Lens,i=0,quick=true){
    if(!i){
      if(lens.zoom!==next.zoom)hooks.change(next.zoom)
      lens=next
    }else flat=next
    request(quick)
  }
  function turn(x:number,y:number){set({...lens,matrix:turnMatrix(lens.matrix,x,y)})}
  const zoom=(factor:number,i=0,x=0,y=0)=>set(magnify(i?flat:lens,factor,x,y),i)
  function reset(){
    flat=initial()
    pin(null)
    set(initial(facing(appearance.plane)))
  }
  function select(index:number,x:number,y:number){
    const frame=latest[index]
    if(!frame)return
    const {w,h,matrix,scale,cx,cy,cut}=frame.request
    const a=(x+.5)*w-.5,b=(y+.5)*h-.5
    const id=pixelAt(frame,a,b)
    if(!id){pin(null);return}
    const plane=appearance.plane
    if(plane&&cut===plane.depth*.01&&(id&128)){
      pin(onPlane(matrix,plane,(a-cx)/scale,(cy-b)/scale),id&127)
    }else pin(null,id&127)
  }
  let viewSize=''
  function measure(){
    const key=nodes.map(({canvas})=>canvas.clientWidth+'x'+canvas.clientHeight).join('/')
    if(key===viewSize)return
    viewSize=key
    request(false)
  }
  const size=new ResizeObserver(measure)
  nodes.forEach(({canvas},index)=>{
    const points=new Map<number,[number,number]>()
    let drag=false,ox=0,oy=0
    size.observe(canvas)
    const relative=(x:number,y:number):[number,number]=>{
      const r=canvas.getBoundingClientRect()
      return [(x-r.left)/r.width-.5,(y-r.top)/r.height-.5]
    }
    function pan(dx:number,dy:number){
      const v=index?flat:lens,b=v.zoom*.75
      set({...v,x:limit(v.x+dx/canvas.clientWidth,-b,b),y:limit(v.y+dy/canvas.clientHeight,-b,b)},index)
    }
    canvas.addEventListener('pointerdown',e=>{
      if(e.button!==0||points.size>1)return
      canvas.setPointerCapture(e.pointerId)
      points.set(e.pointerId,[e.clientX,e.clientY])
      drag=points.size===2;ox=e.clientX;oy=e.clientY
    },{signal})
    canvas.addEventListener('pointermove',e=>{
      const old=points.get(e.pointerId)
      if(!old)return
      if(Math.hypot(e.clientX-ox,e.clientY-oy)>3)drag=true
      if(!drag)return
      points.set(e.pointerId,[e.clientX,e.clientY])
      if(points.size===2){
        const other=[...points].find(([id])=>id!==e.pointerId)![1]
        const a=Math.max(1,Math.hypot(old[0]-other[0],old[1]-other[1]))
        const b=Math.hypot(e.clientX-other[0],e.clientY-other[1])
        zoom(b/a,index,...relative((e.clientX+other[0])*.5,(e.clientY+other[1])*.5))
      }else{
        const dx=e.clientX-old[0],dy=e.clientY-old[1]
        if(index||e.shiftKey)pan(dx,dy)
        else turn(dx*.009,dy*.009)
      }
    },{signal})
    canvas.addEventListener('pointerup',e=>{
      if(points.delete(e.pointerId)&&!drag)select(index,...relative(e.clientX,e.clientY))
    },{signal})
    canvas.addEventListener('lostpointercapture',e=>points.delete(e.pointerId),{signal})
    canvas.addEventListener('wheel',e=>{
      e.preventDefault()
      const delta=e.deltaY*(e.deltaMode?24:1)
      zoom(Math.exp(-limit(delta,-162,162)*.002),index,...relative(e.clientX,e.clientY))
    },{signal,passive:false})
    canvas.addEventListener('keydown',e=>{
      const x=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0,y=e.key==='ArrowUp'?-1:e.key==='ArrowDown'?1:0
      if(x||y){
        if(index||e.shiftKey)pan(-x*32,-y*32)
        else turn(x*.15,y*.15)
      }else if(e.key==='Home')reset()
      else if(e.key==='+'||e.key==='=')zoom(1.2,index)
      else if(e.key==='-')zoom(1/1.2,index)
      else return
      e.preventDefault()
      e.stopPropagation()
    },{signal})
  })
  measure()
  return {zoom,turn,reset,clear:()=>pin(null),
    align(){
      pin(null)
      flat=initial()
      set(initial(appearance.plane?aligned(appearance.plane):facing(null)))
    },
    fitSlice(){set(initial(),1)},
    configure(next:Appearance){
      if(next.plane===appearance.plane&&next.mask===appearance.mask&&next.opacity===appearance.opacity)return
      const p=next.plane,b=appearance.plane
      appearance=next
      if(p?.axis!==b?.axis||p?.tilt!==b?.tilt){
        flat=initial()
        lens={...lens,matrix:facing(p)}
      }
      pin(null)
      request(true)
    },
    dispose(){
      controller.abort()
      size.disconnect()
      cancelAnimationFrame(raf);clearTimeout(timer)
      fast?.worker.terminate();detail.worker.terminate()
    }
  }
}
export type Scene=ReturnType<typeof orbit>
