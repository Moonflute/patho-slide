// Render our own model and projected optical field. No donor photo or
// third-party image is used. Requires a local build and Chromium.
import {readFileSync,writeFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {make,block,opening,poses} from '../src/cut/session.ts'
import {unpackVolume,tissueRenderer} from '../src/tissueVolume.ts'
import {localSite} from '../tests/localSite.mjs'
if(process.env.VERIFY_PAGES)throw Error('Use a local build')
const {page,url,close}=await localSite()
try{
  for(const [topic,name] of Object.entries(poses)){
    const s=make(topic),source=block(topic,0)
    const bytes=readFileSync('public/specimens/'+name+'.vol')
    const volume=unpackVolume(source,bytes[0],inflateSync(bytes.subarray(1)))
    const w=320,h=325
    const {pixels}=tissueRenderer(source,volume)({...s.camera,...s.cut,mask:0,selected:null,stain:s.stain,open:true,fine:true,w,h})
    const encoded=await page.evaluate(({w,h,data})=>{
      const c=document.createElement('canvas')
      c.width=w;c.height=h
      const rgba=Uint8ClampedArray.from(atob(data),v=>v.charCodeAt(0))
      c.getContext('2d').putImageData(new ImageData(rgba,w,h),0,0)
      return c.toDataURL('image/webp',.82).split(',')[1]
    },{w,h,data:Buffer.from(pixels).toString('base64')})
    const target='public/'+opening(s).slice(2)
    writeFileSync(target,Buffer.from(encoded,'base64'))
    console.log(target,Buffer.from(encoded,'base64').length)
  }
  await page.setViewportSize({width:1300,height:756})
  await page.goto(url+'#cut/GI-01')
  await page.waitForSelector('.ct-volume canvas[data-quality=fine]')
  await page.waitForSelector('.ct-scope canvas[data-quality=fine]')
  await page.waitForSelector('.ct-surface[data-state=linked]')
  const data=await page.locator('.ct-volume').evaluate(el=>{
    const c=document.createElement('canvas'),size=208
    c.height=c.width=size
    const ctx=c.getContext('2d')
    ctx.fillStyle='#303944'
    ctx.fillRect(0,0,size,size)
    ctx.imageSmoothingQuality='high'
    const scale=size/Math.min(el.clientWidth,el.clientHeight)
    const w=el.clientWidth*scale,h=el.clientHeight*scale
    for(const layer of el.querySelectorAll('canvas')){
      ctx.drawImage(layer,(size-w)/2,(size-h)/2-8,w,h)
    }
    return c.toDataURL('image/webp',.86).split(',')[1]
  })
  const bytes=Buffer.from(data,'base64')
  if(bytes.length<3500||bytes.length>25000)throw Error('Check preview')
  writeFileSync('public/specimens/colon-normal-cutaway.webp',bytes)
  console.log(bytes.length)
}finally{await close()}
