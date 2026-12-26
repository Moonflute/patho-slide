import type {Outline} from '../meshSlice'
import {regions,type Region} from './loops.ts'
import type {registered} from './tomogram'

export type CutStyle={revision:string;colors:string[];original:string[];hidden:number[];choice:number;focus:boolean}
export type SurfacePreview={revision:string;size:number;span:number;rgba:Uint32Array<ArrayBuffer>}

function rgb(hex:string){
  const n=parseInt(hex,16)
  return ((n>>16)|n&0xff00|((n&255)<<16)|0xff000000)>>>0
}

// A shared motion image for the 2D plane and its 3D projection. Use
// pixel-centre scan conversion with even/odd holes, preserving the exact
// mask and windowed CT intensities. A colour key never fills an open arc.
export function raster(paths:Outline[],style:CutStyle,ct?:ReturnType<typeof registered>,edges=true):SurfacePreview{
  const {revision,colors,original,hidden,choice,focus}=style
  const size=ct?.size??576,span=ct?.span??3.4,k=size/span,mid=(size-1)*.5
  const rgba=new Uint32Array(size*size)
  const visible=(id:number)=>!hidden.includes(id)&&(!focus||!choice||id===choice)
  const shapes=regions(paths,visible)
  const rows:number[][]=[]
  function fill(item:Region,color:number){
    let top=size,end=0
    for(const {path:p} of item.arcs){
      for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
        const y0=p[j+1]*k+mid,y1=p[i+1]*k+mid
        const a=Math.max(0,Math.ceil(Math.min(y0,y1))),b=Math.min(size,Math.ceil(Math.max(y0,y1)))
        if(a>=b)continue
        const x0=p[j]*k+mid,dx=(p[i]-p[j])*k/(y1-y0)
        top=Math.min(top,a)
        end=Math.max(end,b)
        for(let y=a;y<b;y++)(rows[y]??=[]).push(x0+dx*(y-y0))
      }
    }
    for(let y=top;y<end;y++){
      const r=rows[y]
      if(!r?.length)continue
      if(r.length>2)r.sort((a,b)=>a-b)
      for(let i=1;i<r.length;i+=2){
        const a=y*size+Math.max(0,Math.ceil(Math.min(r[i-1],r[i])))
        const b=y*size+Math.min(size,Math.ceil(Math.max(r[i-1],r[i])))
        if(a>=b)continue
        if(ct)for(let n=a;n<b;n++)rgba[n]=ct.rgba[n]
        else rgba.fill(color,a,b)
      }
      r.length=0
    }
  }

  function mix(idx:number,color:number,alpha:number){
    if(alpha<=0)return
    const low=rgba[idx]
    if(!(low>>>24)){rgba[idx]=(color&0xffffff)|Math.round(alpha*255)<<24;return}
    const a=Math.round(alpha*256),b=256-a
    const rb=(((color&0xff00ff)*a+(low&0xff00ff)*b)>>>8)&0xff00ff
    const g=(((color&0xff00)*a+(low&0xff00)*b)>>>8)&0xff00
    rgba[idx]=0xff000000|rb|g
  }
  // Split the stroke between neighbouring rows or columns to smooth
  // diagonal borders. The geometry remains separate for exact hit tests.
  function border({arcs}:Region,ink:number,alpha:number,wide:boolean){
    for(const line of arcs){
      const p=line.path
      for(let i=line.closed?0:2,j=line.closed?p.length-2:0;i<p.length;j=i,i+=2){
        let x=p[j]*k+mid,y=p[j+1]*k+mid,u=p[i]*k+mid,v=p[i+1]*k+mid
        const transpose=Math.abs(u-x)<Math.abs(v-y)
        if(transpose){let t=x;x=y;y=t;t=u;u=v;v=t}
        if(x>u){let t=x;x=u;u=t;t=y;y=v;v=t}
        const a=Math.max(0,Math.ceil(x)),b=Math.min(size,Math.ceil(u))
        if(a>=b)continue
        const dy=(v-y)/(u-x),step=transpose?1:size
        for(let c=a;c<b;c++){
          const pos=y+dy*(c-x),d=Math.floor(pos)
          if(d<0||d+1>=size)continue
          const weight=pos-d,index=transpose?c*size+d:d*size+c
          mix(index,ink,wide?1:(1-weight)*alpha)
          mix(index+step,ink,wide?1:weight*alpha)
        }
      }
    }
  }
  if(ct)for(const shape of shapes)if(shape.closed)fill(shape,0)
  for(const item of shapes){
    const {closed,id,shared}=item,hot=!shared&&id===choice
    const color=rgb((shared?original:colors)[id-1])
    if(!ct&&closed)fill(item,color)
    if(edges)border(item,hot?0xff76dbff:ct||!closed?color:0xff212655,ct?.68:closed?.55:1,hot||!closed)
  }
  return {revision,size,span,rgba}
}
