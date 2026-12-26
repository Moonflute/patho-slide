import {clamp,project,type Window3D} from './camera.ts'
import type {Shapes,Vec} from './model.ts'

// Orthographic ray intersections with atom spheres and finite cylinders.
// Each fragment contributes only its nearest surface to the common depth
// buffer. All dimensions, including the camera's depth, are expressed in px.
export function raster(){
  let depth=new Float32Array(0),pixels=new Uint32Array(0)
  let w=0,h=0
  function put(index:number,z:number,x:number,y:number,n:number,c:number,shade:number){
    if(depth[index]>z)return
    depth[index]=z
    const key=Math.max(0,-.42*x-.59*y+.69*n)
    const rim=Math.max(0,.73*x-.61*y-.3*n)
    let bright=Math.max(0,-.229*x-.32*y+.919*n)
    bright*=bright;bright*=bright;bright*=bright;bright*=bright;bright*=bright
    const spec=bright*116*shade
    const f=shade*(.38+key*.57+n*.14+rim*.38)
    const r=Math.min(255,(c>>16)*f+spec+2)
    const g=Math.min(255,((c>>8)&255)*f+spec+3)
    const b=Math.min(255,(c&255)*f+spec+6)
    pixels[index]=0xff000000|((b|0)<<16)|((g|0)<<8)|(r|0)
  }
  function sphere([ox,oy,oz]:Vec,r:number,c:number,shade:number){
    const top=Math.max(0,Math.ceil(oy-r)),bottom=Math.min(h-1,Math.floor(oy+r))
    const k=1/r
    for(let j=top;j<=bottom;j++){
      const y=j-oy,rr=r*r-y*y,span=Math.sqrt(rr)
      const x0=Math.max(0,Math.ceil(ox-span)),x1=Math.min(w-1,Math.floor(ox+span))
      for(let i=x0;i<=x1;i++){
        const x=i-ox,z=Math.sqrt(rr-x*x)
        put(j*w+i,oz+z,x*k,y*k,z*k,c,shade)
      }
    }
  }
  function cylinder(a:Vec,b:Vec,r:number,ac:number,bc:number,sa:number,sb:number){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    const len=Math.hypot(dx,dy)
    if(len<.001)return
    const inv=1/Math.hypot(len,dz),slope=dz*inv,front=len*inv,ux=dx/len,uy=dy/len
    const top=Math.max(0,Math.ceil(Math.min(a[1],b[1])-r))
    const bottom=Math.min(h-1,Math.floor(Math.max(a[1],b[1])+r))
    const left=Math.max(0,Math.ceil(Math.min(a[0],b[0])-r))
    const right=Math.min(w-1,Math.floor(Math.max(a[0],b[0])+r))
    const k=1/r
    for(let j=top;j<=bottom;j++){
      const y=j-a[1]
      for(let i=left;i<=right;i++){
        const x=i-a[0],lateral=y*ux-x*uy
        if(Math.abs(lateral)>r)continue
        const s=x*ux+y*uy,q=Math.sqrt(r*r-lateral*lateral)
        const foot=s+q*slope
        if(foot<0||foot>len)continue
        const z=a[2]+(s*slope+q)/front
        const first=foot<len*.5
        put(j*w+i,z,-(lateral*uy+ux*slope*q)*k,(lateral*ux-uy*slope*q)*k,
          front*q*k,first?ac:bc,first?sa:sb)
      }
    }
  }
  function shadePockets(radius:number){
    // Two spiral rings sample neighbouring surfaces. In-plane illumination is
    // kept independent of rotation and no back wall is drawn around the model.
    const offsets:number[]=[]
    for(let k=0;k<14;k++){
      const r=radius*(k<7?.43:1)
      offsets.push(Math.round(r*Math.cos(2.4*k))+w*Math.round(r*Math.sin(2.4*k)))
    }
    const threshold=radius*.16,scale=1/radius
    for(let i=0;i<w*h;i++){
      const c=pixels[i]
      if(!c)continue
      const x=i%w
      if(x<radius||x>=w-radius)continue
      let hits=0
      const z=depth[i]+threshold
      for(let j=0;j<offsets.length;j++){
        const at=i+offsets[j]
        if(at<0||at>=w*h)continue
        const d=depth[at]-z
        if(d>0&&d<radius*3)hits+=Math.min(1,d*scale*2.2,3-d*scale)
      }
      if(hits===0)continue
      const t=1-.031*hits
      pixels[i]=0xff000000|((((c>>16)&255)*t)<<16)|((((c>>8)&255)*t)<<8)|((c&255)*t)
    }
  }
  return function draw(scene:Shapes,cam:Window3D,precise:boolean,reuse?:ArrayBuffer){
    w=cam.w;h=cam.h
    if(depth.length<w*h)depth=new Float32Array(w*h)
    depth.fill(-Infinity,0,w*h)
    if(reuse&&reuse.byteLength===w*h*4)pixels=new Uint32Array(reuse)
    if(pixels.length!==w*h)pixels=new Uint32Array(w*h)
    else pixels.fill(0)
    const {balls,rods}=scene
    const xyz=balls.map(p=>project(cam,p.xyz))
    // Draw the surfaces nearest the eye first to reduce overdraw when
    // rendering space-filling representations.
    const order=balls.map((_,i)=>i).sort((a,b)=>xyz[b][2]-xyz[a][2])
    for(const i of order){
      const {r,color,shade}=balls[i]
      sphere(xyz[i],Math.max(.65,r*cam.scale),color,shade)
    }
    for(const {a,b,r} of rods){
      const u=balls[a],v=balls[b]
      cylinder(xyz[a],xyz[b],Math.max(.6,r*cam.scale),u.color,v.color,u.shade,v.shade)
    }
    if(precise)shadePockets(clamp(Math.round(cam.scale*.59),4,34))
    return pixels.buffer as ArrayBuffer
  }
}
