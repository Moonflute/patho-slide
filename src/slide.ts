import {specialStain} from './stainLab.ts'
import { cellID, cellsPerUnit, sectorCount, cryptAxis, type Axis, goblet, nuclearLevel, profile, lumenRadius, trait, type Specimen, clamp, D, glands, H, random, section, W, type Cut, type Stain, type View } from './anatomy.ts'

import type { TopicCode } from './atlasCatalog.ts'
export type OrganView = { topic:TopicCode; altered:boolean; mask:number; disease?:number }
export type Drawing = Cut & View & Partial<OrganView> & { wide?:boolean; face?: Face; specimen?: Specimen; w: number; h: number; stain: Stain; focus: number }
export const fieldWidth = (zoom: number) => 820 / zoom

// Value noise in specimen coordinates keeps fine detail fixed when panning or zooming.
const rand = random(471)
const table = Float32Array.from({ length: 65536 }, rand)
const seed = (i: number) => table[i & 65535]
export function noise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y)
  const a = x - i, b = y - j, k = i + j * 257
  return ((1 - a) * seed(k) + a * seed(k + 1)) * (1 - b)
    + ((1 - a) * seed(k + 257) + a * seed(k + 258)) * b - .5
}


// Keep the unblurred section separate from the optical pass. Both buffers
// have the same world-to-pixel transform, including when a drag reuses rows.
export type Layer = {
  affinity: Uint8Array; names?:readonly string[]; view: Drawing; data: Uint8ClampedArray; pas: Uint8ClampedArray; cells: Uint16Array; depths: Float32Array; kinds: Uint8Array
}

function sameTissue(a: Drawing, b: Drawing) {
  return a.disease===b.disease && a.topic===b.topic && a.altered===b.altered && (a.azimuth??0)===(b.azimuth??0) && a.face===b.face && a.angle === b.angle && a.position === b.position && a.specimen === b.specimen
}

export function sameSection(a: Drawing, b: Drawing) {
  return sameTissue(a,b) && a.mask===b.mask && a.stain === b.stain
}

// A side of the 3D block is a longitudinal section at the exact boundary.
// Unfold the two lateral faces by exchanging the X and Z axes.
export type Face = 0|1|2|3
type Profile = Axis & { g:typeof glands[number]; invX:number; invZ:number }

// Compile the crypts touching each scanline into a small spatial index. Even
// for a very oblique cut most pixels need only one or two ellipse tests.
// Continue the staggered crypt field on a deterministic, jittered lattice.
// The original 30 crypts are the only ones with corresponding block IDs.
function peripheral() {
  const rng=random(135067),field=[...glands]
  for(let row=-14;row<=18;row++)for(let col=-14;col<=19;col++){
    if(row>=0&&row<=4&&col>=0&&col<=5)continue
    field.push({id:field.length,edgeX:false,edgeZ:false,
      x:col-W+(row%2?.135:-.08)+(rng()-.5)*.29,
      z:row-D+(rng()-.5)*.28,radius:.408+rng()*.105,
      aspect:.86+.27*rng(),bottom:-.93+(rng()-.5)*.27,
      phase:rng()*Math.PI*2,bend:(rng()-.5)*.14,tilt:(rng()-.5)*.15,bore:.132+rng()*.145})
  }
  return field
}
let field:typeof glands|undefined
function rowIndex(ca:number,sa:number,wide=false) {
  const list=wide?(field??=peripheral()):glands
  const sizes=new Uint8Array(128)
  const bins = new Uint16Array(128*24)
  const axes:Profile[] = []
  let lastY=Infinity, lastZ=Infinity
  function build(y:number,z:number,specimen:Specimen,side:boolean) {
    if(y===lastY && z===lastZ) return
    lastY=y;lastZ=z
    sizes.fill(0)
    const shape = profile(specimen,y)
    for (const g of list) {
      if (Math.abs(z-(side?g.x:sa*g.x+ca*g.z))>1.45 || y<g.bottom-.79) continue
      const axis = cryptAxis(g,y,specimen,shape)
      const normal = side?axis.x:sa*axis.x+ca*axis.z
      if (Math.abs(z-normal)>Math.max(axis.rx,axis.rz)*1.32+.09) continue
      const along = side?axis.z:ca*axis.x-sa*axis.z
      axes[g.id]={...axis,g,invX:1/axis.rx,invZ:1/axis.rz}
      const reach = Math.max(axis.rx,axis.rz)*1.34+.08
      const high=Math.min(127,Math.floor((along+reach+16)*4))
      for(let i=Math.max(0,Math.floor((along-reach+16)*4));i<=high;i++) bins[i*24+sizes[i]++]=g.id
    }
  }
  return {bins,sizes,axes,build}
}

// Beer–Lambert transmittance for hematoxylin, eosin and the PAS reaction.
// Interpolate the pigments by optical density before camera quantization.
const transmission = Float32Array.from({length:4096},(_,i)=>255*Math.exp(-i/640))
const light = (d:number) => transmission[Math.min(4095,Math.max(0,(d*640)|0))]

// Only extend a centre field after it has been delivered. Preserve the
// sampling lattice and bound the extra allocation on high-DPI displays.
export function fullColonPlane(v:Drawing){
  if(!v.specimen||v.topic||v.wide||v.face!==undefined||v.u||v.v||v.zoom!==200||v.position!==50||v.azimuth)return
  const plane=section(v),step=fieldWidth(v.zoom)/v.w
  const w=v.w+2*Math.max(0,Math.ceil(plane.halfWidth/step-v.w/2))
  const h=v.h+2*Math.max(0,Math.ceil(Math.max(plane.max,-plane.min)/step-v.h/2))
  if(w*h>1_550_000||w*h-v.w*v.h>780_000||w===v.w&&h===v.h)return
  return {...v,w,h,zoom:v.zoom*v.w/w}
}

export function allocateLayer(view: Drawing, previous?: Layer, extend=false) {
  const { w, h, zoom } = view
  const step = fieldWidth(zoom) / w
  const old = previous?.view
  const sameSize=old&&old.w===w&&old.h===h&&old.zoom===zoom
  const aligned=extend&&old&&!(Math.abs(old.w-w)%2)&&!(Math.abs(old.h-h)%2)&&
    Math.abs(old.zoom*old.w-zoom*w)<1e-7
  const reuse = old && (sameSize||aligned) && !!view.wide===!!old.wide && sameTissue(view, old) ? previous : undefined
  const dx = reuse ? Math.round((view.u-reuse.view.u)/step)+(reuse.view.w-w)/2 : w
  const dy = reuse ? Math.round((view.v-reuse.view.v)/step)+(reuse.view.h-h)/2 : h
  const start = Math.max(0,-dx), end = Math.min(w,(reuse?.view.w??w)-dx)
  const unchanged = reuse && sameSize && !dx && !dy
  const layer = unchanged ? {...reuse,view} : {
    view, data: new Uint8ClampedArray(w*h*4), pas: new Uint8ClampedArray(w*h*4), cells: new Uint16Array(w*h),
    affinity:new Uint8Array(w*h), depths: new Float32Array(w*h), kinds: new Uint8Array(w*h),
  }
  return { layer, step, unchanged, start, end, reuse, dx, dy }
}
export function prepareLayer(view: Drawing, previous?: Layer,extend=false) {
  const { w,h }=view
  const { layer,step,unchanged,start,end,reuse,dx,dy }=allocateLayer(view,previous,extend)
  const { data, pas, cells, depths, kinds } = layer
  const hePixel = new Uint32Array(data.buffer), pasPixel = new Uint32Array(pas.buffer)
  const specimen = view.specimen ?? 'normal'
  const dysplasia = specimen === 'adenoma'
  const count = sectorCount(specimen)
  const face=view.face
  const side=face===1 || face===3
  const direction=face===1 || face===2 ? -1 : 1
  const plane=face===undefined ? section(view) : {sin:1,cos:0,y:0,z:0,ca:1,sa:0}
  const {ca,sa}=plane
  const index=rowIndex(ca,sa,view.wide)
  // Separate calls let the worker preempt a large render between strips.
  function rows(from: number, to: number) {
    if (unchanged) return
    for (let j = from; j < to; j++) {
      const shared = reuse && start < end && j + dy >= 0 && j + dy < reuse.view.h
      if (shared) {
        const dst = j*w + start, src = (j+dy)*reuse.view.w + start+dx, stop = src + end-start
        data.set(reuse.data.subarray(src*4, stop*4), dst*4)
        layer.affinity.set(reuse.affinity.subarray(src,stop),dst)
        pas.set(reuse.pas.subarray(src*4, stop*4), dst*4)
        cells.set(reuse.cells.subarray(src, stop), dst)
        depths.set(reuse.depths.subarray(src, stop), dst)
        kinds.set(reuse.kinds.subarray(src, stop), dst)
      }
      const v = view.v + (j-h/2)*step
      const y = face===undefined ? plane.y-v*plane.sin : -v
      const z = face===undefined ? plane.z+v*plane.cos : face===0 ? D : face===1 ? W : face===2 ? -D : -W
      if (!view.wide && ((!sa && Math.abs(z)>(side?W:D)) || Math.abs(y)>H)) continue
      index.build(y,z,specimen,side)
      for (let i=0; i<w; i++) {
        if (shared && i===start) { i=end-1; continue }
        const x = direction*(view.u+(i-w/2)*step)
        const outside=Math.abs(y)>H || (sa ? Math.abs(ca*x+sa*z)>W || Math.abs(ca*z-sa*x)>D : Math.abs(x)>(side?D:W) || Math.abs(z)>(side?W:D))
        if(!view.wide && outside)continue
        const k = j*w+i
        // Use the same tissue coordinates even on side faces. The old
        // slide-space displacement moved cells when only the plane turned.
        const wx=side?z:ca*x+sa*z,wz=side?x:ca*z-sa*x
        const tx=wx+.52*y,tz=wz-.71*y
        const a=noise(tx*9,tz*9),b=noise(wx*34-y*18,wz*34+y*21)
        const c=noise(tx*84,wz*84+y*31),grain=noise(wx*185+y*72,tz*185)
        const drift=noise(tx*3.1,tz*3.1)
        const dx=.101*drift+.042*a+.014*b+.005*c+.0016*grain
        const dz=.096*noise(tz*3.8,tx*4.3)+.041*noise(tx*12,tz*11)-.012*b+.004*c
        const px=tx+dx,pv=tz+dz
        const level=y,tissueX=wx+dx,tissueZ=wz+dz
        const bin=Math.floor(((side?tissueZ:ca*tissueX-sa*tissueZ)+16)*4)
        let first=1.63, second=2, best=-1, radialX=0, radialZ=0
        for(let cursor=index.sizes[bin];cursor>0;) {
          const id=index.bins[bin*24+--cursor]
          if(id>=30&&!outside)continue
          const basis=index.axes[id]
          const dz=(tissueZ-basis.z)*basis.invZ
          const du=(tissueX-basis.x)*basis.invX + basis.shear*dz
          const cap=Math.max(0,basis.g.bottom-level)/basis.ry
          const d=du*du+dz*dz+cap*cap
          if(d<first) {second=first; first=d; best=id; radialX=du; radialZ=dz}
          else if(d<second) second=d
        }
        // Flatten adjacent walls where two packed crypts would otherwise overlap.
        const r=Math.max(Math.sqrt(first)+.066*a+.022*b,1.058-.58*(second-first))
        let hema=0, eosin=0, magenta=0
        let label=-1, depth=a+b/3
        if(y>H){
          // Mucus and empty space above the epithelial surface.
          const mucus=clamp(1-(y-H)*3+drift+b*.3)
          eosin=.02+mucus*(.14+.24*b)
          magenta=mucus*.31
          layer.affinity[k]=Math.round(82*mucus)
          hema=.012+mucus*.035
        } else if (r<1 && best>=0) {
          const axis=index.axes[best], g=axis.g
          const theta=Math.atan2(radialZ,radialX)
          const bore=axis.bore + .075*a + .039*b + .054*drift
          const lumen=lumenRadius(level,theta,g.phase,axis.folds,axis.dilation,dysplasia?bore*.89:bore)
          const t=(r-lumen)/(1-lumen)
          if (t>0) {
            // Unwrap the epithelium. A sector is sheared through the wall,
            // with an independently irregular axial boundary in each column.
            const around=count*(1.5+theta/(2*Math.PI))+g.phase
            const s=(around+.47*a+.126*b+.88*drift+.38*Math.sin(3*theta+level*3+g.phase))%count
            const sector=Math.floor(s)
            // Continue the cell rows around the blind, rounded end of the crypt.
            const axialY=level>=g.bottom ? level : g.bottom-axis.ry*.8*
              Math.atan2(g.bottom-level,axis.ry*Math.sqrt(radialX**2+radialZ**2))
            const axial=axialY*cellsPerUnit+.13+.56*seed(sector+g.id*731)+a*.28
            const cell=cellID(g.id,Math.floor(axial),sector)
            if(!outside)cells[k]=cell
            const lateral=s-sector-.5, axialD=axial-Math.floor(axial)-.5
            const lean=(trait(cell,11)-.5)*.57
            const tangent=lateral+(t-.54)*lean+.071*b
            const along=axialD-(t-.62)*lean+.096*a
            // In local cell coordinates a nucleus is an ellipsoid. The
            // intersection of the cut with this solid determines its shape.
            const sideDist=.83*tangent*tangent+.69*along*along
            const nucleusY=nuclearLevel(cell,specimen)
            const distance=t-nucleusY+.057*a+.039*b+.046*drift
            const length=(dysplasia ? .192 : .073)+trait(cell,2)*(dysplasia ? .129 : .096)
            const width=(dysplasia ? 3.4 : 3.48)+trait(cell)*2.63
            const nucleus=sideDist*width+(distance/length)**2+.22*c+.16*b
            depth=trait(cell,7)-.5
            const basal=clamp((t-.56)*4.9)
            const rim=clamp((Math.max(Math.abs(lateral),Math.abs(axialD))-.395)*10)
            const border=clamp((.056-t)*18)
            hema=.056+.254*basal+.13*seed(cell)+.16*b+.147*c+.05*rim
            eosin=.44+.23*a+.21*b+.19*c+.16*border+.116*rim+.216*drift
            if (dysplasia) { hema+=.16+.17*basal; eosin-=.13 }
            if (goblet(cell,specimen)) {
              const mucin=sideDist*(2.28+seed(cell+4)*1.76)+((t-.307-.193*trait(cell,8)+.056*a)/(.19+.153*seed(cell+5)))**2+.35*b+.182*c
              if(mucin<1) {
                // A pale apical theca is made up of many small mucin droplets.
                const fill=clamp((1-mucin)*2.65)
                const granules=noise(px*62+1.4*a,pv*65+1.17*b)+.49*grain
                const vesicle=clamp((Math.abs(granules)-.047)*4.8)
                const pigment=clamp(fill*(.62+.38*vesicle+.18*c))
                hema*=1-pigment*.9
                eosin*=1-pigment*.76
                magenta=fill*(.84-.34*vesicle+.4*b+.23*a+.23*c)+.18*clamp((mucin-.62)*3)
                layer.affinity[k]=Math.round(127*clamp(fill*(.69+.24*trait(cell,5)+.21*b)))
                if (mucin<.52) label=3
              }
            }
            if(nucleus<1.14) {
              const fill=clamp((1.14-nucleus)*2.14)
              const rim=clamp((nucleus-.49)*2.1)
              const chromatin=noise(px*152+trait(cell,9),pv*153+trait(cell,4))
              const spot=Math.max(c+.56*grain+.21*b+.68*chromatin,0)
              const nucleolus=(tangent+trait(cell,5)*.28-.14)**2+(distance*2.3-.035)**2+along*along<.009
              hema+=fill*((dysplasia ? .64 : .435)+.53*trait(cell,3)+.39*rim+spot*1.17+.33*grain+.22*chromatin+(nucleolus ? .44 : 0))
              depth=trait(cell,13)-.5
              eosin*=1-fill*.48
              if (nucleus<.55) label=1
            }
            if(t>.93){
              const membrane=clamp((t-.93)*19)*(.63+b*.41+a*.36)
              eosin+=.27*membrane;hema+=.058*membrane;magenta+=.69*membrane
            }
          } else {
            // Loose material at the luminal edge gives way to clear space.
            const mucus=clamp((t+.11+a*.15-b*.06)*7)
            hema=.056*mucus+.014
            eosin=.029+mucus*(.17+.14*b+.19*c)+.075*grain+.05*b
            magenta=mucus*.27
            layer.affinity[k]=Math.round(64*mucus)
            if (t<-.06) label=0
          }
        } else {
          // Loose connective tissue, spindle cells, round stromal nuclei and
          // narrow capillaries among the crypts, then a thin smooth muscle band.
          const muscle=level< -1.435+drift*.11&&level> -1.86+a*.15
          const f=level*.81+wz*.52+dz
          const strand=noise(px*13+a*2,f*(muscle?87:54)+a*3.2)
          const fiber=noise(px*48+drift*4,f*27+b)
          const cleft=clamp((.187-Math.abs(fiber+.62*b+drift)) * 5.2)
          eosin=(muscle ? .84 : .35)+.57*strand+.48*a+.26*b+.31*fiber+.15*c+.17*noise(px*18,pv*134+drift*3+a*6)
          hema=muscle ? .024 : .061+.18*a+.095*b+.082*fiber
          if(!muscle) {eosin*=1-.74*cleft;hema*=1-.64*cleft}
          const sx=(wx+.058*drift+.029*a)*(muscle?6.2:14.4),sy=(wz+.026*drift-.025*a)*(muscle?15:13.6)
          const row=Math.round((level+.031*a)*14)
          const j=Math.round(sy+.43*row),i=Math.round(sx-.38*row+.49*j)
          const n=i+j*97+row*1999
          const u=sx-.38*row+.49*j-i+(seed(n)-.5)*.27
          const l=sy+.43*row-j+(seed(n+12)-.5)*.25
          const h=(level+.031*a)*14-row+.2*seed(n+13)-.1
          const tilt=muscle?0:seed(n+52)*3.14
          const sn=Math.sin(tilt),cs=Math.cos(tilt)
          const p=u*cs+l*sn,q=l*cs-u*sn
          const elongation=seed(n+3)
          const cell=p*p+q*q*(muscle?4:1+elongation**2*5.7)+h*h*(muscle?1.86:.93)
          // A thin tortuous lumen and small red cell cross-sections.
          const vessel=Math.abs(drift+.091*b+.036*c)
          const capillary=!muscle&&vessel<.061&&a>-.068
          if(capillary){
            if(cell<.192){
              eosin=1.46+.39*c-.55*clamp((.057-cell)*21);hema=.026
            }else{eosin*=.38;hema*=.27}
          }else if(seed(n+5)<(muscle?.58:.69+.57*drift+.23*a)){
            const d=cell/(.068+.118*seed(n+42))+.14*b+.11*c
            if(d<1.24){
              const fill=clamp((1.24-d)*3.6)
              hema+=fill*(.61+.89*seed(n+6)+.55*c+.29*d+.34*grain)
              eosin*=1-.41*fill
              depth=elongation-.5
            }
          }
          if(!muscle&&!capillary)layer.affinity[k]=128+Math.round(127*clamp(.78+strand*.33+fiber*.42-cleft*.59))
          if(r>1.06 && !muscle) label=2
          const retraction=clamp(1-(r-1)*12)*clamp(.71+drift+a)
          if (r<1.025) eosin+=.15
          else { eosin*=1-retraction; hema*=1-retraction }
        }
        kinds[k] = label + 1
        // The two stains differ only at pixels with mucin or a basal rim.
        const wash=noise(px*1.37,pv*1.19)
        hema*=1+.21*wash+.095*drift
        eosin*=1+.26*wash-.13*drift
        const speckle=(b*10+c*18+grain*31)*clamp(hema+eosin)
        const red=.982*hema+.095*eosin
        const green=1.44*hema+.751*eosin
        const blue=.658*hema+.346*eosin
        data[k*4]=light(red)+speckle
        data[k*4+1]=.988*light(green)+speckle
        data[k*4+2]=.994*light(blue)+speckle
        data[k*4+3]=255
        if(magenta) {
          pas[k*4]=light(red+.42*magenta)+speckle
          pas[k*4+1]=.988*light(green+2.06*magenta)+speckle
          pas[k*4+2]=.994*light(blue+.87*magenta)+speckle
          pas[k*4+3]=255
        } else pasPixel[k]=hePixel[k]
        depths[k] = depth
      }
    }
  }
  const backing=extend&&reuse&&reuse.view.w>=w&&reuse.view.h>=h&&(reuse.view.w>w||reuse.view.h>h)?reuse:layer
  return { layer, rows, backing }
}

export function highlight(pixels:Uint8ClampedArray,kinds:Uint8Array|Uint16Array,mask:number){
  for(let i=0;i<kinds.length;i++) {
    const offset=i*4
    if(kinds[i]===mask) {
      pixels[offset]*=.53
      pixels[offset+1]=pixels[offset+1]*.55+83
      pixels[offset+2]=pixels[offset+2]*.58+60
    } else if(pixels[offset+3]) {
      pixels[offset]=pixels[offset]*.45+136
      pixels[offset+1]=pixels[offset+1]*.45+136
      pixels[offset+2]=pixels[offset+2]*.45+136
    }
  }
}

// Mild optical spread at high sampling rates. Keep the region IDs and
// source stain buffers intact so panning and changing stains never blur a
// previously filtered image. Exterior glass stays transparent.
function spread(dst:Uint8ClampedArray,src:Uint8ClampedArray,w:number,h:number,step:number){
  const r=clamp(Math.round(.36/step),1,3)
  const mix=clamp(.42/step,.12,.82)/16
  const a=r*4,b=a*w
  for(let y=r;y<h-r;y++){
    const end=((y+1)*w-r)*4
    for(let i=(y*w+r)*4;i<end;i+=4){
      if(!src[i+3]||!src[i-b-a+3]||!src[i+b+a+3]||!src[i-b+a+3]||!src[i+b-a+3])continue
      for(let k=i;k<i+3;k++){
        const plus=src[k-a]+src[k+a]+src[k-b]+src[k+b]
        const diag=src[k-a-b]+src[k+a-b]+src[k-a+b]+src[k+a+b]
        dst[k]=src[k]+mix*(3*plus+diag-16*src[k])
      }
    }
  }
}

export function finishLayer(layer: Layer, focus: number) {
  const { w, h, zoom } = layer.view
  const image = new ImageData(w,h)
  const source = specialStain(layer,layer.view.stain)
  image.data.set(source)
  if(!focus&&(layer.view.topic==='GU-01'||layer.view.topic==='TH-03'))
    spread(image.data,source,w,h,100*fieldWidth(zoom)/w)
  defocus(image, source, layer.depths, focus, fieldWidth(zoom)/w)
  const {mask}=layer.view
  if(mask)highlight(image.data,layer.kinds,mask)
  return {image,cells:layer.cells.slice(),labels:regionLabels(w,h,layer.kinds,layer.names)}
}
export function regionLabels(w:number,h:number,kinds:Uint8Array|Uint16Array,names?:readonly string[]) {
  const labels = [
    { name: '내강', tx: .29, ty: .31, x: 0, y: 0, cost: .095 },
    { name: '세포핵', tx: .70, ty: .30, x: 0, y: 0, cost: .095 },
    { name: '고유판', tx: .32, ty: .68, x: 0, y: 0, cost: .095 },
    { name: '점액', tx: .72, ty: .69, x: 0, y: 0, cost: .095 },
  ]
  if(names) labels.forEach((entry,i)=>{ entry.name=names[i]; entry.cost=.42 })
  for (let j = 0; j < h; j += 2) {
    for (let i = 0; i < w; i += 2) {
      const kind = kinds[j*w+i]
      if (!kind || kind>labels.length) continue
      const target = labels[kind-1], ux = i / w, uy = j / h
      const cost = (ux - target.tx) ** 2 + (uy - target.ty) ** 2
      if (cost < target.cost && ux > .11 && ux < .89 && uy > .19 && uy < .89) {
        target.x = ux; target.y = uy; target.cost = cost
      }
    }
  }
  return labels.filter(l => l.x)
}

export function renderSlide(view: Drawing) {
  const { layer, rows } = prepareLayer(view)
  rows(0,view.h)
  return finishLayer(layer, view.focus)
}

// Optical approximation of a 4 µm section. Each structure has a stable axial
// offset. Convolve an increasing circle of confusion as it leaves the focal band.
function defocus(image: ImageData, source: Uint8ClampedArray, depths: Float32Array, focus: number, step: number) {
  const { width: w, height: h, data } = image
  const focalPlane = focus * .02
  const kernels = Array.from({ length: 15 }, (_, radius) => {
    const samples = [0]
    for (let j = 0; j < Math.min(32, 6 * radius); j++) {
      const r = radius * Math.sqrt((j+.5)/Math.min(32, 6*radius))
      const a = j * 2.399963
      samples.push(Math.round(Math.sin(a)*r)*w + Math.round(Math.cos(a)*r))
    }
    return samples
  })
  // A sub-micron optical spot softens the in-focus image at high power.
  // The five-tap path covers nearly all pixels at the default magnification.
  const weight = .184 * clamp((.009-step)/.004)
  const stride = 4*w
  for (let k = 0; k < depths.length; k++) {
    if (!source[k*4+3]) continue
    const distance = Math.abs(focalPlane - 3.6 * depths[k])
    const radius = Math.min(14, Math.round(.0065 / step * Math.max(0, distance - .98)))
    if (radius<=1 && weight) {
      const i=k*4
      if (k>=w && k<depths.length-w && k%w && (k+1)%w &&
        source[i-stride+3] && source[i+stride+3] && source[i-1] && source[i+7]) {
        for(let j=i;j<i+3;j++) data[j]=source[j]+weight*(source[j-4]+source[j+4]+source[j-stride]+source[j+stride]-4*source[j])
        continue
      }
    }
    if (!radius) continue
    let r = 0, g = 0, b = 0, count = 0
    const x = k % w
    const interior = x >= radius && x < w-radius && k >= w*radius && k < depths.length - w*radius
    for (const offset of kernels[radius]) {
      const at = (k + offset) * 4
      if (!source[at + 3] || (!interior && Math.abs((k + offset) % w - x) > radius)) continue
      r += source[at]; g += source[at+1]; b += source[at+2]; count++
    }
    data[k*4] = r/count
    data[k*4+1] = g/count
    data[k*4+2] = b/count
  }
}
