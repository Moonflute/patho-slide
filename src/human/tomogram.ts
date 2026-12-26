import {grids,type Grid,type Study,type Vec} from './grid.ts'

export type Data={study:Study;grid:Grid;pixels:Uint8Array|Int16Array;labels?:Uint16Array}
export type Windowing={level:number;width:number}
export type Surface={yaw:number;pitch:number;zoom:number;cut:number;at:number;mode:number;reverse:boolean;enabled:number;win?:Windowing;palette?:number[]}
export type RenderRequest=Surface&{w:number;h:number;fast:boolean;seq:number}
export const missing=-32768
export const chestWindows=[['폐',-550,1500],['종격동',45,370],['광범위',-240,2100]] as const
export const brainWindows=[['전체',128,256],['피질',159,146],['백질',218,76]] as const
export const windowAt=(study:Study,k:number)=>{
  const [,level,width]=(study==='chest'?chestWindows:brainWindows)[k]
  return {level,width}
}
export const limit=(x:number,n:number)=>Math.min(n-1,Math.max(0,Math.round(x)))
export const axes=(n:number)=>[0,1,2].filter(i=>i!==n)
export const gridSize=(g:Grid)=>g.dims[0]*g.dims[1]*g.dims[2]
export function reading(study:Study,buffer:ArrayBuffer):Data{
  const grid=grids[study]
  const size=gridSize(grid)
  const ct=study==='chest'
  if(buffer.byteLength!==size*(ct?4:1))throw Error('Invalid image grid')
  return {study,grid,pixels:ct?new Int16Array(buffer,0,size):new Uint8Array(buffer),labels:ct?new Uint16Array(buffer,size*2,size):undefined}
}
export function physical(g:Grid,p:Vec):Vec{
  return p.map((x,k)=>g.origin[k]+x*g.step[k]) as Vec
}
export function indices(g:Grid,coord:Vec):Vec{
  return coord.map((x,k)=>limit((x-g.origin[k])/g.step[k],g.dims[k])) as Vec
}
export const offset=([w,h]:Vec,[x,y,z]:Vec)=>x+w*(y+h*z)
export const gray=(v:number,{level,width}:Windowing)=>v===missing?0:Math.max(0,Math.min(255,(v-level)*(255/width)+128|0))

// The two IDC segmentations overlap. Only rendering chooses a top colour.
// All thirteen independent masks remain available under the crosshair.
export const bronchialTree=(1<<12)|(1<<5)|(1<<6)|(1<<7)
export const allSegments=(1<<13)-1
export const priority=new Uint8Array(allSegments+1)
for(let bits=1;bits<=allSegments;bits++){
  for(const id of [13,6,7,8,11,10,12,9,5,4,3,2,1])if(bits&(1<<(id-1))){priority[bits]=id;break}
}

// Pixel centres are given in left, posterior, superior coordinates. Axial
// views have anterior at top. Coronal and sagittal views have superior at top.
export function section(data:Data,axis:number,at:number,win:Windowing,tint?:number[],enabled=allSegments){
  const {grid:{dims},pixels,labels}=data
  const [u,v]=axes(axis)
  const w=dims[u],h=dims[v],pitches=[1,dims[0],dims[0]*dims[1]]
  const dx=pitches[u],dy=axis===2?pitches[v]:-pitches[v]
  let row=at*pitches[axis]+(dy<0?(1-h)*dy:0)
  const rgba=new Uint32Array(w*h)
  let pos=0
  const scale=255/win.width
  for(let y=0;y<h;y++,row+=dy){
    for(let x=0,i=row;x<w;x++,i+=dx){
      const val=pixels[i]
      const intensity=val===missing?0:Math.max(0,Math.min(255,((val-win.level)*scale+128)|0))
      const id=tint&&labels?priority[labels[i]&enabled]:0
      if(!id)rgba[pos++]=0xff000000+intensity*65793
      else {
        const bit=1<<(id-1)
        const edge=!x||x===w-1||!y||y===h-1||!(bit&labels![i-dx]&labels![i+dx]&labels![i-dy]&labels![i+dy])
        const c=tint![id-1]
        const a=edge?.89:.21
        const b=intensity*(1-a)
        rgba[pos++]=0xff000000|(((c&255)*a+b)<<16)|((((c>>8)&255)*a+b)<<8)|((c>>16)*a+b)
      }
    }
  }
  return {w,h,rgba}
}

// The mesh uses (L,S,-P). The oblique cutting frame is (u,v,n) relative
// to the same model centre used by regional.py.
export function basis(axis:number,degrees:number){
  const r=degrees*Math.PI/180,c=Math.cos(r),s=Math.sin(r)
  const n:Vec=axis===0?[c,0,s]:axis===1?[0,c,s]:[s,0,c]
  const u:Vec=axis===0?[-s,0,c]:axis===1?[1,0,0]:[c,0,-s]
  const v:Vec=axis===1?[0,s,-c]:[0,-1,0]
  return {n,u,v}
}
export function registered(data:Data,axis:number,angle:number,cut:number,mm:number,win:Windowing){
  const {pixels,grid:{origin,step,mesh,dims}}=data
  if(!mesh||data.study!=='chest')throw Error('Image and mesh must share an acquisition')
  const {u,v,n}=basis(axis,angle)
  const span=3.1,size=Math.ceil(span*mm/Math.min(...step))
  const voxel=([x,y,z]:Vec)=>[x,-z,y].map((a,i)=>a*mm/step[i])
  const a=voxel(u),b=voxel(v),delta=span/size
  const base=voxel(n).map((e,i)=>(mesh[i]-origin[i])/step[i]+e*cut+(delta-span)*.5*(a[i]+b[i]))
  const dx=a.map(x=>x*delta),dy=b.map(y=>y*delta)
  const rgba=new Uint32Array(size*size)
  const [w,h,d]=dims,stride=w*h
  const [du,dv,dw]=dx
  for(let row=0;row<size;row++){
    let x=base[0]+dy[0]*row,y=base[1]+dy[1]*row,z=base[2]+dy[2]*row
    if((du===0&&(x<0||x>=w-1))||(dv===0&&(y<0||y>=h-1))||(dw===0&&(z<0||z>=d-1)))continue
    for(let col=0;col<size;col++,x+=du,y+=dv,z+=dw){
      if(x<0||y<0||z<0||x>=w-1||y>=h-1||z>=d-1)continue
      const i=(x|0)+w*((y|0)+h*(z|0)),j=i+stride
      const a=pixels[i],b=pixels[i+1],c=pixels[i+w],d1=pixels[i+w+1]
      const e=pixels[j],f=pixels[j+1],g=pixels[j+w],h1=pixels[j+w+1]
      if(a===missing&&b===missing&&c===missing&&d1===missing&&e===missing&&f===missing&&g===missing&&h1===missing)continue
      const fx=x-(x|0),fy=y-(y|0),fz=z-(z|0)
      // Renormalise finite neighbours at the outside mask. Never mix
      // a missing sample into a real CT intensity. The two z planes have
      // identical xy weights. Preserve sample order at window thresholds.
      const tl=(1-fx)*(1-fy),tr=fx*(1-fy),bl=(1-fx)*fy,br=fx*fy
      let sum=0,weight=0,k
      if(a!==missing){k=tl*(1-fz);sum+=a*k;weight+=k}
      if(b!==missing){k=tr*(1-fz);sum+=b*k;weight+=k}
      if(c!==missing){k=bl*(1-fz);sum+=c*k;weight+=k}
      if(d1!==missing){k=br*(1-fz);sum+=d1*k;weight+=k}
      if(e!==missing){k=tl*fz;sum+=e*k;weight+=k}
      if(f!==missing){k=tr*fz;sum+=f*k;weight+=k}
      if(g!==missing){k=bl*fz;sum+=g*k;weight+=k}
      if(h1!==missing){k=br*fz;sum+=h1*k;weight+=k}
      if(weight>.05)rgba[row*size+col]=0xff000000+gray(sum/weight,win)*65793
    }
  }
  return {size,span,rgba}
}
