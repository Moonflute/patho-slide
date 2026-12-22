import {defaultAngle,organLabels} from './atlasCatalog'
import {W} from './anatomy'
import {fieldWidth,highlight,regionLabels,type Drawing} from './slide'

// The raster and the discrete identity map were exported from the same
// volume. Keep only the active pair, and stop fetching on a different cut.
type Atlas={image:ImageBitmap;ids:ImageBitmap}
let current:{name:string;request:AbortController;ready:Promise<Atlas|undefined>}|undefined
function release(){
  const old=current
  current=undefined
  old?.request.abort()
  old?.ready.then(pair=>{pair?.image.close();pair?.ids.close()})
}
export function hasSection(v:Drawing){
  return !!v.topic && v.disease===undefined && v.stain==='H&E' && !v.wide && !v.focus &&
    v.zoom===200 && !v.u && !v.v && v.position===50 && !v.azimuth && v.angle===defaultAngle(v.topic)
}
export function firstSection(v:Drawing) {
  if(!hasSection(v)){
    release()
    return
  }
  const name=v.topic!+(v.altered?'-alt':'')
  if(current?.name===name)return current.ready
  release()
  const request=new AbortController()
  async function load(suffix:string){
    const url=new URL('../specimens/'+name+suffix,self.location.href)
    const response=await fetch(url,{signal:request.signal})
    if(!response.ok)throw Error('First section unavailable')
    return createImageBitmap(await response.blob(),{colorSpaceConversion:'none'})
  }
  // The worker starts a local fallback while these requests are in flight.
  const timer=setTimeout(()=>request.abort(),15000)
  const ready=Promise.allSettled([load('-hd.webp'),load('-ids.png')]).then(([a,b])=>{
    if(a.status==='fulfilled'&&b.status==='fulfilled')return {image:a.value,ids:b.value}
    if(a.status==='fulfilled')a.value.close()
    if(b.status==='fulfilled')b.value.close()
    if(current?.request===request)current=undefined
  })
  ready.finally(()=>clearTimeout(timer))
  current={name,ready,request}
  return ready
}
export function projectFirst({image,ids}:Atlas,v:Drawing) {
  const {w,h}=v
  const ctx=new OffscreenCanvas(w,h).getContext('2d',{willReadFrequently:true})!
  const width=2*W*w/fieldWidth(v.zoom),height=width*ids.height/ids.width
  function project(bitmap:ImageBitmap,smooth:boolean){
    ctx.imageSmoothingEnabled=smooth
    ctx.clearRect(0,0,w,h)
    ctx.drawImage(bitmap,(w-width)/2,(h-height)/2,width,height)
    return ctx.getImageData(0,0,w,h)
  }
  const map=project(ids,false).data
  const cells=new Uint16Array(w*h)
  for(let i=0;i<cells.length;i++)cells[i]=Math.round(map[4*i]/48)
  const frame=project(image,true)
  if(v.mask)highlight(frame.data,cells,v.mask)
  return {image:frame,cells,labels:regionLabels(w,h,cells,organLabels(v.topic!))}
}
