import type {unpackMesh} from './meshData'
import {anchors,type Anchor} from './atlasLabels'
import type {Specimen} from './sculptCatalog'

const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 point;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 attr;
uniform mat3 camera;
uniform float offsetX;
uniform vec4 transform;
uniform vec4 palette[224];
out vec3 pos, surface;
out vec2 shades;
flat out vec4 pigment;
void main(){
  pigment=palette[int(attr.x)];
  float shift=offsetX*(pigment.a==2.? .72 : -.28);
  pos=point*1.6+vec3(shift,0.,shift*.51);
  vec3 eye=camera*pos;
  gl_Position=vec4(eye.xy*transform.xy+transform.zw,-eye.z*.34,1.);
  surface=camera*normal;
  shades=attr.yz/255.;
}`

const fragment=`#version 300 es
precision highp float;
precision highp sampler3D;
in vec3 pos, surface;
in vec2 shades;
flat in vec4 pigment;
uniform float isolate, plane;
uniform vec3 axis;
uniform sampler3D grain;
out vec4 result;
float noise3(vec3 v){return texture(grain,v).r-.5;}
void main(){
  if(pigment.a<0. || (isolate>0. && pigment.a!=isolate) || dot(pos,axis)>plane)discard;
#ifdef PICK
  result=vec4(pigment.a/255.,0.,0.,1.);
#else
  vec3 n=normalize(surface);
  if(!gl_FrontFacing)n=-n;
  float variation=(shades.y-.5)*.36;
  float occ=mix(.36,1.,sqrt(shades.x));
  if(isolate>0.)occ=mix(.51,1.,sqrt(shades.x));
  vec3 color=pigment.rgb;
  float fleck=0.;
#ifndef FAST
  // Object-space textures remain registered during orbit and sectioning.
  float cloud=noise3(pos*.21);
  float tissue=noise3(pos*.78+cloud*.016);
  float fine=noise3(pos*2.1);
  float speckle=noise3(pos*4.95);
  float cells=smoothstep(.25,.51,tissue+.41*cloud+.42*fine);
  color*=1.+cloud*vec3(.21,.36,.29)+tissue*vec3(.18,.245,.18)+fine*.181+speckle*.103;
  color=mix(color,color*vec3(.62,.4,.68),cells*.79);
  fleck=.22*fine+.14*speckle;
  n=normalize(n+vec3(tissue*.172+fleck,cloud*.094-fleck,0.));
#endif
  vec3 key=normalize(vec3(-.54,.76,.67));
  float incidence=dot(n,key);
  float wrap=max(0.,(incidence+.32)/1.32);
  float edge=pow(1.-clamp(n.z,0.,1.),2.);
  float fill=max(0.,dot(n,vec3(.56,.07,.7)));
  float sheen=max(0.,dot(n,normalize(key+vec3(0,0,1))));
  float back=max(0.,dot(n,vec3(.51,.78,-.42)));
  vec3 direct=vec3(1.,.95,.91)*wrap*.72;
  vec3 bounce=vec3(.31,.26,.33)+vec3(.20,.23,.30)*fill;
  vec3 scatter=vec3(.13,.048,.032)*(1.-wrap)*(.25+edge);
  vec3 lit=color*(1.+variation)*(direct+bounce+scatter);
  lit+=(.235*pow(sheen,34.)+.09*pow(sheen,8.))*vec3(1.,.966,.936);
  lit+=(.25*back+.067*edge)*vec3(.64,.87,1.);
  lit+=edge*color*.168;
  result=vec4(lit*occ,1.);
#endif
}`

type GL=WebGL2RenderingContext
function program(gl:GL,stage:string){
  const p=gl.createProgram()!
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const){
    const s=gl.createShader(type)!
    gl.shaderSource(s,source.replace('es\n','es\n#define '+stage+'\n'))
    gl.compileShader(s)
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s)||'shader')
    gl.attachShader(p,s)
    gl.deleteShader(s)
  }
  gl.linkProgram(p)
  if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p)||'shader link')
  const loc=(name:string)=>gl.getUniformLocation(p,name)
  return {p,offset:loc('offsetX'),camera:loc('camera'),transform:loc('transform'),palette:loc('palette[0]'),
    isolate:loc('isolate'),plane:loc('plane'),axis:loc('axis')}
}

function grain(gl:GL){
  const tex=gl.createTexture()
  gl.bindTexture(gl.TEXTURE_3D,tex)
  const data=new Uint8Array(64**3)
  let state=191923
  for(let i=0;i<data.length;i++){
    state=(Math.imul(1664525,state)+1013904223)>>>0
    data[i]=state>>>24
  }
  gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,64,64,64,0,gl.RED,gl.UNSIGNED_BYTE,data)
  gl.generateMipmap(gl.TEXTURE_3D)
  return tex
}

// Stream, inflate and unpack in the background. One short-lived decoder
// handles both resolutions. Closing a viewer aborts its in-flight requests.
function meshReader(signal:AbortSignal){
  const decoder=new Worker(new URL('./meshDecodeWorker.ts',import.meta.url),{type:'module'})
  type Call={resolve:(mesh:MeshData)=>void;reject:(err:Error)=>void}
  const tasks=new Map<string,Call>()
  decoder.onmessage=({data:{key,mesh}}:MessageEvent<{key:string;mesh?:MeshData}>)=>{
    const call=tasks.get(key)
    if(mesh)call?.resolve(mesh)
    else call?.reject(new Error('Mesh unavailable'))
    tasks.delete(key)
  }
  function cancelAll(){
    for(const call of tasks.values())call.reject(new Error('Mesh interrupted'))
    tasks.clear()
  }
  decoder.onerror=cancelAll
  function dispose(){
    cancelAll()
    decoder.terminate()
    signal.removeEventListener('abort',dispose)
  }
  signal.addEventListener('abort',dispose)
  function read(url:string){
    return new Promise<MeshData>((resolve,reject)=>{
      if(signal.aborted){reject(signal.reason);return}
      const key=new URL(url,document.baseURI).href
      tasks.set(key,{resolve,reject})
      decoder.postMessage(key)
    })
  }
  return {read,dispose}
}

function upload(gl:GL,{vertices,indices}:ReturnType<typeof unpackMesh>){
  const vao=gl.createVertexArray()
  const vbo=gl.createBuffer(),ibo=gl.createBuffer()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo)
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo)
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
  gl.vertexAttribPointer(0,3,gl.SHORT,true,12,0)
  gl.vertexAttribPointer(1,3,gl.BYTE,true,12,6)
  gl.vertexAttribPointer(2,3,gl.UNSIGNED_BYTE,false,12,9)
  for(let i=0;i<3;i++)gl.enableVertexAttribArray(i)
  gl.bindVertexArray(null)
  return {vao,length:indices.length,dispose(){
    gl.deleteBuffer(vbo)
    gl.deleteBuffer(ibo)
    gl.deleteVertexArray(vao)
  }}
}

export function camera({yaw,pitch}:Pose){
  const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch)
  return [c,-s*b,s*a, 0,a,b, -s,-c*b,c*a]
}
export type Display={group:number;cut:number|null;axis:number;separation?:number;palette?:Float32Array;focus?:number;direction?:number[]}
export type Pose={yaw:number;pitch:number;zoom:number;x:number;y:number}
type Hooks={
  url?:string
  preview?:string
  small?:boolean
  onPose?:(p:Pose)=>void
  motion?:()=>void
  pose?:Pose
  mesh?:(data:MeshData)=>void
  labels:(anchors:Anchor[])=>void;pick:(group:number)=>void
  status:(state:'ready'|'failed'|'partial')=>void
  zoom:(value:number)=>void
}
export type MeshData=ReturnType<typeof unpackMesh>
export type Frame=Display&{
  width:number;height:number;matrix:number[];transform:[number,number,number,number]
  motion:boolean;fine:boolean;serial:number;pose:string
}
export type Picture={frame:Frame;pixels:Uint8ClampedArray<ArrayBuffer>;ids:Uint8Array}
type Drawable={paint:(frame:Frame)=>void;dispose:()=>void}
type Output={
  show:(frame:Frame,pixels?:Uint8ClampedArray<ArrayBuffer>)=>void
  points:(frame:Frame,ids:Uint8Array,w:number,h:number)=>void
  error:()=>void
}

function software(palette:Float32Array,out:Output){
  return {
    make(mesh:MeshData,fine:boolean):Drawable{
      const worker=new Worker(new URL('./sculptWorker.ts',import.meta.url),{type:'module'})
      worker.postMessage({mesh,palette,fine},[mesh.vertices.buffer])
      let busy=false,next:Frame|undefined
      function paint(f:Frame){
        if(busy){next=f;return}
        busy=true
        worker.postMessage(f)
      }
      worker.onmessage=({data:{pixels,ids,frame:f}}:MessageEvent<Picture>)=>{
        out.show(f,pixels)
        if(ids.length)out.points(f,ids,f.width,f.height)
        busy=false
        if(next){paint(next);next=undefined}
      }
      worker.onerror=out.error
      return {paint,dispose:()=>worker.terminate()}
    },
    dispose(){}
  }
}

function hardware(gl:GL,colors:Float32Array,out:Output){
  const fine=program(gl,'DETAIL'),fast=program(gl,'FAST'),pick=program(gl,'PICK')
  const texture=grain(gl)
  gl.enable(gl.DEPTH_TEST)
  gl.disable(gl.DITHER)
  const framebuffer=gl.createFramebuffer()
  const color=gl.createRenderbuffer(),depth=gl.createRenderbuffer()
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer)
  const size=320
  for(const [buffer,format,attachment] of [[color,gl.RGBA8,gl.COLOR_ATTACHMENT0],[depth,gl.DEPTH_COMPONENT16,gl.DEPTH_ATTACHMENT]] as const){
    gl.bindRenderbuffer(gl.RENDERBUFFER,buffer)
    gl.renderbufferStorage(gl.RENDERBUFFER,format,size,size)
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,attachment,gl.RENDERBUFFER,buffer)
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  const ids=new Uint8Array(size*size),pixels=new Uint8Array(ids.length*4)
  const pack=gl.createBuffer()
  let wait=0,sync:WebGLSync|null=null
  function cancelRead(){
    clearTimeout(wait)
    gl.deleteSync(sync)
    sync=null
  }
  function render(mesh:ReturnType<typeof upload>,f:Frame){
    cancelRead()
    const {width,height}=f
    if(gl.canvas.width!==width)gl.canvas.width=width
    if(gl.canvas.height!==height)gl.canvas.height=height
    function draw(shader:typeof fine){
      const picking=shader===pick
      gl.bindFramebuffer(gl.FRAMEBUFFER,picking?framebuffer:null)
      gl.viewport(0,0,picking?size:width,picking?size:height)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      gl.useProgram(shader.p)
      gl.bindVertexArray(mesh.vao)
      gl.uniformMatrix3fv(shader.camera,false,f.matrix)
      gl.uniform4f(shader.transform,...f.transform)
      gl.uniform4fv(shader.palette,f.palette??colors)
      gl.uniform1f(shader.offset,f.separation??0)
      gl.uniform1f(shader.isolate,f.group)
      gl.uniform1f(shader.plane,f.cut??3)
      gl.uniform3fv(shader.axis,f.direction??[[1,0,0],[0,1,0],[0,0,1]][f.axis])
      gl.drawElements(gl.TRIANGLES,mesh.length,gl.UNSIGNED_INT,0)
    }
    draw(f.motion?fast:fine)
    out.show(f)
    if(f.motion)return
    // Read the small ID buffer asynchronously. Avoid synchronizing the GPU
    // with pointer input while the fine image is still being rendered.
    wait=window.setTimeout(()=>{
      draw(pick)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack)
      gl.bufferData(gl.PIXEL_PACK_BUFFER,pixels.length,gl.STREAM_READ)
      gl.readPixels(0,0,size,size,gl.RGBA,gl.UNSIGNED_BYTE,0)
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
      gl.bindFramebuffer(gl.FRAMEBUFFER,null)
      sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
      gl.flush()
      function check(){
        if(!sync)return
        const state=gl.clientWaitSync(sync,0,0)
        if(state===gl.TIMEOUT_EXPIRED){wait=window.setTimeout(check,16);return}
        cancelRead()
        if(state===gl.WAIT_FAILED)return
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack)
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,pixels)
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null)
        for(let y=0;y<size;y++)for(let x=0;x<size;x++)ids[y*size+x]=pixels[((size-y-1)*size+x)*4]
        out.points(f,ids,size,size)
      }
      check()
    },65)
  }
  return {
    make(data:MeshData):Drawable{
      const mesh=upload(gl,data)
      return {paint:f=>render(mesh,f),dispose:mesh.dispose}
    },
    dispose(){
      cancelRead()
      gl.deleteBuffer(pack)
      gl.deleteTexture(texture)
      gl.deleteFramebuffer(framebuffer)
      gl.deleteRenderbuffer(color)
      gl.deleteRenderbuffer(depth)
      for(const shader of [fast,fine,pick])gl.deleteProgram(shader.p)
    }
  }
}

let accelerated:boolean|undefined
function hasAcceleration(){
  if(accelerated!==undefined)return accelerated
  const probe=document.createElement('canvas').getContext('webgl2',{failIfMajorPerformanceCaveat:true})
  const ext=probe?.getExtension('WEBGL_debug_renderer_info')
  accelerated=!!probe&&(!ext||!/swiftshader|llvmpipe|software/i.test(probe.getParameter(ext.UNMASKED_RENDERER_WEBGL)))
  probe?.getExtension('WEBGL_lose_context')?.loseContext()
  return accelerated
}
export type Orbit=ReturnType<typeof orbit>
export function orbit(canvas:HTMLCanvasElement,id:string,spec:Specimen,hooks:Hooks){
  const abort=new AbortController(),{signal}=abort
  canvas.addEventListener('webglcontextlost',()=>hooks.status('failed'),{signal})
  const colors=new Float32Array(Math.max(64,spec.materials.length*4))
  for(const [i,[hex,group]] of spec.materials.entries()){
    const n=parseInt(hex,16)
    colors.set([(n>>16)/255,((n>>8)&255)/255,(n&255)/255,group],i*4)
  }
  let generation=0,mapW=0,mapH=0,ids:Uint8Array=new Uint8Array()
  const gl=hasAcceleration()?canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'}):null
  const context=gl?null:canvas.getContext('2d')
  canvas.dataset.engine=gl?'webgl2':'worker'
  const output:Output={
    show(f,pixels){
      if(signal.aborted||(f.serial!==generation&&!(dragging&&f.motion)))return
      if(pixels&&context){
        adaptBudget(f.motion)
        if(canvas.width!==f.width)canvas.width=f.width
        if(canvas.height!==f.height)canvas.height=f.height
        context.putImageData(new ImageData(pixels,f.width,f.height),0,0)
      }
      canvas.dataset.quality=f.motion?'motion':f.fine?'fine':'draft'
      canvas.dataset.pose=f.pose
      canvas.dataset.group=String(f.group)
      canvas.dataset.cut=String(f.cut)
      if(f.separation!==undefined)canvas.dataset.separation=f.separation.toFixed(3)
      if(!f.motion)hooks.onPose?.({...pose})
      if(f.fine&&!f.motion)hooks.status('ready')
    },
    points(f,data,w,h){
      if(signal.aborted||f.serial!==generation)return
      ids=data
      mapW=w
      mapH=h
      valid=true
      hooks.labels(anchors(ids,w,h,hooks.url?spec.parts.length:4,f.focus))
    },
    error:()=>hooks.status('failed')
  }
  const renderer=gl?hardware(gl,colors,output):software(colors,output)
  const initial=()=>({yaw:spec.view[0],pitch:spec.view[1],zoom:1,x:0,y:0})
  let pose=hooks.pose?{...hooks.pose}:initial()
  let display:Display={group:0,cut:null,axis:2}
  let draft:Drawable|undefined,detail:typeof draft
  let frame=0,settle=0,dragging=false,valid=false
  let lastFrame=0,budget=gl?245000:135000
  function paint(){
    frame=0
    const mesh=dragging?draft||detail:detail||draft
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h||!mesh||signal.aborted)return
    if(gl)adaptBudget(dragging)
    const dpr=Math.min(devicePixelRatio*(dragging?1:1.16),Math.sqrt((dragging?budget:1760000)/(w*h)))
    const width=Math.round(w*dpr),height=Math.round(h*dpr)
    const scale=Math.min(w*.91,h*.926)*pose.zoom*spec.view[2]/(1+.37*(display.separation??0))
    mesh.paint({...display,width,height,matrix:camera(pose),transform:[scale/w,scale/h,pose.x,pose.y],
      motion:dragging,fine:mesh===detail,serial:generation,
      pose:[pose.yaw,pose.pitch,pose.zoom,pose.x,pose.y].map(x=>x.toFixed(4)).join(',')})
  }
  function adaptBudget(moving:boolean){
    const now=performance.now()
    if(moving&&lastFrame){
      const dt=now-lastFrame
      if(dt>24&&dt<250)budget=Math.max(gl?105000:72000,budget*.78)
      if(dt<18)budget=Math.min(gl?325000:155000,budget*1.08)
    }
    lastFrame=moving?now:0
  }
  function request(moving=false){
    valid=false
    generation++
    clearTimeout(settle)
    if(!dragging)hooks.labels([])
    if(moving&&!dragging)hooks.motion?.()
    dragging=moving
    if(!frame)frame=requestAnimationFrame(paint)
    if(moving)settle=window.setTimeout(()=>request(),145)
  }
  const prefix='./specimens/'+id+'-sculpt'
  const reader=meshReader(signal)
  // Workstation thumbnails request only the protected low-detail surface.
  // A full anatomy viewport streams both resolutions concurrently. Microscopy
  // overlays and plane contours always receive the full-resolution surface.
  async function loadHuman(){
    const mini=hooks.preview!
    if(hooks.small){
      try{
        const m=await reader.read(mini)
        if(signal.aborted)return
        detail=renderer.make(m,true);request()
        return
      }catch{if(signal.aborted)return} // retry via the full reference mesh
    }
    const lightweight=async()=>{
      if(hooks.small)return
      const m=await reader.read(mini)
      if(signal.aborted)return
      draft=renderer.make(m,false)
      if(!detail&&!dragging)request()
    }
    const reference=async()=>{
      const m=await reader.read(hooks.url!)
      if(signal.aborted)return
      if(hooks.mesh)hooks.mesh(gl?m:structuredClone(m))
      detail=renderer.make(m,true)
      if(!dragging)request()
    }
    await Promise.allSettled([lightweight(),reference()])
    if(!signal.aborted&&!detail)hooks.status(draft?'partial':'failed')
  }
  async function load(){
    if(hooks.preview)return loadHuman()
    if(!hooks.url)try{
      const data=await reader.read(prefix+'-draft.vol')
      if(signal.aborted)return
      draft=renderer.make(data,false)
      request()
    }catch{if(signal.aborted)return}
    try{
      const data=await reader.read(hooks.url??prefix+'.vol')
      if(signal.aborted)return
      if(hooks.mesh)hooks.mesh(gl?data:structuredClone(data))
      detail=renderer.make(data,true)
      if(!dragging)request()
    }catch{if(!signal.aborted)hooks.status(draft?'partial':'failed')}
  }
  void load().finally(reader.dispose)
  const clamp=(v:number,l:number,h:number)=>Math.max(l,Math.min(h,v))
  const pan=(v:number)=>clamp(v,-Math.max(0,pose.zoom-.75),Math.max(0,pose.zoom-.75))
  function zoom(factor:number,x=0,y=0){
    const next=clamp(pose.zoom*factor,.6,6)
    const ratio=next/pose.zoom
    pose.zoom=next
    pose.x=pan(x+(pose.x-x)*ratio)
    pose.y=pan(y+(pose.y-y)*ratio)
    hooks.zoom(next)
    request(true)
  }
  function rotate(x:number,y:number){
    pose.yaw+=x
    pose.pitch=clamp(pose.pitch+y,-Math.PI/2,Math.PI/2)
    request(true)
  }
  const fingers=new Map<number,[number,number]>()
  let moved=false,startX=0,startY=0
  const relative=(x:number,y:number):[number,number]=>{
    const rect=canvas.getBoundingClientRect()
    return [2*(x-rect.x)/rect.width-1,1-2*(y-rect.y)/rect.height]
  }
  canvas.addEventListener('pointerdown',e=>{
    fingers.set(e.pointerId,[e.clientX,e.clientY])
    canvas.setPointerCapture(e.pointerId)
    startX=e.clientX
    startY=e.clientY
    moved=fingers.size>1
  },{signal})
  canvas.addEventListener('pointermove',e=>{
    const prev=fingers.get(e.pointerId)
    if(!prev)return
    const dx=e.clientX-prev[0],dy=e.clientY-prev[1]
    moved||=Math.hypot(e.clientX-startX,e.clientY-startY)>3
    if(!moved)return
    fingers.set(e.pointerId,[e.clientX,e.clientY])
    if(fingers.size>1){
      const other=Array.from(fingers.entries()).find(([key])=>key!==e.pointerId)![1]
      const distance=(x:number,y:number)=>Math.max(1,Math.hypot(x-other[0],y-other[1]))
      zoom(distance(e.clientX,e.clientY)/distance(...prev),...relative((other[0]+e.clientX)/2,(other[1]+e.clientY)/2))
      pose.x=pan(pose.x+dx/canvas.clientWidth)
      pose.y=pan(pose.y-dy/canvas.clientHeight)
    }else if(e.shiftKey||e.buttons===2){
      pose.x=pan(pose.x+2*dx/canvas.clientWidth)
      pose.y=pan(pose.y-2*dy/canvas.clientHeight)
      request(true)
    }else rotate(-dx*.008,dy*.008)
  },{signal})
  canvas.addEventListener('pointerup',e=>{
    if(!fingers.delete(e.pointerId)||moved||!valid)return
    const [x,y]=relative(e.clientX,e.clientY)
    const part=ids[Math.floor((1-y)*mapH/2)*mapW+Math.floor((1+x)*mapW/2)]
    hooks.pick(part||0)
  },{signal})
  canvas.addEventListener('lostpointercapture',e=>fingers.delete(e.pointerId),{signal})
  canvas.addEventListener('contextmenu',e=>e.preventDefault(),{signal})
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    zoom(Math.exp(-clamp(e.deltaY,-200,200)*.00166),...relative(e.clientX,e.clientY))
  },{signal,passive:false})
  const reset=()=>{pose=initial();hooks.zoom(1);request()}
  canvas.addEventListener('keydown',e=>{
    switch(e.key){
      case 'ArrowLeft':rotate(.108,0);break
      case 'ArrowRight':rotate(-.108,0);break
      case 'ArrowUp':rotate(0,.108);break
      case 'ArrowDown':rotate(0,-.108);break
      case '+':case '=':zoom(1.24);break
      case '-':zoom(.8);break
      case 'Home':reset();break
      default:return
    }
    e.preventDefault()
  },{signal})
  const observer=new ResizeObserver(()=>request())
  observer.observe(canvas)
  return {zoom,reset,rotate,orient(p:Partial<Pose>,motion=false){
    pose={...pose,...p}
    hooks.zoom(pose.zoom)
    request(motion)
  },pose:()=>({...pose}),set(next:Display){
    const moving=display.separation!==next.separation||display.cut!==null&&next.cut!==null&&next.cut!==display.cut
    display=next
    request(moving)
  },dispose(){
    abort.abort()
    observer.disconnect()
    clearTimeout(settle)
    cancelAnimationFrame(frame)
    draft?.dispose()
    detail?.dispose()
    renderer.dispose()
  }}
}
