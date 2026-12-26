import {details} from './details.ts'
import {color,dims,isMono,lut,type Display} from './grid.ts'
import type {Specimen} from './directory.ts'

export function available(id:Specimen,z:number){
  const key=id+'-'+z
  return Object.hasOwn(details,key)?key as keyof typeof details:undefined
}

// Restore all four measured values from three differences and the two
// rounding bits of each block sum. The last sample is recovered exactly.
export function restoreFocus(data:Uint8Array,id:Specimen,z:number,patch:Uint8Array){
  const [w,h,d]=dims(id),n=w*h
  if(data.length!==n*d*3||patch.length!==n*9+n*3/4||!available(id,z))throw Error('Unexpected focal plane')
  const raw=new Uint8Array(n*12)
  for(let c=0;c<3;c++){
    const source=n*(c*d+z),target=4*c*n,r=3*c*n
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=y*w+x,j=target+4*y*w+2*x,mean=data[source+i]
      const a=(patch[r+i]+mean)&255,b=(patch[r+n+i]+mean)&255,t=(patch[r+2*n+i]+mean)&255
      const k=c*n+i,rem=patch[9*n+(k>>2)]>>((k&3)*2)&3
      const last=mean*4-2+rem-a-b-t
      if(last<0||last>255)throw Error('Bad source residual')
      raw[j]=a;raw[j+1]=b;raw[j+w*2]=t;raw[j+w*2+1]=last
    }
  }
  return raw
}

export function detailedSection(id:Specimen,raw:Uint8Array,d:Display){
  const w=dims(id)[0]*2,h=dims(id)[1]*2,n=w*h
  const table=lut(id,d),image=new Uint32Array(n),mono=isMono(d)
  for(let y=0;y<h;y++){
    const before=y?-w:0,after=y<h-1?w:0
    for(let x=0;x<w;x++){
      const i=y*w+x,l=x?-1:0,r=x<w-1?1:0
      let rgb=0
      for(let c=0;c<3;c++){
        const j=c*n+i
        let s=raw[j]
        if(d.smooth){
          const u=j+before,v=j+after
          s=Math.floor((4*(raw[j+l]+4*s+raw[j+r])+raw[u+l]+4*raw[u]+raw[u+r]+raw[v+l]+4*raw[v]+raw[v+r]+18)/36)
        }
        rgb|=table[256*c+s]<<(8*c)
      }
      image[i]=color(rgb&255,(rgb>>8)&255,rgb>>16,mono)
    }
  }
  return {w,h,image}
}
