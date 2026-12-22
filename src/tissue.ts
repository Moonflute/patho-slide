import { clamp, D, H, random, W, type Specimen } from './anatomy'
import { prepareLayer, type Face } from './slide'
import { surfaceLayer } from './surface'

const scale = 168

// The exposed walls are the same crypts as in the viewer, cut on the four
// boundaries of the block. Warm the section and shade the hollow lumina.
function texture(width:number, height:number, specimen:Specimen, face?:Face) {
  const canvas=document.createElement('canvas')
  const w=canvas.width=Math.round(width*scale), h=canvas.height=Math.round(height*scale)
  const ctx=canvas.getContext('2d')!
  const job=prepareLayer({
    face,w,h,zoom:820/width,specimen,u:0,v:0,focus:0,angle:0,
    position:100,stain:'H&E',
  })
  job.rows(0,h)
  const { data, kinds }=job.layer
  const surface=surfaceLayer(specimen,H)
  const rand=random(652)
  for (let j=0;j<h;j++) {
    for(let i=0;i<w;i++) {
      const k=j*w+i, p=k*4
      const red=data[p], green=data[p+1], blue=data[p+2]
      if (face===undefined) {
        const x=i/scale-W, z=j/scale-D
        const {distance,rim}=surface(x,z)
        const shade=clamp((.032-distance)*6.5)
        const variation=(rand()-.5)*14+rim*20+Math.sin(21*x-12*z)*3
        const light=(.31*red+.38*green+.31*blue)-165
        data[p]=(211+light*.39+variation)*(1-shade*.72)
        data[p+1]=(117+light*.49+variation)*(1-shade*.89)
        data[p+2]=(140+light*.42+variation)*(1-shade*.77)
      } else if (kinds[k]===1) {
        data[p]=137+red*.18
        data[p+1]=50+green*.18
        data[p+2]=79+blue*.18
      } else {
        data[p]=57+red*.75
        data[p+1]=24+green*.76
        data[p+2]=25+blue*.77
      }
      data[p+3]=255
    }
  }
  ctx.putImageData(new ImageData(new Uint8ClampedArray(data),w,h),0,0)
  return canvas
}

export function topTexture(specimen:Specimen) {
  return texture(2*W,2*D,specimen)
}

export function wallTexture(width:number,edge:number,specimen:Specimen) {
  return texture(width,2*H,specimen,edge as Face)
}
