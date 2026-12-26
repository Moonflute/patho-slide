import {materials,coefficients,withLobes} from './materials'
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
flat out int material;
void main(){
  pigment=palette[int(attr.x)];
  material=int(max(0.,floor(pigment.a/256.)));
  pigment.a-=256.*float(material);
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
flat in int material;
uniform float isolate, plane;
uniform vec3 axis;
uniform mat3 camera;
uniform sampler3D grain,tissue;
uniform vec4 properties[${coefficients.length/4}];
out vec4 result;
float noise3(vec3 v){return texture(grain,(v+.5)/64.).r-.5;}
float cell(vec3 v){return texture(tissue,(v+.5)/64.).r;}
void main(){
  if(pigment.a<0. || (isolate>0. && pigment.a!=isolate) || dot(pos,axis)>plane)discard;
#ifdef PICK
  result=vec4(pigment.a/255.,0.,0.,1.);
#else
  vec3 n=surface.z<0.?-surface:surface;
  vec4 gloss=properties[2*material],detail=properties[2*material+1];
  int type=int(detail.x);
  float base=.845+.31*shades.y;
  float warm=0.,shine=1.;
#ifndef FAST
  if(detail.z>0.){
    // Object coordinates keep surface texture fixed under rotation.
    float cloud=noise3(pos*4.7);
    float field=noise3(pos*18.+vec3(cloud,0.,0.));
    float grain1=noise3(pos*84.);
    float grain2=noise3(pos*278.);
    float a=.112*field+.086*grain1+.103*grain2;
    float b=.127*cloud-.062*grain1+.063*grain2;
    base*=1.+detail.z*(cloud*.19+field*.19+grain1*.135+grain2*.084);
    warm=detail.z*(field*.13+cloud*.24+grain1*.052);
    shine=1.+detail.z*(cloud*.48+grain1*.41+grain2*.56);
    if(type==2||type==3){
      vec3 p=pos*64.*detail.y+vec3(field*1.16+cloud*3.2,grain1*.65+field,cloud*2.64+field*.65);
      float lobe=cell(p);
      float gutter=max(0.,1.-4.*lobe);
      float power=type==2?.16:.083;
      a+=(lobe-cell(p+vec3(.95,0.,.32)))*power;
      b+=(lobe-cell(p+vec3(0.,.95,-.23)))*power;
      base*=1.+power*(.64*lobe-.165-.18*gutter);
      warm+=power*(.22*gutter-.15*lobe);
      shine*=.74+.78*lobe;
    }else if(type==1){
      float y=pos.y+.37*pos.x+.18*pos.z+pos.x*pos.y*.17;
      float streak=noise3(vec3(pos.x*24.,y*118.,pos.z*38.)*detail.y+vec3(cloud,-field*1.58,field));
      base*=1.+.083*streak;
      b+=streak*.116;
    }else if(type==4){
      vec2 q=pos.xy-vec2(.039,.006);
      float d=length(q),t=atan(q.y,q.x);
      float rays=noise3(vec3(t*55.,3.,d*8.))+.46*noise3(vec3(t*134.,4.,d*29.));
      float edge=clamp((d-.32)/.075,0.,1.);
      base*=(1.08+.92*rays)*(1.-.58*edge);
      warm+=.49*rays+.33-.91*d;
    }
    n+=gloss.w*(camera*vec3(a,b,grain1*.055));
  }
#endif
  n=normalize(n);
  n.z=abs(n.z);
  float incidence=dot(n,vec3(-.476,.66,.581));
  float wrap=max(0.,(incidence+.31)/1.31);
  float fill=max(0.,dot(n,vec3(.749,.132,.649)));
  float edge=(1.-n.z)*(1.-n.z);
  float rim=max(0.,dot(n,vec3(.664,.577,-.476)));
  float h=max(0.,dot(n,vec3(-.268,.372,.889)));
  float s=max(0.,dot(n,vec3(.635,.49,.597)));
  float broad=gloss.x*(.55*pow(h,16.)+.48*pow(h,32.)+.33*pow(s,8.));
  float sharp=gloss.y*(pow(h,128.)+.51*pow(s,32.));
  float spec=(broad+sharp)*clamp(shine,.24,1.55);
  float bounce=detail.w*(rim*1.23+.47*edge);
  float scatter=gloss.z*(1.-wrap)*(.39+edge*.39);
  float occ=mix(type==5?.88:isolate>0.?.73:.31,1.,sqrt(shades.x));
  vec3 light=vec3(.296,.271,.31)+vec3(.753,.729,.708)*wrap+vec3(.194,.224,.262)*fill
    +vec3(.31,.096,.066)*scatter+vec3(.076,.12,.17)*edge;
  vec3 lit=pigment.rgb*light*base*(1.+vec3(.16,-.78,-.61)*warm);
  lit+=spec*occ*vec3(1.,.963,.908)+bounce*vec3(.68,.88,1.);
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
  gl.useProgram(p)
  gl.uniform4fv(loc('properties[0]'),coefficients)
  gl.uniform1i(loc('tissue'),1)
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
export type Pose={yaw:number;pitch:number;zoom:number;x:number;y:number;pivot?:[number,number,number]}
type Hooks={
  url?:string
  labelsByMaterial?:string[]
  preview?:string
  small?:boolean
  onPose?:(p:Pose)=>void
  fit?:(width:number,height:number,offset:number)=>number
  preparing?:(frame:Frame)=>void
  submitted?:(frame:Frame)=>void
  onIDs?:(frame:Frame,ids:Uint8Array,w:number,h:number)=>void
  cover?:(x:number,y:number)=>number|undefined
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
  motion:boolean;fine:boolean;serial:number;pose:string;pxPerUnit:number
}
export type Picture={pixels:Uint8ClampedArray<ArrayBuffer>;ids:Uint8Array}
type Drawable={paint:(frame:Frame)=>void;dispose:()=>void}
type Output={
  backend?:(backend:string,bands:number)=>void
  show:(frame:Frame,pixels?:Uint8ClampedArray<ArrayBuffer>)=>void
  points:(frame:Frame,ids:Uint8Array,w:number,h:number)=>void
  error:()=>void
}

// Only matching anatomy needs this immutable field. Build it once, off the
// main thread, while compressed geometry is being downloaded and decoded.
let patternReady:Promise<Uint8Array|undefined>|undefined
function tissueField(){
  return patternReady??=new Promise(resolve=>{
    const task=new Worker(new URL('./materialWorker.ts',import.meta.url),{type:'module'})
    task.onmessage=({data})=>{task.terminate();resolve(data)}
    task.onerror=()=>{task.terminate();resolve(undefined)}
  })
}

function software(palette:Float32Array,out:Output,finishes:Uint8Array,area:()=>number){
  const cores=navigator.hardwareConcurrency??1
  const memory=(navigator as Navigator&{deviceMemory?:number}).deviceMemory
  const capacity=cores>=4&&(!memory||memory>4)?2:1
  return {
    make(mesh:MeshData,fine:boolean,pattern?:Uint8Array):Drawable{
      // A small preview and the motion pass keep a single worker. Parallel
      // refinement is bounded by both available cores and the display area.
      const count=fine&&area()>285000?capacity:1
      let busy:Frame|undefined,next:Frame|undefined
      let waiting=0,rgba:Uint8ClampedArray<ArrayBuffer>|undefined,labels:Uint8Array|undefined
      const buffers:Array<ArrayBuffer|undefined>=[]
      const workers=Array.from({length:count},(_,i)=>{
        const task=new Worker(new URL('./sculptWorker.ts',import.meta.url),{type:'module'})
        task.postMessage({mesh,palette,fine,finishes,pattern},i===count-1?[mesh.vertices.buffer]:[])
        task.onmessage=({data:{pixels,ids,backend}}:MessageEvent<Picture&{backend?:string}>)=>{
          const f=busy!
          if(backend&&fine)out.backend?.(backend,count)
          buffers[i]=pixels.buffer
          if(count>1){
            const offset=Math.floor(f.height*i/count)*f.width
            rgba!.set(pixels,offset*4)
            if(ids.length)labels!.set(ids,offset)
            if(--waiting)return
            pixels=rgba!;ids=labels!
          }
          out.show(f,pixels)
          if(ids.length)out.points(f,ids,f.width,f.height)
          busy=undefined
          if(next){const pending=next;next=undefined;paint(pending)}
        }
        task.onerror=out.error
        return task
      })
      function paint(f:Frame){
        if(busy){next=f;return}
        busy=f
        if(count>1){
          waiting=count
          if(rgba?.length!==f.width*f.height*4)rgba=new Uint8ClampedArray(f.width*f.height*4)
          labels=new Uint8Array(f.motion?0:f.width*f.height)
        }
        for(let i=0;i<count;i++){
          const first=Math.floor(f.height*i/count),last=Math.floor(f.height*(i+1)/count)
          // Canvas copies pixels synchronously. Reuse each transfer buffer
          // without retaining a duplicate of the posted mesh on this thread.
          const storage=buffers[i];buffers[i]=undefined
          workers[i].postMessage({frame:f,first,last,storage},storage?[storage]:[])
        }
      }
      return {paint,dispose:()=>workers.forEach(worker=>worker.terminate())}
    },
    dispose(){}
  }
}

function hardware(gl:GL,colors:Float32Array,out:Output,finishes:Uint8Array){
  const fine=program(gl,'DETAIL'),fast=program(gl,'FAST'),pick=program(gl,'PICK')
  gl.activeTexture(gl.TEXTURE0)
  const texture=grain(gl)
  const tissue=gl.createTexture()
  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_3D,tissue)
  gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,1,1,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array([97]))
  // Keep the vertex uniform count below WebGL 2's guaranteed minimum. The
  // upper bits of the palette alpha store the material's optical profile.
  const cached=new WeakMap<Float32Array,Float32Array>()
  function encode(palette:Float32Array){
    const previous=cached.get(palette)
    if(previous)return previous
    const output=palette.slice()
    for(let i=0;i<finishes.length;i++)if(output[4*i+3]>0)output[4*i+3]+=finishes[i]*256
    cached.set(palette,output)
    return output
  }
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
      gl.uniform4fv(shader.palette,encode(f.palette??colors))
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
    make(data:MeshData,_fine:boolean,map?:Uint8Array):Drawable{
      if(map){
        gl.activeTexture(gl.TEXTURE1)
        gl.bindTexture(gl.TEXTURE_3D,tissue)
        gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,64,64,64,0,gl.RED,gl.UNSIGNED_BYTE,map)
        gl.generateMipmap(gl.TEXTURE_3D)
      }
      const mesh=upload(gl,data)
      return {paint:f=>render(mesh,f),dispose:mesh.dispose}
    },
    dispose(){
      cancelRead()
      gl.deleteBuffer(pack)
      gl.deleteTexture(texture)
      gl.deleteTexture(tissue)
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
  let generation=0,refined=-1,mapW=0,mapH=0,ids:Uint8Array=new Uint8Array()
  const gl=hasAcceleration()?canvas.getContext('webgl2',{antialias:true,alpha:true,powerPreference:'high-performance'}):null
  const context=gl?null:canvas.getContext('2d')
  canvas.dataset.engine=gl?'webgl2':'worker'
  // When a thumbnail lazy-loads on the first gesture its picking buffer
  // is not ready yet. Consume one pending tap on the first matching frame.
  let pendingTap:[number,number]|undefined
  function pick(x:number,y:number){
    if(x<=-1||x>=1||y<=-1||y>=1)return
    if(!valid){if(hooks.small)pendingTap=[x,y];return}
    const cover=hooks.cover?.((1+x)/2,(1-y)/2)
    if(cover===-1)return
    const part=cover??ids[Math.floor((1-y)*mapH/2)*mapW+Math.floor((1+x)*mapW/2)]
    hooks.pick(part||0)
  }
  const output:Output={
    backend:(key,bands)=>{canvas.dataset.kernel=key;canvas.dataset.bands=String(bands)},
    show(f,pixels){
      if(signal.aborted||(f.serial!==generation&&!(dragging&&f.motion))||(!f.fine&&f.serial===refined))return
      if(f.fine&&!f.motion)refined=f.serial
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
      hooks.submitted?.(f)
      if(!f.motion)hooks.onPose?.({...pose})
      if(f.fine&&!f.motion)hooks.status('ready')
    },
    points(f,data,w,h){
      if(signal.aborted||f.serial!==generation||(!f.fine&&f.serial===refined))return
      ids=data
      mapW=w
      mapH=h
      valid=true
      if(pendingTap){pick(...pendingTap);pendingTap=undefined}
      if(hooks.onIDs)hooks.onIDs(f,ids,w,h)
      else hooks.labels(anchors(ids,w,h,4,f.focus))
    },
    error:()=>hooks.status('failed')
  }
  const finishes=materials(id,spec.materials.length,hooks.labelsByMaterial)
  const renderer=gl?hardware(gl,colors,output,finishes):software(colors,output,finishes,()=>hooks.small?0:canvas.clientWidth*canvas.clientHeight)
  const pattern=withLobes(finishes)?tissueField():undefined
  const initial=():Pose=>({yaw:spec.view[0],pitch:spec.view[1],zoom:1,x:0,y:0})
  let pose=hooks.pose?{...hooks.pose}:initial()
  let display:Display={group:0,cut:null,axis:2}
  let draft:Drawable|undefined,detail:typeof draft
  let frame=0,settle=0,dragging=false,valid=false
  let lastFrame=0,budget=gl?245000:122000,late=0,early=0
  function paint(){
    frame=0
    const mesh=dragging?draft||detail:detail||draft
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h||!mesh||signal.aborted)return
    if(gl)adaptBudget(dragging)
    const limit=dragging?budget:mesh===draft?255000:1760000
    const dpr=Math.min(devicePixelRatio*(dragging?1:1.16),Math.sqrt(limit/(w*h)))
    const width=Math.round(w*dpr),height=Math.round(h*dpr)
    const offset=display.separation??0
    const scale=(hooks.fit?.(w,h,offset)??Math.min(w*.91,h*.926)*spec.view[2]/(1+.37*offset))*pose.zoom
    const matrix=camera(pose)
    // For close-ups, rotate about the selected anatomy, not the centre of
    // the entire body region. Projection, labels, cut and picks share this.
    const pivot=pose.pivot
    const anchor=(k:number)=>pivot?scale*(pivot[0]*matrix[k]+pivot[1]*matrix[k+3]+pivot[2]*matrix[k+6]):0
    const requested:Frame={...display,width,height,matrix,transform:[scale/w,scale/h,pose.x-anchor(0)/w,pose.y-anchor(1)/h],
      motion:dragging,fine:mesh===detail,serial:generation,pxPerUnit:scale/2,
      pose:[pose.yaw,pose.pitch,pose.zoom,pose.x,pose.y,...(pivot??[])].map(x=>x.toFixed(4)).join(',')}
    hooks.preparing?.(requested)
    mesh.paint(requested)
  }
  function adaptBudget(moving:boolean){
    const now=performance.now()
    if(moving&&lastFrame){
      const dt=now-lastFrame
      // Avoid reallocating the canvas on every fast or slow frame.
      if(dt>24&&dt<250){late++;early=0}
      else if(dt<18){early++;late=Math.max(0,late-1)}
      if(late>=2){budget=Math.max(gl?105000:72000,budget*.75);late=0}
      if(early>=12){budget=Math.min(gl?325000:155000,budget*1.22);early=0}
    }
    lastFrame=moving?now:0
  }
  function request(moving=false,delay=110,upgrade=false){
    // A more detailed mesh at the same pose may finish after a quick first
    // preview. Accept the preview until the precise frame is actually visible.
    if(!upgrade){valid=false;generation++}
    clearTimeout(settle)
    if(!dragging&&!upgrade)hooks.labels([])
    if(moving&&!dragging)hooks.motion?.()
    dragging=moving
    if(!frame)frame=requestAnimationFrame(paint)
    if(moving)settle=window.setTimeout(()=>request(),delay)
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
        const [m,map]=await Promise.all([reader.read(mini),pattern])
        if(signal.aborted)return
        detail=renderer.make(m,true,map);request()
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
      const [m,map]=await Promise.all([reader.read(hooks.url!),pattern])
      if(signal.aborted)return
      if(hooks.mesh)hooks.mesh(gl?m:structuredClone(m))
      detail=renderer.make(m,true,map)
      if(!dragging)request(false,0,true)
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
      if(!dragging)request(false,0,true)
    }catch{if(!signal.aborted)hooks.status(draft?'partial':'failed')}
  }
  void load().finally(reader.dispose)
  const clamp=(v:number,l:number,h:number)=>Math.max(l,Math.min(h,v))
  const pan=(v:number)=>clamp(v,-Math.max(0,pose.zoom-.75),Math.max(0,pose.zoom-.75))
  function zoom(factor:number,x=0,y=0){
    const next=clamp(pose.zoom*factor,.6,hooks.preview&&!hooks.small?64:6)
    const ratio=next/pose.zoom
    pose.zoom=next
    pose.x=pan(x+(pose.x-x)*ratio)
    pose.y=pan(y+(pose.y-y)*ratio)
    hooks.zoom(next)
    request(true,60)
  }
  function rotate(x:number,y:number){
    pose.yaw+=x
    pose.pitch=clamp(pose.pitch+y,-Math.PI/2,Math.PI/2)
    request(true,55)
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
    if(!fingers.delete(e.pointerId))return
    if(moved){
      if(!fingers.size&&dragging){
        clearTimeout(settle)
        settle=window.setTimeout(()=>request(),18)
      }
      return
    }
    pick(...relative(e.clientX,e.clientY))
  },{signal})
  canvas.addEventListener('lostpointercapture',e=>fingers.delete(e.pointerId),{signal})
  canvas.addEventListener('contextmenu',e=>e.preventDefault(),{signal})
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    zoom(Math.exp(-clamp(e.deltaY,-200,200)*.00166),...relative(e.clientX,e.clientY))
  },{signal,passive:false})
  const reset=()=>{pendingTap=undefined;pose=initial();hooks.zoom(1);request()}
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
  return {zoom,reset,rotate,pick,orient(p:Partial<Pose>,motion=false){
    pose={...pose,...p}
    hooks.zoom(pose.zoom)
    request(motion)
  },pose:()=>({...pose}),set(next:Display){
    const moving=display.separation!==next.separation||display.cut!==null&&next.cut!==null&&
      (next.cut!==display.cut||next.axis!==display.axis||next.direction?.some((n,i)=>n!==display.direction?.[i]))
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
