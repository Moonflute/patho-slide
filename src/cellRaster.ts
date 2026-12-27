// Orthographic rendering for the two teaching views. All triangles, including
// those of the instanced granules, come from the same meshes as the pick ray.
// No browser, WebGL, OffscreenCanvas or WebAssembly dependency in this module.
export type Surface={
  positions:Float32Array
  normals:Float32Array
  indices:Uint16Array|Uint32Array
  color:number
  opacity:number
  membrane:boolean
  flat:boolean
}
// Each draw has a projection (16), a normal transform (9) and a local
// clipping plane (4). The camera is orthographic, so clip w is always 1.
export const stride=29
export type Frame={width:number;height:number;matrices:Float32Array;order:Uint32Array}
export type RenderRequest={surfaces?:Surface[];frame:Frame}

export function rasterizer(){
  let surfaces:Surface[]=[]
  let depth=new Float32Array()
  let vertices=new Float32Array()
  return ({surfaces:replacement,frame}:RenderRequest)=>{
    if(replacement)surfaces=replacement
    const {width:w,height:h,matrices:m}=frame
    if(depth.length<w*h)depth=new Float32Array(w*h)
    depth.fill(1,0,w*h)
    const pixels=new Uint8ClampedArray(w*h*4)
    // Opaque elements use the depth buffer. Membranes and other translucent
    // surfaces arrive in back-to-front order and only blend in front of it.
    for(const index of frame.order){
      const {positions:p,normals:n,indices,color,opacity,membrane,flat}=surfaces[index]
      const red=color>>16,green=(color>>8)&255,blue=color&255
      const opaque=opacity===1
      const base=index*stride
      const count=p.length/3
      if(vertices.length<count*8)vertices=new Float32Array(count*8)
      const v=vertices
      let visible=false
      for(let j=0,t=0;j<p.length;j+=3,t+=8){
        const x=p[j],y=p[j+1],z=p[j+2]
        v[t]=(x*m[base]+y*m[base+4]+z*m[base+8]+m[base+12]+1)*w*.5-.5
        v[t+1]=(1-x*m[base+1]-y*m[base+5]-z*m[base+9]-m[base+13])*h*.5-.5
        v[t+2]=x*m[base+2]+y*m[base+6]+z*m[base+10]+m[base+14]
        v[t+3]=x*m[base+25]+y*m[base+26]+z*m[base+27]+m[base+28]
        if(v[t+3]>=0)visible=true
        const a=n[j],b=n[j+1],c=n[j+2]
        let nx=a*m[base+16]+b*m[base+19]+c*m[base+22]
        let ny=a*m[base+17]+b*m[base+20]+c*m[base+23]
        let nz=a*m[base+18]+b*m[base+21]+c*m[base+24]
        const length=(nz<0?-1:1)/Math.sqrt(nx*nx+ny*ny+nz*nz+1e-12)
        nx*=length;ny*=length;nz*=length
        const edge=(1-nz)*(1-nz)
        const key=Math.max(0,-.46*nx+.63*ny+.63*nz)
        const fill=Math.max(0,.72*nx+.21*ny-.32*nz)
        const half=Math.max(0,-.25*nx+.34*ny+.906*nz)
        const h2=half*half,h4=h2*h2,h8=h4*h4,h16=h8*h8
        const shine=flat?0:42*h16+38*h16*h16+(membrane?76:19)*edge
        const light=flat?1:.58+.56*key+.32*fill+.12*edge
        v[t+4]=red*light+shine
        v[t+5]=green*light+shine
        v[t+6]=blue*light+shine+fill*14
        v[t+7]=membrane?Math.min(.91,opacity*(.4+2.45*edge)):opacity
      }
      if(!visible)continue
      for(let j=0;j<indices.length;j+=3){
        const a=indices[j]*8,b=indices[j+1]*8,c=indices[j+2]*8
        const da=v[a+3],db=v[b+3],dc=v[c+3]
        if(da<0&&db<0&&dc<0)continue
        const ax=v[a],ay=v[a+1],bx=v[b],by=v[b+1],cx=v[c],cy=v[c+1]
        const left=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),right=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)))
        if(right<left)continue
        const top=Math.max(0,Math.ceil(Math.min(ay,by,cy))),bottom=Math.min(h-1,Math.floor(Math.max(ay,by,cy)))
        if(bottom<top)continue
        const det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
        if(Math.abs(det)<1e-7)continue
        const ux=(cy-ay)/det,uy=(ax-cx)/det,vx=(ay-by)/det,vy=(bx-ax)/det
        for(let y=top;y<=bottom;y++){
          let u=(left-ax)*ux+(y-ay)*uy,q=(left-ax)*vx+(y-ay)*vy
          for(let x=left;x<=right;x++,u+=ux,q+=vx){
            const r=1-u-q
            if(u<0||q<0||r<0||r*da+u*db+q*dc<0)continue
            const i=y*w+x,z=r*v[a+2]+u*v[b+2]+q*v[c+2]
            if(z>=depth[i])continue
            const k=i*4
            const R=r*v[a+4]+u*v[b+4]+q*v[c+4]
            const G=r*v[a+5]+u*v[b+5]+q*v[c+5]
            const B=r*v[a+6]+u*v[b+6]+q*v[c+6]
            if(opaque){
              depth[i]=z
              pixels[k]=R;pixels[k+1]=G;pixels[k+2]=B;pixels[k+3]=255
            }else{
              const src=r*v[a+7]+u*v[b+7]+q*v[c+7]
              const dst=(1-src)*pixels[k+3]/255,total=src+dst
              if(!total)continue
              pixels[k]=(src*R+dst*pixels[k])/total
              pixels[k+1]=(src*G+dst*pixels[k+1])/total
              pixels[k+2]=(src*B+dst*pixels[k+2])/total
              pixels[k+3]=255*total
            }
          }
        }
      }
    }
    return pixels
  }
}
