import {basis,glandCenter,identify,inverse,surfaceScale,type Rotation} from './series.ts'
import {frames} from './frames.ts'
import {traces,surface} from './traces.ts'

// Fixed geometry derived from the traced contours ONLY. GPU transforms change
// presentation spacing and reveal plates. No measurements in the z direction.
const stack=frames.colon.frames
export const origin={x:332,y:391}
const sample=traces[stack[0].n][0].length
const stride=9
export function buildGeometry(){
  const vertices:number[]=[],index:number[]=[]
  const point=(g:number,s:number,i:number)=>traces[stack[s].n][g][(i+sample)%sample]
  const length=stack.length
  const walls:number[]=[],caps:number[]=[],edges:number[]=[]
  // Normal at each sample uses the adjacent points along the same ring and
  // the nearest available ring above and below. Endpoint differences are one-sided.
  for(let g=0;g<4;g++){
    const offset=vertices.length/stride
    for(let s=0;s<length;s++){
      const lo=Math.max(s-1,0),hi=Math.min(s+1,length-1)
      for(let i=0;i<=sample;i++){
        const a=point(g,s,i),p=point(g,s,i-1),q=point(g,s,i+1)
        const u=point(g,lo,i),v=point(g,hi,i)
        const dx=q.x-p.x,dy=q.y-p.y
        vertices.push(a.x,a.y,s,dy,-dx,(dx*(v.y-u.y)-dy*(v.x-u.x))/(hi-lo),g,0,i/sample)
      }
    }
    walls.push(index.length)
    for(let s=0;s<length-1;s++)for(let i=0;i<sample;i++){
      const span=sample+1,p=offset+s*span+i,q=p+1
      index.push(p,q,p+span,p+span,q,q+span)
    }
    edges.push(index.length)
    for(let i=0;i<length;i++)for(let j=0;j<sample;j++)index.push(offset+i*(sample+1)+j)
    caps.push(index.length)
    for(let s=0;s<length;s++){
      const first=vertices.length/stride,c=glandCenter(stack[s],g)
      vertices.push(c.x,c.y,s,0,0,1,g,1,0)
      for(let i=0;i<sample;i++){
        const p=point(g,s,i)
        vertices.push(p.x,p.y,s,0,0,1,g,1,0)
        index.push(first,first+i+1,first+(i+1)%sample+1)
      }
    }
  }
  return {vertices:Float32Array.from(vertices),indices:Uint16Array.from(index),walls,caps,edges,sample,length}
}

const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 indices;
out float arc;
uniform mat3 camera,source;
uniform vec2 size;
uniform float stepSize;
out vec3 n;
out vec3 point;
out vec2 uv;
flat out int shape;
flat out int cap;
void main(){
  arc=indices.z;
  point=position;
  shape=int(indices.x);
  cap=int(indices.y);
  vec3 centered=vec3(position.xy-vec2(${origin.x}.,${origin.y}.),(position.z-3.5)*stepSize);
  vec3 eye=camera*centered;
  n=camera*normalize(vec3(normal.xy,normal.z/stepSize));
  gl_Position=vec4(eye.x*size.x,-eye.y*size.y,-eye.z/1800.,1.);
  uv=(source*vec3(position.xy,1.)).xy;
}`
const frag=`#version 300 es
precision highp float;
in vec3 n;
in vec3 point;
in vec2 uv;
in float arc;
flat in int shape;
flat in int cap;
uniform sampler2D base,detail,margin;
uniform vec4 target;
uniform vec3 palette[4];
uniform int pick;
uniform int wire;
uniform float focus;
out vec4 color;
float hash(vec2 p) {
  vec3 u=fract(vec3(p.xyx)*vec3(.1031,.1137,.13787));
  u+=dot(u,u.yzx+19.19);
  return fract((u.x+u.y)*u.z);
}
void main(){
  vec3 dye=palette[shape];
  bool marked=shape==pick;
  if(wire>0){
    color=wire==1?vec4(1.,.91,.59,1.):vec4(dye,marked?.79:.45);
    return;
  }
  if(cap==1){
    vec2 local=(uv-target.xy)/target.zw;
    vec3 sample1=texture(base,uv/vec2(1280,960)).rgb;
    if(min(local.x,local.y)>=0. && max(local.x,local.y)<=1.)sample1=texture(detail,local).rgb;
    color=vec4(sample1,1.);
    return;
  }
  // Adjacent rows contain the measured boundary intensity in two sections.
  // Only longitudinal interpolation is used between them.
  vec2 wall=vec2(arc+0.5/384.,(point.z+0.5+8.*float(shape))/32.);
  vec3 stain=texture(margin,wall).rgb;
  float gradient=texture(margin,wall+vec2(.004,0)).g-texture(margin,wall-vec2(.004,0)).g;
  vec3 normal=normalize(n+vec3(gradient*.23,.12*gradient,gradient*.08));
  if(normal.z<0.)normal=-normal;
  float light=clamp(dot(normal,normalize(vec3(-.58,-.68,.57))),0.,1.);
  float sheen=pow(max(0.,dot(normal,normalize(vec3(-.43,-.4,1.)))),28.);
  float edge=pow(max(0.,1.-normal.z),2.);
  float level=point.z;
  float ring=1.-smoothstep(.012,.085,abs(level-round(level)));
  float section=1.-smoothstep(.03,.12,abs(level-focus));
  float grain=hash(floor(vec2(arc*823.,point.z*52.)))-.5;
  vec3 pigment=mix(stain*vec3(1.,.91,.76),dye,marked?.60:.22);
  vec3 shell=pigment*(.47+.57*light+.079*grain+.04*ring);
  shell+=vec3(.22,.20,.17)*sheen+vec3(.17,.23,.29)*edge;
  if(!marked&&pick>=0)shell*=.82;
  color=vec4(mix(shell,vec3(.98,.79,.44),section*.91),1.);
}`

type GL=WebGL2RenderingContext
function createProgram(gl:GL){
  const program=gl.createProgram()!
  for(const [type,text] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,frag]] as const){
    const shader=gl.createShader(type)!
    gl.shaderSource(shader,text);gl.compileShader(shader)
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader)??'Shader compile error')
    gl.attachShader(program,shader);gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program)??'Link error')
  gl.useProgram(program)
  return program
}

function colors(){
  return surface.flatMap(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255))
}
export type GeometryView={index:number;gap:number;rotation:Rotation;selected:number;cut:boolean;
    low?:HTMLImageElement;high?:HTMLImageElement;wall?:HTMLImageElement;solo:boolean}
export function engine(el:HTMLCanvasElement){
  const gl=el.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power',depth:true})
  if(!gl)throw new Error('WebGL 2 unavailable')
  const program=createProgram(gl)
  const buffers:WebGLBuffer[]=[]
  const {vertices,indices,walls,caps,edges,sample,length}=buildGeometry()
  const bind=(target:number,value:Float32Array|Uint16Array)=>{
    const buffer=gl.createBuffer()!
    gl.bindBuffer(target,buffer);gl.bufferData(target,value,gl.STATIC_DRAW)
    buffers.push(buffer)
  }
  bind(gl.ARRAY_BUFFER,vertices);bind(gl.ELEMENT_ARRAY_BUFFER,indices)
  for(let i=0;i<3;i++){
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i,3,gl.FLOAT,false,stride*4,i*12)
  }
  const uniform=(name:string)=>gl.getUniformLocation(program,name)
  const cam=uniform('camera'),source=uniform('source'),size=uniform('size'),step=uniform('stepSize')
  const target=uniform('target'),pick=uniform('pick'),focus=uniform('focus'),wire=uniform('wire')
  gl.uniform3fv(uniform('palette[0]'),colors())
  const textures=['base','detail','margin'].map((name,i)=>{
    gl.uniform1i(uniform(name),i)
    const tex=gl.createTexture()
    gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,tex)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,i===2?gl.REPEAT:gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([206,145,158,255]))
    return tex
  })
  const loaded:(HTMLImageElement|undefined)[]=[]
  const texture=(i:number,img:HTMLImageElement|undefined)=>{
    if(!img||img===loaded[i])return
    gl.activeTexture(gl.TEXTURE0+i)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
    loaded[i]=img
  }
  gl.enable(gl.DEPTH_TEST)
  gl.depthFunc(gl.LEQUAL)
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA)
  return {
    draw({index,gap,rotation,selected,cut,low,high,wall,solo}:GeometryView){
      const {width:w,height:h}=el
      const frame=stack[index]
      const mat=basis(rotation),s=2*surfaceScale(gap,w,h,rotation.zoom)
      gl.viewport(0,0,w,h)
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
      el.dataset.frame=String(frame.n)
      if(!low){el.dataset.quality='loading';el.dataset.native='0';return}
      gl.uniformMatrix3fv(cam,false,[mat[0],mat[3],mat[6],mat[1],mat[4],mat[7],mat[2],mat[5],mat[8]])
      gl.uniform2f(size,s/w,s/h)
      const [a,b,c,d,e,f]=inverse(frame?.m??identify)
      gl.uniformMatrix3fv(source,false,[a,b,0,c,d,0,e,f,1])
      gl.uniform1f(step,gap)
      gl.uniform1i(pick,selected)
      gl.uniform1f(focus,index)
      gl.uniform4fv(target,high?[...frame.box]:[-5,-5,1,1])
      texture(0,low);texture(1,high);texture(2,wall)
      gl.uniform1i(wire,0)
      for(let g=0;g<4;g++){
        if(solo&&g!==selected)continue
        const count=6*sample*(cut?index:length-1)
        gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,2*walls[g])
        if(cut||index===length-1)
          gl.drawElements(gl.TRIANGLES,3*sample,gl.UNSIGNED_SHORT,2*(caps[g]+index*sample*3))
      }
      gl.enable(gl.BLEND)
      gl.depthMask(false)
      for(let g=0;g<4;g++){
        if(solo&&g!==selected)continue
        for(let i=cut?length-1:index;i>=index;i--){
          gl.uniform1i(wire,i===index?1:2)
          gl.drawElements(gl.LINE_LOOP,sample,gl.UNSIGNED_SHORT,2*(edges[g]+i*sample))
        }
      }
      gl.depthMask(true);gl.disable(gl.BLEND)
      el.dataset.quality=low.naturalWidth===1280?'fine':'preview';el.dataset.native=high?.naturalWidth===1280?'40':low.naturalWidth===1280?'10':'0'
    },
    dispose(){
      for(const b of buffers)gl.deleteBuffer(b)
      for(const tex of textures)gl.deleteTexture(tex)
      gl.deleteProgram(program)
    }
  }
}
