// Software path for devices without hardware WebGL. A dedicated worker per
// resolution prevents an in-flight refinement from blocking the next gesture.
import type {Frame,MeshData,Picture} from './sculptGL'
type Surface={mesh:MeshData;palette:Float32Array;fine:boolean}

const grain=new Float32Array(64*64*64)
let seed=191923
for(let i=0;i<grain.length;i++){
  seed=(Math.imul(1664525,seed)+1013904223)>>>0
  grain[i]=(seed>>>24)/255-.5
}
function noise(x:number,y:number,z:number){
  const u=Math.floor(x),v=Math.floor(y),w=Math.floor(z)
  const x0=u&63,y0=(v&63)<<6,z0=(w&63)<<12
  const x1=(u+1)&63,y1=((v+1)&63)<<6,z1=((w+1)&63)<<12
  const a=x-u,b=y-v,c=z-w
  return (1-c)*((1-b)*((1-a)*grain[z0+y0+x0]+a*grain[z0+y0+x1])+b*((1-a)*grain[z0+y1+x0]+a*grain[z0+y1+x1]))
    +c*((1-b)*((1-a)*grain[z1+y0+x0]+a*grain[z1+y0+x1])+b*((1-a)*grain[z1+y1+x0]+a*grain[z1+y1+x1]))
}

function prepare({mesh:{vertices,indices},palette:basePalette,fine}:Surface){
  const count=vertices.length/12,scale=1.6/32767
  const shorts=new Int16Array(vertices.buffer,vertices.byteOffset,count*6)
  const signs=new Int8Array(vertices.buffer,vertices.byteOffset,vertices.length)
  const pos=new Float32Array(count*3),normal=new Float32Array(count*3)
  const x=new Float32Array(count),y=new Float32Array(count),z=new Float32Array(count)
  const ao=new Float32Array(count),tint=new Float32Array(count)
  const type=new Uint16Array(count)
  for(let i=0;i<count;i++){
    for(let j=0;j<3;j++){
      pos[i*3+j]=shorts[i*6+j]*scale
      normal[i*3+j]=signs[i*12+j+6]/127
    }
    ao[i]=Math.sqrt(vertices[i*12+10]/255)
    tint[i]=.845+.31*vertices[i*12+11]/255
    type[i]=4*vertices[i*12+9]
  }
  const distances=new Float32Array(count)
  let depth=new Float32Array(),front=new Int32Array(),weights=new Float32Array()
  return function draw(frame:Frame):Picture{
    const {width:w,height:h,matrix:m,transform:[sx,sy,tx,ty],group,axis,cut}=frame
    const n=w*h,palette=frame.palette??basePalette,dir=frame.direction
    if(depth.length<n){
      depth=new Float32Array(n)
      front=new Int32Array(n)
      weights=new Float32Array(n*2)
    }
    depth.fill(-4,0,n)
    front.fill(-1,0,n)
    const dx=sx*w/2,dy=-sy*h/2,cx=(tx+1)*w/2-.5,cy=(1-ty)*h/2-.5
    for(let i=0;i<count;i++){
      const shift=frame.separation?frame.separation*(palette[type[i]+3]===2?.72:-.28):0
      const a=pos[i*3]+shift,b=pos[i*3+1],c=pos[i*3+2]+shift*.51
      x[i]=(a*m[0]+b*m[3]+c*m[6])*dx+cx
      y[i]=(a*m[1]+b*m[4]+c*m[7])*dy+cy
      z[i]=a*m[2]+b*m[5]+c*m[8]
      if(cut!==null)distances[i]=dir?dir[0]*a+dir[1]*b+dir[2]*c:pos[i*3+axis]
    }
    // Resolve visibility before shading. Store barycentric coordinates only
    // for the closest triangle at each pixel.
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2]
      if(palette[type[a]+3]<0||(group&&palette[type[a]+3]!==group))continue
      const ax=x[a],bx=x[b],cx=x[c],ay=y[a],by=y[b],cy=y[c]
      const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)))
      if(x1<x0)continue
      const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(h-1,Math.floor(Math.max(ay,by,cy)))
      if(y1<y0)continue
      const det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
      if(Math.abs(det)<.00001)continue
      const du=(cy-ay)/det,dv=(ay-by)/det,eu=(ax-cx)/det,ev=(bx-ax)/det
      const az=z[a],bz=z[b]-az,cz=z[c]-az
      const ac=distances[a],bc=distances[b]-ac,cc=distances[c]-ac
      for(let row=y0;row<=y1;row++){
        let u=(x0-ax)*du+(row-ay)*eu,v=(x0-ax)*dv+(row-ay)*ev
        for(let j=row*w+x0,end=row*w+x1;j<=end;j++,u+=du,v+=dv){
          if(u<0||v<0||u+v>1)continue
          const d=az+u*bz+v*cz
          if(d<=depth[j]||(cut!==null&&ac+u*bc+v*cc>cut))continue
          depth[j]=d
          front[j]=i
          weights[2*j]=u
          weights[2*j+1]=v
        }
      }
    }
    const pixels=new Uint8ClampedArray(n*4),ids=new Uint8Array(frame.motion?0:n)
    for(let j=0;j<n;j++){
      const i=front[j]
      if(i<0)continue
      const a=indices[i],b=indices[i+1],c=indices[i+2],mat=type[a]
      if(!frame.motion)ids[j]=palette[mat+3]
      const u=weights[j*2],v=weights[j*2+1],r=1-u-v
      const A=a*3,B=b*3,C=c*3
      const nx=normal[A]*r+normal[B]*u+normal[C]*v
      const ny=normal[A+1]*r+normal[B+1]*u+normal[C+1]*v
      const nz=normal[A+2]*r+normal[B+2]*u+normal[C+2]*v
      let X=nx*m[0]+ny*m[3]+nz*m[6],Y=nx*m[1]+ny*m[4]+nz*m[7],Z=nx*m[2]+ny*m[5]+nz*m[8]
      if(Z<0){X=-X;Y=-Y;Z=-Z}
      let base=tint[a],warm=0
      if(fine&&!frame.motion){
        const px=pos[A]*r+pos[B]*u+pos[C]*v
        const py=pos[A+1]*r+pos[B+1]*u+pos[C+1]*v
        const pz=pos[A+2]*r+pos[B+2]*u+pos[C+2]*v
        const cloud=noise(px*13,py*13,pz*13)
        const tissue=noise(px*50+cloud,py*50+cloud,pz*50+cloud)
        const fleck=.145*noise(px*134,py*134,pz*134)+.089*noise(px*317,py*317,pz*317)
        base*=1+.248*cloud+.19*tissue+fleck
        warm=.41*Math.max(0,Math.min(1,(tissue+.41*cloud+fleck*2.6-.254)*4))
        X+=.156*tissue+fleck
        Y+=.091*cloud-fleck
      }
      const mag=1/Math.sqrt(.0001+X*X+Y*Y+Z*Z)
      X*=mag
      Y*=mag
      Z*=mag
      const wrap=Math.max(0,(-.47*X+.662*Y+.583*Z+.32)/1.32)
      const fill=Math.max(0,.56*X+.07*Y+.7*Z)
      const back=.25*Math.max(0,.51*X+.78*Y-.42*Z)+.067*(1-Z)*(1-Z)
      const h=Math.max(0,-.264*X+.372*Y+.89*Z),h2=h*h,h4=h2*h2,h8=h4*h4,h16=h8*h8
      const spec=.235*h16*h16*h2+.09*h8
      const edge=(1-Z)*(1-Z),scatter=(1-wrap)*(.25+edge)
      const occ=(group?130.05:91.8)+(group?124.95:163.2)*(ao[a]*r+ao[b]*u+ao[c]*v)
      const light=base*occ
      pixels[j*4]=palette[mat]*light*(.31+.72*wrap+.2*fill+.13*scatter+.168*edge)*(1-.68*warm)+(spec+back*.64)*occ
      pixels[j*4+1]=palette[mat+1]*light*(.26+.684*wrap+.23*fill+.048*scatter+.168*edge)*(1-warm)+(spec*.966+back*.87)*occ
      pixels[j*4+2]=palette[mat+2]*light*(.33+.655*wrap+.30*fill+.032*scatter+.168*edge)*(1-.62*warm)+(spec*.936+back)*occ
      pixels[j*4+3]=255
    }
    return {frame,pixels,ids}
  }
}
let renderer:ReturnType<typeof prepare>
self.onmessage=(e:MessageEvent<Surface|Frame>)=>{
  if('mesh' in e.data){renderer=prepare(e.data);return}
  const picture=renderer(e.data)
  self.postMessage(picture,{transfer:[picture.pixels.buffer,picture.ids.buffer]})
}
