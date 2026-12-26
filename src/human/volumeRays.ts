import type {Data,RenderRequest} from './tomogram.ts'
import {missing} from './tomogram.ts'
import type {Vec} from './grid.ts'

type Field={a:Uint8Array;mask?:Uint8Array;surface?:Uint8Array;tree?:Uint8Array;dims:Vec;step:Vec;lo:Vec;hi:Vec}
const unit=(x:number)=>Math.max(0,Math.min(1,x))

// Smooth only the occupancy field, in acquisition space. The CT samples
// used for MIP and MPR are never passed through a label filter.
function soften(a:Uint8Array,dims:Vec,scratch:Uint8Array){
  const [W,H]=dims
  let src=a,dest=scratch
  for(const s of [1,W,1,W,1,W,W*H,W]){
    for(let i=0;i<s;i++)dest[i]=dest[a.length-1-i]=0
    for(let i=s,l=a.length-s;i<l;i++)dest[i]=(src[i-s]+src[i]*2+src[i+s]+2)>>2
    const old=src;src=dest;dest=old
  }
  return src
}

// Keep the exact samples for the multiplanar viewer. Ray casting uses a
// separate compact intensity field to bound the working set on mobile.
export function prepare({grid,pixels,labels,study}:Data):Field{
  const ct=!!labels
  const delta=study==='detail'?2:1
  const dims=grid.dims.map(x=>Math.floor(x/delta)) as Vec
  const step=grid.step.map(x=>x*delta) as Vec
  const [w,h,d]=dims
  const a=new Uint8Array(w*h*d)
  let mask:Uint8Array|undefined,surface:Uint8Array|undefined,tree:Uint8Array|undefined
  if(ct){
    mask=labels.slice()
    surface=new Uint8Array(a.length)
    tree=new Uint8Array(a.length)
    for(let j=0;j<a.length;j++){
      if(pixels[j]===missing||!labels[j])continue
      surface[j]=255
      if(labels[j]===13||labels[j]===6||labels[j]===7||labels[j]===8)tree[j]=255
      a[j]=Math.round(1+254*unit((pixels[j]+1010)/1350))
    }
    const temp=new Uint8Array(a.length)
    soften(surface,dims,temp)
    soften(tree,dims,temp)
  }else if(delta===1)a.set(pixels)
  else{
    const W=grid.dims[0],t=W*grid.dims[1]
    let i=0
    for(let z=0;z<d;z++)for(let y=0;y<h;y++){
      for(let x=0,j=2*(z*t+y*W);x<w;x++,j+=2){
        a[i++]=(pixels[j]+pixels[j+1]+pixels[j+W]+pixels[j+W+1]+
          pixels[j+t]+pixels[j+t+1]+pixels[j+t+W]+pixels[j+t+W+1]+4)>>3
      }
    }
  }
  const lo=grid.origin.map((x,i)=>x+(delta-1)*grid.step[i]/2) as Vec
  const hi=lo.map((x,i)=>x+(dims[i]-1)*step[i]) as Vec
  return {a,mask,surface,tree,dims,step,lo,hi}
}

// Orthographic front-to-back projection in millimetres. Rays are clipped
// against the acquisition box and (optionally) a plane at the MPR cursor.
export function cast(field:Field,req:RenderRequest,target=new Uint32Array(req.w*req.h),first=0,last=req.h){
  const {yaw,pitch,zoom,cut,at,mode,reverse,w,h,fast}=req
  const {mask,dims,step,lo,hi}=field
  const [W,H]=dims,T=W*H,ct=!!mask,mip=mode===2
  const a=ct&&!mip?(mode===1?field.tree!:field.surface!):field.a
  const s=Math.sin(yaw),c=Math.cos(yaw),m=Math.sin(pitch),n=Math.cos(pitch)
  const right=[c,s,0],down=[s*m,-c*m,-n],eye=[s*n,-c*n,m]
  const size=hi.map((x,i)=>x-lo[i]),center=size.map(x=>x/2)
  const range=Math.max(...size)
  const pitchMM=1.045*range/(zoom*Math.min(w,h))
  const start=[0,0,0],end=[...size]
  if(cut>=0){
    const x=Math.max(0,Math.min(size[cut],at-lo[cut]))
    if(reverse)start[cut]=x
    else end[cut]=x
  }
  const origin=center.map((x,i)=>x-pitchMM*(right[i]*(w-1)+down[i]*(h-1))/2)
  const row=down.map(x=>x*pitchMM),col=right.map(x=>x*pitchMM)
  const dir=eye.map(x=>1/(Math.abs(x)<1e-8?1e-8:x))
  const ds=(fast?2.52:mip?1.12:.71)*Math.min(...step)
  const [dx,dy,dz]=eye.map((x,k)=>x*ds/step[k])
  const light=eye.map((x,i)=>.74*x-.4*right[i]-.52*down[i])
  const [lx,ly,lz]=light.map((x,i)=>x/step[i])
  const [sx,sy,sz]=step
  const P=[0,0,0]
  const threshold=ct?mode===1?51:103:mode===1?193:82
  for(let j=first;j<last;j++){
    for(let k=0;k<3;k++)P[k]=origin[k]+j*row[k]
    for(let i=0;i<w;i++,P[0]+=col[0],P[1]+=col[1],P[2]+=col[2]){
      let near=1e10,far=-1e10
      for(let k=0;k<3;k++){
        const l=(start[k]-P[k])*dir[k],r=(end[k]-P[k])*dir[k]
        near=Math.min(near,Math.max(l,r))
        far=Math.max(far,Math.min(l,r))
      }
      if(far>=near){target[j*w+i]=0xff000000;continue}
      let x=(P[0]+near*eye[0])/sx,y=(P[1]+near*eye[1])/sy,z=(P[2]+near*eye[2])/sz
      let sum=0,max=0,rr=0,gg=0,bb=0
      for(let r=near;r>far;r-=ds,x-=dx,y-=dy,z-=dz){
        const ix=x|0,iy=y|0,iz=z|0
        const p=ix+iy*W+iz*T
        if(mip){
          const value=a[Math.round(x)+W*Math.round(y)+T*Math.round(z)]
          if(ct){if(value>max)max=value}else max+=value*ds
          continue
        }
        if(!ix||!iy||!iz||ix>=W-1||iy>=H-1||iz>=dims[2]-1)continue
        if(a[p]===0&&a[p+T]===0&&a[p+1]===0&&a[p+W]===0)continue
        if(fast&&a[p]<threshold*.53)continue
        const tx=x-ix,ty=y-iy,tz=z-iz
        const A=a[p]*(1-tx)+a[p+1]*tx,B=a[p+W]*(1-tx)+a[p+W+1]*tx
        const C=a[p+T]*(1-tx)+a[p+T+1]*tx,D=a[p+W+T]*(1-tx)+a[p+W+T+1]*tx
        const l=A*(1-ty)+B*ty,h=C*(1-ty)+D*ty
        const value=l*(1-tz)+h*tz
        const cap=cut>=0&&near-r<ds*.9&&Math.abs(P[cut]+near*eye[cut]+lo[cut]-at)<.001
        if(value<threshold&&!cap)continue
        let gx=((a[p]-a[p+1])*(1-ty)+(a[p+W]-a[p+W+1])*ty)*(1-tz)+
          ((a[p+T]-a[p+T+1])*(1-ty)+(a[p+T+W]-a[p+T+W+1])*ty)*tz
        let gy=(A-B)*(1-tz)+(C-D)*tz,gz=l-h
        if(!fast&&ix<W-2&&iy<H-2&&iz<dims[2]-2){
          gx=gx*.31+((a[p-1]-a[p+1])*(1-tx)+(a[p]-a[p+2])*tx)*.345
          gy=gy*.31+((a[p-W]-a[p+W])*(1-ty)+(a[p]-a[p+W*2])*ty)*.345
          const prev=a[p-T]*(1-tx)+a[p-T+1]*tx,next=a[p+2*T]*(1-tx)+a[p+2*T+1]*tx
          gz=gz*.08+((prev-C)*(1-tz)+(A-next)*tz)*.46
        }
        const light=(lx*gx+ly*gy+lz*gz)/Math.sqrt((gx/sx)**2+(gy/sy)**2+(gz/sz)**2+.8)
        const shade=(.49+.51*Math.max(-.46,light))*(1-.42*unit((near-r)/range))
        let alpha=unit((value-threshold)/(ct?62:46))*(fast?.84:ct?.48:.61)
        let red=0,green=0,blue=0
        if(cap&&value>3){
          red=green=blue=ct?field.a[p]*.97+15:value
          alpha=1
        }else if(ct){
          const b=shade*(158+value*.36)
          if(mode===1){
            red=b*1.01;green=b*.88;blue=b*.76
          }else{
            const texture=1+.095*(field.a[p]/255-.36)
            red=b*1.08*texture;green=b*.735*texture;blue=b*.69*texture
          }
        }else {
          const b=shade*(140+value*.51)
          red=b*1.055;green=b*.94;blue=b*.82
        }
        const weight=(1-sum)*alpha
        sum+=weight;rr+=red*weight;gg+=green*weight;bb+=blue*weight
        if(sum>.988)break
      }
      if(mip)rr=gg=bb=ct?Math.max(0,(max-90)*1.52):Math.min(255,max*.009)
      target[j*w+i]=0xff000000|(Math.min(255,bb)<<16)|(Math.min(255,gg)<<8)|Math.min(255,rr)
    }
  }
  return target
}
