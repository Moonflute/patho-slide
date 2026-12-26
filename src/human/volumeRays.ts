import type {Data,RenderRequest} from './tomogram.ts'
import {allSegments,bronchialTree,gray,missing,priority} from './tomogram.ts'
import {rayCamera,rayGrid,type Projection} from './rayCamera.ts'
import type {Vec} from './grid.ts'

type Samples=Uint8Array|Int16Array
type Region={values:Samples;skip:Uint8Array}
type Field=Projection&{a:Samples;mask?:Uint16Array;selection?:Region&{bits:number};raw?:Region}
const unit=(x:number)=>Math.max(0,Math.min(1,x))

// Smooth only the 3D occupancy of a chosen segmentation. Physical samples,
// MPR labels and MIP values stay independent. Boundaries do not wrap into
// the opposite side of a row, slice or volume.
function soften(labels:Uint16Array,bits:number,dims:Vec){
  const [w,h,d]=dims,t=w*h
  const a=new Uint8Array(labels.length),b=new Uint8Array(labels.length)
  let x0=w,y0=h,z0=d,x1=-1,y1=-1,z1=-1
  for(let z=0,j=0;z<d;z++)for(let y=0;y<h;y++){
    let lo=w,hi=-1
    for(let x=0;x<w;x++,j++){
      if(!(labels[j]&bits))continue
      a[j]=255;hi=x
      if(lo===w)lo=x
    }
    if(hi>=0){
      x0=Math.min(x0,lo);x1=Math.max(x1,hi)
      y0=Math.min(y0,y);y1=Math.max(y1,y)
      z0=Math.min(z0,z);z1=Math.max(z1,z)
    }
  }
  // 1 4 6 4 1 along X/Y, 1 4 1 across the more widely spaced slices.
  x0=Math.max(2,x0-2);x1=Math.min(x1+2,w-3)
  y0=Math.max(2,y0-2);y1=Math.min(y1+2,h-3)
  for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++){
    const base=t*z+w*y
    for(let p=base+x0,end=base+x1;p<=end;p++){
      b[p]=(a[p-2]+a[p+2]+4*(a[p-1]+a[p+1])+6*a[p]+8)>>4
    }
  }
  for(let z=z0;z<=z1;z++)for(let y=y0;y<=y1;y++){
    const base=t*z+w*y
    for(let p=base+x0,end=base+x1;p<=end;p++){
      a[p]=(b[p-2*w]+b[p+2*w]+4*(b[p-w]+b[p+w])+6*b[p]+8)>>4
    }
  }
  for(let z=Math.max(0,z0-1);z<=Math.min(d-1,z1+1);z++)for(let y=y0;y<=y1;y++){
    const base=t*z+w*y,prev=z?t:0,next=z+1<d?t:0
    for(let p=base+x0,end=base+x1;p<=end;p++){
      b[p]=Math.round((a[p-prev]+a[p]*4+a[p+next])/6)
    }
  }
  return b
}

// Conservative Chebyshev distance to occupied 8³ blocks. This is a lower
// bound in voxels to the next possible sample, with one voxel of padding
// for interpolation. It lets rays traverse empty air in a single step.
function skipMap(a:Samples,[w,h,d]:Vec,empty:number){
  const X=(w+7)>>3,Y=(h+7)>>3,Z=(d+7)>>3
  const q=new Int32Array(X*Y*Z),distance=new Uint8Array(q.length).fill(255)
  let end=0
  for(let z=0,j=0;z<d;z++)for(let y=0;y<h;y++,j+=w){
    const row=X*((y>>3)+Y*(z>>3))
    for(let x=0;x<w;x+=8){
      const i=row+(x>>3)
      if(distance[i]===0)continue
      for(let k=j+x,stop=j+Math.min(x+8,w);k<stop;k++){
        if(a[k]===empty)continue
        q[end++]=i;distance[i]=0;break
      }
    }
  }
  for(let head=0;head<end;head++){
    const i=q[head],x=i%X,y=Math.floor(i/X)%Y,z=Math.floor(i/(X*Y))
    for(let k=Math.max(0,z-1);k<=z+1&&k<Z;k++)for(let v=Math.max(0,y-1);v<=y+1&&v<Y;v++){
      const row=X*(v+Y*k)
      for(let u=Math.max(0,x-1);u<=x+1&&u<X;u++){
        const p=row+u
        if(distance[p]!==255)continue
        q[end++]=p;distance[p]=distance[i]+1
      }
    }
  }
  for(let j=0;j<distance.length;j++)distance[j]=Math.min(255,Math.max(0,8*distance[j]-9))
  return distance
}

// Acquire just the raw data here so the worker can return MPR samples
// immediately. The active ray field is prepared lazily and replaced in place.
export function prepare({grid,pixels,labels,study}:Data):Field{
  const g=rayGrid(grid,study)
  if(g.delta===1)return {...g,a:pixels.slice(),mask:labels?.slice()}
  const [w,h,d]=g.dims,W=grid.dims[0],t=W*grid.dims[1]
  const a=new Uint8Array(w*h*d)
  let i=0
  for(let z=0;z<d;z++)for(let y=0;y<h;y++){
    for(let x=0,j=2*(z*t+y*W);x<w;x++,j+=2){
      a[i++]=(pixels[j]+pixels[j+1]+pixels[j+W]+pixels[j+W+1]+
        pixels[j+t]+pixels[j+t+1]+pixels[j+t+W]+pixels[j+t+W+1]+4)>>3
    }
  }
  return {...g,a}
}
const emptyMap=new Uint8Array()
function region(field:Field,enabled:number):Region{
  if(!field.mask)return field.raw??={values:field.a,skip:skipMap(field.a,field.dims,field.mask?missing:0)}
  if(field.selection?.bits!==enabled){
    const values=soften(field.mask,enabled,field.dims)
    field.selection={bits:enabled,values,skip:skipMap(values,field.dims,0)}
  }
  return field.selection
}

// Orthographic front-to-back projection in mm. A settled view can keep one
// source index per pixel for crossing from 3D into the three MPR planes.
// Zero means background or no unique position (cumulative projection).
export function cast(field:Field,req:RenderRequest,target=new Uint32Array(req.w*req.h),first=0,last=req.h,hits?:Uint32Array){
  const {cut,at,mode,reverse,w,h,fast,palette,win}=req
  const {mask,dims,step,lo}=field
  const [W,H]=dims,T=W*H,ct=!!mask,mip=mode===2
  const enabled=mode===1?bronchialTree:req.enabled||allSegments
  const {values:a,skip}=mip?{values:field.a,skip:emptyMap}:region(field,enabled)
  const {right,down,eye,size,range,pitchMM,origin}=rayCamera(field,req)
  const start=[0,0,0],end=[...size]
  if(cut>=0){
    const x=Math.max(0,Math.min(size[cut],at-lo[cut]))
    if(reverse)start[cut]=x
    else end[cut]=x
  }
  const row=down.map(x=>x*pitchMM),col=right.map(x=>x*pitchMM)
  const dir=eye.map(x=>1/(Math.abs(x)<1e-8?1e-8:x))
  const stride=fast?2.52:.71,ds=stride*Math.min(...step)
  const [dx,dy,dz]=eye.map((x,k)=>x*ds/step[k])
  const light=eye.map((x,i)=>.74*x-.4*right[i]-.52*down[i])
  const [lx,ly,lz]=light.map((x,i)=>x/step[i])
  const [sx,sy,sz]=step
  const u=-eye[0]/sx,v=-eye[1]/sy,q=-eye[2]/sz
  const ixStep=Math.sign(u),iyStep=Math.sign(v),izStep=Math.sign(q)
  const txStep=1/Math.abs(u),tyStep=1/Math.abs(v),tzStep=1/Math.abs(q)
  const window=win??{level:50,width:900}
  const P=[0,0,0],X=(W+7)>>3,Y=(H+7)>>3
  const threshold=ct?(enabled&~bronchialTree)===0?55:107:mode===1?193:82
  for(let j=first;j<last;j++){
    for(let k=0;k<3;k++)P[k]=origin[k]+j*row[k]
    for(let i=0;i<w;i++,P[0]+=col[0],P[1]+=col[1],P[2]+=col[2]){
      const out=j*w+i
      let near=1e10,far=-1e10
      for(let k=0;k<3;k++){
        const l=(start[k]-P[k])*dir[k],r=(end[k]-P[k])*dir[k]
        near=Math.min(near,Math.max(l,r))
        far=Math.max(far,Math.min(l,r))
      }
      if(hits)hits[out]=0
      if(far>=near){target[out]=0xff000000;continue}
      let x=(P[0]+near*eye[0])/sx,y=(P[1]+near*eye[1])/sy,z=(P[2]+near*eye[2])/sz
      let sum=0,max=ct?missing:0,rr=0,gg=0,bb=0,hit=0,best=0
      if(mip){
        if(fast){
          // No coordinate is reported for the moving, decimated preview.
          for(let r=near;r>far;r-=ds,x-=dx,y-=dy,z-=dz){
            const value=a[(x+.5|0)+W*(y+.5|0)+T*(z+.5|0)]
            if(ct){if(value>max)max=value}else max+=value*ds
          }
        }else{
          // Walk successive voxel faces along the physical ray. A fixed
          // sampling interval can miss a short crossing at an oblique angle.
          let ix=x+.5|0,iy=y+.5|0,iz=z+.5|0
          let tx=ixStep?(ix+.5*ixStep-x)/u:Infinity
          let ty=iyStep?(iy+.5*iyStep-y)/v:Infinity
          let tz=izStep?(iz+.5*izStep-z)/q:Infinity
          let id=ix+iy*W+iz*T
          const distance=near-far,right=iyStep*W,above=izStep*T
          let t=0
          if(ct){
            // Common case: an oblique ray crosses one face at a time.
            // Coincident faces step together, with no zero-length sample.
            while(t<distance){
              const value=a[id]
              if(value>max&&tx>t+1e-9&&ty>t+1e-9&&tz>t+1e-9&&distance>t+1e-9){max=value;hit=id+1}
              if(tx<ty&&tx<tz){t=tx;tx+=txStep;id+=ixStep}
              else if(ty<tz&&ty<tx){t=ty;ty+=tyStep;id+=right}
              else if(tz<tx&&tz<ty){t=tz;tz+=tzStep;id+=above}
              else{
                t=Math.min(tx,ty,tz)
                if(tx===t){tx+=txStep;id+=ixStep}
                if(ty===t){ty+=tyStep;id+=right}
                if(tz===t){tz+=tzStep;id+=above}
              }
            }
          }else{
            while(t<distance){
              const end=Math.min(tx,ty,tz,distance)
              max+=a[id]*(end-t)
              if(tx<=end){tx+=txStep;id+=ixStep}
              if(ty<=end){ty+=tyStep;id+=right}
              if(tz<=end){tz+=tzStep;id+=above}
              t=end
            }
          }
        }
        const tone=ct?gray(max,window):Math.min(255,max*.009)|0
        target[out]=0xff000000+65793*tone
        if(hits)hits[out]=hit
        continue
      }
      for(let r=near;r>far;r-=ds,x-=dx,y-=dy,z-=dz){
        const ix=x|0,iy=y|0,iz=z|0
        const p=ix+iy*W+iz*T
        const jump=skip[(ix>>3)+X*((iy>>3)+Y*(iz>>3))]
        if(jump){
          const n=Math.floor(jump/stride)
          x-=dx*n;y-=dy*n;z-=dz*n;r-=ds*n
          continue
        }
        if(!ix||!iy||!iz||ix>=W-1||iy>=H-1||iz>=dims[2]-1)continue
        if(a[p]===0&&a[p+T]===0&&a[p+1]===0&&a[p+W]===0&&a[p+T+W]===0&&
          a[p+T+1]===0&&a[p+W+1]===0&&a[p+W+1+T]===0)continue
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
        if(alpha<=0&&!cap)continue
        const px=tx>=.5?1:0,py=ty>=.5?W:0,pz=tz>=.5?T:0
        let sample=p+px+py+pz
        if(mask&&!(mask[sample]&enabled)){
          for(let k=0;k<8;k++){
            const q=p+(k&1)+(k&2?W:0)+(k&4?T:0)
            if(mask[q]&enabled){sample=q;break}
          }
        }
        let red=0,green=0,blue=0
        if(cap&&value>3){
          red=green=blue=win?gray(field.a[sample],win):value
          alpha=1
        }else if(mask){
          const code=priority[mask[sample]&enabled]
          const pigment=palette?.[code-1]??(mode===1?0xd5b598:0xbc7471)
          const texture=field.a[sample]===missing?1:1+.067*unit((field.a[sample]+960)/1180)
          const b=shade*(.9+value*.0021)*texture
          const f=Math.max(0,light),f2=f*f,f4=f2*f2,f8=f4*f4
          const gloss=22*f8+21*f8*f8
          red=b*(pigment>>16)+gloss
          green=b*((pigment>>8)&255)+gloss
          blue=b*(pigment&255)+gloss
        }else {
          const b=shade*(140+value*.51)
          red=b*1.055;green=b*.94;blue=b*.82
        }
        const weight=(1-sum)*alpha
        if(weight>best&&(!mask||(mask[sample]&enabled))){
          hit=sample+1;best=weight
        }
        sum+=weight;rr+=red*weight;gg+=green*weight;bb+=blue*weight
        if(sum>.988)break
      }
      target[out]=0xff000000|(Math.min(255,bb)<<16)|(Math.min(255,gg)<<8)|Math.min(255,rr)
      if(hits)hits[out]=hit
    }
  }
  return target
}
