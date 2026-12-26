import {clamp,project,rotate,window3D,zoomTo,type Lens,type Pose,type Window3D} from './camera'
import type {OutlineTable} from './assembly'
import type {Shapes} from './model'
import type {Request} from './renderWorker'

type View={cam:Window3D;css:Window3D;ratio:number}
type Pending={views:View[];pose:Pose;layers:Shapes[];fine:boolean;buffers?:ArrayBuffer[]}
type Hooks={
  components?:OutlineTable
  zoom:(scale:number)=>void
  failure:()=>void
  pick?:(i:number,id:number)=>void
  overlayHit?:(u:number,v:number)=>number|undefined
  hover?:(i:number,id:number)=>void
  overlay:(ctx:CanvasRenderingContext2D,cam:Window3D,i:number,pose:Pose,scene:Shapes)=>void
  shown?:(fine:boolean)=>void
}

// Pan, orbit and dolly use a single pose for all linked panels. Only one
// worker request may be in flight. New input replaces any pending pose.
export function surface(nodes:HTMLCanvasElement[],layers:Shapes[],initial:Pose,hooks:Hooks){
  const renderer=new Worker(new URL('./renderWorker.ts',import.meta.url),{type:'module'})
  const abort=new AbortController(),{signal}=abort
  let dirty=true,pose=initial,requested=false,moving=false
  let raf=0,timer=0,failed=false,started=0,budget=171000
  let pending:Pending|undefined,last:Pending|undefined
  const fail=()=>{if(!failed){failed=true;hooks.failure()}}
  renderer.onerror=fail
  if(hooks.components)renderer.postMessage({components:hooks.components})
  function draw(frame:Pending){
    if(!frame.buffers)return
    for(const [i,node] of nodes.entries()){
      const {cam,css,ratio}=frame.views[i]
      const ctx=node.getContext('2d')
      if(!ctx){fail();return}
      if(node.width!==cam.w)node.width=cam.w
      if(node.height!==cam.h)node.height=cam.h
      ctx.putImageData(new ImageData(new Uint8ClampedArray(frame.buffers[i]),cam.w,cam.h),0,0)
      ctx.save()
      ctx.scale(ratio,ratio)
      hooks.overlay(ctx,css,i,frame.pose,frame.layers[i])
      ctx.restore()
      node.dataset.quality=frame.fine?'fine':'motion'
      node.dataset.pose=[...frame.pose.view.matrix,frame.pose.view.zoom,frame.pose.view.x,frame.pose.view.y].map(n=>n.toFixed(4)).join(',')
    }
    hooks.shown?.(frame.fine)
  }
  let recycle:ArrayBuffer[]=[]
  renderer.onmessage=({data:{pixels:data,kernel}}:MessageEvent<{pixels:ArrayBuffer[];kernel:string}>)=>{
    if(signal.aborted||!pending)return
    for(const node of nodes)if(node.dataset.kernel!==kernel)node.dataset.kernel=kernel
    const t=performance.now()-started
    if(!pending.fine)budget=clamp(budget*(t>14?.78:t<8?1.055:1),82000,224000)
    // Linked panes are replaced together. Retain the current buffer for
    // immediate label changes. Return the previous buffers on the next draw.
    if(pending.layers===layers||hooks.components&&moving&&!pending.fine){
      recycle=last?.buffers??[]
      last={...pending,buffers:data}
      draw(last)
    }else recycle=data
    pending=undefined
    if(requested&&!raf)submit()
  }
  function submit(){
    raf=0
    if(pending||failed||signal.aborted)return
    const views:View[]=[]
    for(const node of nodes){
      const w=node.clientWidth,h=node.clientHeight
      if(w<1||h<1)return
      const outer=nodes.length>1?.65:1
      const ratio=Math.min(moving?1:Math.min(2.2,Math.max(1.6,devicePixelRatio)),Math.sqrt(outer*(moving?budget:1140000)/(w*h)))
      views.push({css:window3D(pose,w,h),cam:window3D(pose,Math.round(w*ratio),Math.round(h*ratio)),ratio})
    }
    pending={views,pose,layers,fine:!moving}
    const request:Request={windows:views.map(v=>v.cam),buffers:recycle,fine:!moving}
    if(dirty){request.layers=layers;dirty=false}
    requested=false
    started=performance.now()
    renderer.postMessage(request,recycle)
    recycle=[]
  }
  function request(quick=false){
    if(signal.aborted||failed)return
    clearTimeout(timer)
    moving=quick
    requested=true
    // Reserve the next frame even when this one is in flight. Scheduling
    // it only from the reply would miss every third vsync on a 60 Hz screen.
    if(!raf)raf=requestAnimationFrame(submit)
    if(quick)timer=window.setTimeout(()=>request(),92)
  }
  function set(view:Lens,quick=true){
    if(view.zoom!==pose.view.zoom)hooks.zoom(view.zoom)
    pose={...pose,view}
    request(quick)
  }
  function zoom(factor:number,x=0,y=0){set(zoomTo(pose.view,factor,x,y))}
  function turn(dx:number,dy:number,roll=0){
    set({...pose.view,matrix:rotate(pose.view.matrix,dx,dy,roll)})
  }
  function pan(dx:number,dy:number){
    const v=pose.view
    const limit=Math.max(.25,v.zoom-.17)
    set({...v,x:clamp(v.x+dx,-limit,limit),y:clamp(v.y+dy,-limit,limit)})
  }
  function reset(){set(initial.view,false)}
  const observer=new ResizeObserver(()=>request())
  for(const [i,node] of nodes.entries()){
    observer.observe(node)
    const fingers=new Map<number,[number,number]>()
    let moved=false,beginX=0,beginY=0,previous=-1
    const relative=(x:number,y:number):[number,number]=>{
      const rect=node.getBoundingClientRect()
      return [(x-rect.x)/rect.width-.5,(y-rect.y)/rect.height-.5]
    }
    const hit=(x:number,y:number)=>{
      if(!last||last.layers!==layers&&!hooks.components)return -1
      const cam=last.views[i].css
      const [u,v]=relative(x,y)
      const onLabel=hooks.overlayHit?.((u+.5)*cam.w,(v+.5)*cam.h)
      if(onLabel!==undefined)return onLabel
      let z=-Infinity,best=Infinity,id=-1
      for(const ball of last.layers[i].balls){
        const p=project(cam,ball.xyz)
        const radius=ball.r*cam.scale,d=Math.hypot(p[0]-(u+.5)*cam.w,p[1]-(v+.5)*cam.h)
        const surface=p[2]+Math.sqrt(Math.max(0,radius*radius-d*d))
        const gap=Math.max(0,d-radius)
        if(gap<=6&&(gap<best||gap===best&&surface>z)){
          z=surface;best=gap;id=ball.id
        }
      }
      return id
    }
    const hover=(id:number)=>{
      if(id===previous)return
      previous=id
      node.style.cursor=id<0?'':'crosshair'
      hooks.hover?.(i,id)
    }
    node.addEventListener('pointerdown',e=>{
      node.setPointerCapture(e.pointerId)
      fingers.set(e.pointerId,[e.clientX,e.clientY])
      beginX=e.clientX;beginY=e.clientY
      moved=fingers.size>1
    },{signal})
    node.addEventListener('pointermove',e=>{
      const last=fingers.get(e.pointerId)
      if(!last){if(hooks.hover)hover(hit(e.clientX,e.clientY));return}
      const dx=e.clientX-last[0],dy=e.clientY-last[1]
      moved||=Math.hypot(e.clientX-beginX,e.clientY-beginY)>3
      if(!moved)return
      hover(-1)
      fingers.set(e.pointerId,[e.clientX,e.clientY])
      const w=node.clientWidth,h=node.clientHeight
      if(fingers.size>1){
        const other=Array.from(fingers.entries()).find(([id])=>id!==e.pointerId)![1]
        const length=(x:number,y:number)=>Math.max(1,Math.hypot(x-other[0],y-other[1]))
        zoom(length(e.clientX,e.clientY)/length(...last),...relative((other[0]+e.clientX)/2,(other[1]+e.clientY)/2))
        pan(dx/(2*w),dy/(2*h))
      }else if(e.shiftKey||e.buttons===2)pan(dx/w,dy/h)
      else turn(.008*dx,.008*dy)
    },{signal})
    node.addEventListener('pointerleave',()=>hover(-1),{signal})
    node.addEventListener('pointerup',e=>{
      if(fingers.delete(e.pointerId)&&!moved&&e.button===0&&hooks.pick)hooks.pick(i,hit(e.clientX,e.clientY))
    },{signal})
    node.addEventListener('contextmenu',e=>e.preventDefault(),{signal})
    node.addEventListener('lostpointercapture',e=>fingers.delete(e.pointerId),{signal})
    node.addEventListener('wheel',e=>{
      e.preventDefault()
      zoom(Math.exp(-clamp(e.deltaY,-200,200)*.0018),...relative(e.clientX,e.clientY))
    },{signal,passive:false})
    node.addEventListener('keydown',e=>{
      switch(e.key){
        case 'ArrowLeft':turn(-.14,0);break
        case 'ArrowRight':turn(.14,0);break
        case 'ArrowUp':turn(0,-.14);break
        case 'ArrowDown':turn(0,.14);break
        case '+':case '=':zoom(1.2);break
        case '-':zoom(1/1.2);break
        case 'Home':reset();break
        default:return
      }
      e.preventDefault()
    },{signal})
  }
  request()
  return {reset,zoom,turn,view:()=>pose.view,
    label:()=>{if(last&&last.layers===layers)draw(last)},
    scene:(next:Shapes[],quick=false,fit?:Pose)=>{
      if(fit){initial=pose=fit;hooks.zoom(pose.view.zoom)}
      layers=next;dirty=true;request(quick)
    },
    dispose(){
      abort.abort()
      observer.disconnect()
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      renderer.terminate()
    },
  }
}
export type Surface=ReturnType<typeof surface>
