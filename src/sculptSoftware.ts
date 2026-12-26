// Software path for devices without hardware WebGL. A dedicated worker per
// resolution prevents an in-flight refinement from blocking the next gesture.
import type {Frame,MeshData,Picture} from './sculptGL'
import {coefficients} from './materials.ts'
export type Surface={mesh:MeshData;palette:Float32Array;fine:boolean;finishes:Uint8Array;pattern?:Uint8Array}

let grain:Float32Array
function getGrain(){
  if(grain)return grain
  let seed=191923
  grain=new Float32Array(64*64*64)
  for(let i=0;i<grain.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    grain[i]=(seed>>>24)/255-.5
  }
  return grain
}
function noise(x:number,y:number,z:number,field=grain){
  const u=Math.floor(x),v=Math.floor(y),w=Math.floor(z)
  const x0=u&63,y0=(v&63)<<6,z0=(w&63)<<12
  const x1=(u+1)&63,y1=((v+1)&63)<<6,z1=((w+1)&63)<<12
  const a=x-u,b=y-v,c=z-w
  return (1-c)*((1-b)*((1-a)*field[z0+y0+x0]+a*field[z0+y0+x1])+b*((1-a)*field[z0+y1+x0]+a*field[z0+y1+x1]))
    +c*((1-b)*((1-a)*field[z1+y0+x0]+a*field[z1+y0+x1])+b*((1-a)*field[z1+y1+x0]+a*field[z1+y1+x1]))
}

export function prepare({mesh:{vertices,indices},palette:basePalette,fine,finishes,pattern}:Surface){
  getGrain()
  const tissue=pattern?Float32Array.from(pattern,x=>x/255):grain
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
  // During motion evaluate the same key, fill, rim, and broad highlight
  // per vertex and interpolate visible fragments. Keep specular microrelief
  // and fully normalized per-pixel lighting on the settled mesh.
  let lit:Float32Array|undefined
  function movingColors(matrix:number[],palette:Float32Array,single:boolean){
    const rgb=lit??=new Float32Array(count*3)
    for(let i=0,p=0;i<count;i++,p+=3){
      const x=normal[p],y=normal[p+1],z=normal[p+2]
      let X=x*matrix[0]+y*matrix[3]+z*matrix[6]
      let Y=x*matrix[1]+y*matrix[4]+z*matrix[7]
      let Z=x*matrix[2]+y*matrix[5]+z*matrix[8]
      if(Z<0){X=-X;Y=-Y;Z=-Z}
      const mat=type[i],k=finishes[mat>>2]*8
      const occ=coefficients[k+4]===5?.88+.12*ao[i]:single?.73+.27*ao[i]:.31+.69*ao[i]
      const wrap=Math.max(0,(-.476*X+.66*Y+.581*Z+.31)/1.31)
      const fill=Math.max(0,.749*X+.132*Y+.649*Z)
      const edge=(1-Z)*(1-Z)
      const rim=Math.max(0,.664*X+.577*Y-.476*Z)
      const h=Math.max(0,-.268*X+.372*Y+.889*Z),h2=h*h,h4=h2*h2,h8=h4*h4,h16=h8*h8,h32=h16*h16
      const side=Math.max(0,.635*X+.49*Y+.597*Z),s2=side*side,s4=s2*s2,s8=s4*s4
      const spec=coefficients[k]*(.55*h16+.48*h32+.33*s8)+coefficients[k+1]*(.74*h32*h32+.43*s8*s8*s8)
      const bounce=coefficients[k+7]*(rim*1.23+.47*edge)*occ
      const blood=coefficients[k+2]*(1-wrap)*(.39+edge*.39)
      const light=tint[i]*occ,gloss=spec*occ*occ
      rgb[p]=255*(palette[mat]*light*(.296+.753*wrap+.194*fill+.31*blood+.076*edge)+gloss+bounce*.68)
      rgb[p+1]=255*(palette[mat+1]*light*(.271+.729*wrap+.224*fill+.096*blood+.12*edge)+gloss*.963+bounce*.88)
      rgb[p+2]=255*(palette[mat+2]*light*(.31+.708*wrap+.262*fill+.066*blood+.17*edge)+gloss*.908+bounce)
    }
    return rgb
  }
  const distances=new Float32Array(count)
  let depth=new Float32Array(),front=new Int32Array(),weights=new Float32Array()
  // Rasterize with absolute row coordinates to keep every sample, including
  // samples along a worker boundary, identical to a single full-frame pass.
  return function draw(frame:Frame,storage?:ArrayBuffer,first=0,last=frame.height):Picture{
    const {width:w,height:h,matrix:m,transform:[sx,sy,tx,ty],group,axis,cut}=frame
    const n=w*(last-first),palette=frame.palette??basePalette,dir=frame.direction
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
      if(cut!==null&&distances[a]>cut&&distances[b]>cut&&distances[c]>cut)continue
      const ax=x[a],bx=x[b],cx=x[c],ay=y[a],by=y[b],cy=y[c]
      const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),x1=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)))
      if(x1<x0)continue
      const y0=Math.max(first,Math.ceil(Math.min(ay,by,cy))),y1=Math.min(last-1,Math.floor(Math.max(ay,by,cy)))
      if(y1<y0)continue
      const det=(bx-ax)*(cy-ay)-(cx-ax)*(by-ay)
      if(Math.abs(det)<.00001)continue
      const du=(cy-ay)/det,dv=(ay-by)/det,eu=(ax-cx)/det,ev=(bx-ax)/det
      const az=z[a],bz=z[b]-az,cz=z[c]-az
      const ac=distances[a],bc=distances[b]-ac,cc=distances[c]-ac
      // Clip long rows to their two crossing edges. Superimposed layers
      // (brain and eye) otherwise visit millions of empty bounding-box
      // pixels on each frame. Retain the exact barycentric test at the ends.
      const wide=x1-x0>=6
      let xMin=ax,xMid=bx,xMax=cx,yMin=ay,yMid=by,yMax=cy
      let top=0,bottom=0,full=0
      if(wide){
        if(yMin>yMid){xMin=bx;xMid=ax;yMin=by;yMid=ay}
        if(yMid>yMax){xMax=xMid;yMax=yMid;xMid=cx;yMid=cy}
        if(yMin>yMid){xMid=xMin;yMid=yMin;xMin=cx;yMin=cy}
        top=yMid===yMin?0:(xMid-xMin)/(yMid-yMin)
        bottom=yMax===yMid?0:(xMax-xMid)/(yMax-yMid)
        full=(xMax-xMin)/(yMax-yMin)
      }
      for(let row=y0;row<=y1;row++){
        let left=x0,right=x1
        if(wide){
          const l=xMin+(row-yMin)*full,r=xMid+(row-yMid)*(row<yMid?top:bottom)
          left=Math.max(left,Math.ceil(Math.min(l,r)-.0001))
          right=Math.min(right,Math.floor(Math.max(l,r)+.0001))
        }
        let u=(left-ax)*du+(row-ay)*eu,v=(left-ax)*dv+(row-ay)*ev
        for(let j=(row-first)*w+left,end=(row-first)*w+right;j<=end;j++,u+=du,v+=dv){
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
    const pixels=storage&&storage.byteLength>=n*4?new Uint8ClampedArray(storage,0,n*4):new Uint8ClampedArray(n*4)
    const ids=new Uint8Array(frame.motion?0:n)
    if(frame.motion){
      const rgb=movingColors(m,palette,!!group)
      const packed=new Uint32Array(pixels.buffer,0,n)
      for(let j=0;j<n;j++){
        const i=front[j]
        if(i<0){packed[j]=0;continue}
        const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3
        const u=weights[j*2],v=weights[j*2+1],r=1-u-v
        pixels[j*4]=rgb[a]*r+rgb[b]*u+rgb[c]*v
        pixels[j*4+1]=rgb[a+1]*r+rgb[b+1]*u+rgb[c+1]*v
        pixels[j*4+2]=rgb[a+2]*r+rgb[b+2]*u+rgb[c+2]*v
        pixels[j*4+3]=255
      }
      return {pixels,ids}
    }
    if(storage===pixels.buffer)new Uint32Array(storage,0,n).fill(0)
    for(let j=0;j<n;j++){
      const i=front[j]
      if(i<0)continue
      const a=indices[i],b=indices[i+1],c=indices[i+2],mat=type[a]
      ids[j]=palette[mat+3]
      const u=weights[j*2],v=weights[j*2+1],r=1-u-v
      const A=a*3,B=b*3,C=c*3
      const nx=normal[A]*r+normal[B]*u+normal[C]*v
      const ny=normal[A+1]*r+normal[B+1]*u+normal[C+1]*v
      const nz=normal[A+2]*r+normal[B+2]*u+normal[C+2]*v
      let X=nx*m[0]+ny*m[3]+nz*m[6],Y=nx*m[1]+ny*m[4]+nz*m[7],Z=nx*m[2]+ny*m[5]+nz*m[8]
      if(Z<0){X=-X;Y=-Y;Z=-Z}
      const material=finishes[mat>>2]*8
      const specular=coefficients[material],coat=coefficients[material+1]
      const scatter=coefficients[material+2],profile=coefficients[material+4]
      const edgeLight=coefficients[material+7]
      let base=tint[a]*r+tint[b]*u+tint[c]*v
      let warm=0,reflect=1
      if(fine&&coefficients[material+6]>0){
        const px=pos[A]*r+pos[B]*u+pos[C]*v
        const py=pos[A+1]*r+pos[B+1]*u+pos[C+1]*v
        const pz=pos[A+2]*r+pos[B+2]*u+pos[C+2]*v
        const cloud=noise(px*4.7,py*4.7,pz*4.7)
        const field=noise(px*18+cloud,py*18,pz*18)
        const detail=noise(px*84,py*84,pz*84)
        const fineGrain=noise(px*278,py*278,pz*278)
        const contrast=coefficients[material+6],relief=coefficients[material+3]
        let a=.112*field+.086*detail+.103*fineGrain
        let b=.127*cloud-.062*detail+.063*fineGrain
        const tone=cloud*.19+field*.19+detail*.135+fineGrain*.084
        base*=1+contrast*tone
        warm=contrast*(field*.13+cloud*.24+detail*.052)
        reflect=1+contrast*(cloud*.48+detail*.41+fineGrain*.56)
        if(profile===2||profile===3){
          const q=64*coefficients[material+5]
          const x=px*q+field*1.16+cloud*3.2,y=py*q+detail*.65+field,z=pz*q+cloud*2.64+field*.65
          const lobe=noise(x,y,z,tissue)
          const gutter=Math.max(0,1-4*lobe)
          const power=profile===2?.16:.083
          a+=(lobe-noise(x+.95,y,z+.32,tissue))*power
          b+=(lobe-noise(x,y+.95,z-.23,tissue))*power
          base*=1+power*(.64*lobe-.165-.18*gutter)
          warm+=power*(.22*gutter-.15*lobe)
          reflect*=.74+.78*lobe
        }else if(profile===1){
          const q=coefficients[material+5]
          const streak=noise(px*24*q+cloud,(py+.37*px+.18*pz+px*py*.17)*118*q-field*1.58,pz*38*q+field)
          base*=1+.083*streak
          b+=streak*.116
        }else if(profile===4){
          const x=px-.039,y=py-.006,d=Math.sqrt(x*x+y*y),t=Math.atan2(y,x)
          const rays=noise(t*55,3,d*8)+.46*noise(t*134,4,d*29)
          const margin=Math.min(1,Math.max(0,(d-.32)/.075))
          base*=(1.08+.92*rays)*(1-.58*margin)
          warm+=.49*rays+.33-.91*d
        }
        X+=relief*(a*m[0]+b*m[3]+detail*.055*m[6])
        Y+=relief*(a*m[1]+b*m[4]+detail*.055*m[7])
        Z+=relief*(a*m[2]+b*m[5]+detail*.055*m[8])
      }
      const mag=1/Math.sqrt(.0001+X*X+Y*Y+Z*Z)
      X*=mag
      Y*=mag
      Z=Math.abs(Z*mag)
      const incidence=-.476*X+.66*Y+.581*Z
      const wrap=Math.max(0,(incidence+.31)/1.31)
      const fill=Math.max(0,.749*X+.132*Y+.649*Z)
      const edge=(1-Z)*(1-Z)
      const rim=Math.max(0,.664*X+.577*Y-.476*Z)
      const h=Math.max(0,-.268*X+.372*Y+.889*Z),h2=h*h,h4=h2*h2,h8=h4*h4,h16=h8*h8,h32=h16*h16
      const side=Math.max(0,.635*X+.49*Y+.597*Z),s2=side*side,s4=s2*s2,s8=s4*s4
      const mask=Math.max(.24,Math.min(1.55,reflect))
      const broad=specular*(.55*h16+.48*h32+.33*s8)
      const sharp=coat*(h32*h32*h32*h32+(.51*s8*s8*s8*s8))
      const spec=(broad+sharp)*mask
      const bounce=edgeLight*(rim*1.23+.47*edge)
      const blood=scatter*(1-wrap)*(.39+edge*.39)
      const visibility=ao[a]*r+ao[b]*u+ao[c]*v
      const occ=profile===5?.88+.12*visibility:group?.73+.27*visibility:.31+.69*visibility
      const light=base*occ
      const sideLight=bounce*occ,reflected=spec*occ*occ
      pixels[j*4]=255*(palette[mat]*light*(.296+.753*wrap+.194*fill+.31*blood+.076*edge)*(1+.16*warm)+reflected+sideLight*.68)
      pixels[j*4+1]=255*(palette[mat+1]*light*(.271+.729*wrap+.224*fill+.096*blood+.12*edge)*(1-.78*warm)+reflected*.963+sideLight*.88)
      pixels[j*4+2]=255*(palette[mat+2]*light*(.31+.708*wrap+.262*fill+.066*blood+.17*edge)*(1-.61*warm)+reflected*.908+sideLight)
      pixels[j*4+3]=255
    }
    return {pixels,ids}
  }
}
