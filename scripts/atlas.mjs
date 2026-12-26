// Generate each central section and its lossless region map at full size.
// The six main tabs keep extra spatial detail in the normal section.
import { regionMap } from './region-png.mjs'
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { mkdir,writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createServer } from 'vite'
import { patterns,regionChange,primary } from '../src/atlasCatalog.ts'

// Optional offline conversion dependency. The viewer and CI build use
// the checked-in images. Encode only from the original uncompressed pixels.
const sharp=createRequire(import.meta.url)('sharp')
sharp.concurrency(1)
sharp.cache(false)
const output=process.env.ATLAS_ROOT||'public/specimens'
await mkdir(output,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:5176,watch:null},logLevel:'error',optimizeDeps:{noDiscovery:true,include:[]}})
await server.listen()
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
})
try {
  const page=await browser.newPage()
  await page.route('**/bake.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(server.resolvedUrls.local[0]+'bake.html')
  const requested=process.argv.slice(2)
  const topics=requested.includes('--primary')?primary.map(p=>p[0]):requested.length?requested:Object.keys(patterns)
  for(const topic of topics){
    if(!Object.hasOwn(patterns,topic))throw new Error('Unknown atlas topic '+topic)
    for(const altered of regionChange(topic)?[false,true]:[false]){
      const name=topic+(altered?'-alt':'')
      const high=!altered&&primary.some(p=>p[0]===topic)
      const [photo,ids]=await page.evaluate(async({topic,altered,high})=>{
        const {prepareOrgan}=await import('/src/microanatomy.ts')
        const {finishLayer}=await import('/src/slide.ts')
        const {defaultAngle}=await import('/src/atlasCatalog.ts')
        const {section,W}=await import('/src/anatomy.ts')
        const cut={angle:defaultAngle(topic),position:50}
        const {min,max}=section(cut)
        const el=document.createElement('canvas'),ctx=el.getContext('2d')
        const w=el.width=high?1600:1440,h=el.height=Math.round(w*(max-min)/(2*W))
        const job=prepareOrgan({...cut,w,h,topic,altered,mask:0,zoom:820/(2*W),u:0,v:0,focus:0,stain:'H&E'})
        job.rows(0,h)
        const {image,cells}=finishLayer(job.layer,0)
        ctx.putImageData(image,0,0)
        const photo=el.toDataURL('image/png').split(',')[1]
        const bytes=new Uint8Array(cells)
        let ids=''
        for(let i=0;i<bytes.length;i+=32768)ids+=String.fromCharCode(...bytes.subarray(i,i+32768))
        return [photo,{w,h,values:btoa(ids)}]
      },{topic,altered,high})
      const quality=high||name==='GU-06-alt'||name==='EYE-04'?76:72
      const pixels=await sharp(Buffer.from(photo,'base64')).removeAlpha().raw().toBuffer()
      await sharp(pixels,{raw:{width:ids.w,height:ids.h,channels:3}})
        .avif({quality,chromaSubsampling:'4:4:4',effort:6}).toFile(output+'/'+name+'-hd.avif')
      await writeFile(output+'/'+name+'-ids.png',regionMap(ids.w,ids.h,Buffer.from(ids.values,'base64')))
      const preview=await page.evaluate(async({topic,altered})=>{
        const {prepareOrgan}=await import('/src/microanatomy.ts')
        const {finishLayer}=await import('/src/slide.ts')
        const {defaultAngle}=await import('/src/atlasCatalog.ts')
        const {section,W}=await import('/src/anatomy.ts')
        const cut={angle:defaultAngle(topic),position:50}
        const {min,max}=section(cut)
        const el=document.createElement('canvas')
        const w=el.width=440,h=el.height=Math.round(w*(max-min)/(2*W))
        const job=prepareOrgan({...cut,w,h,topic,altered,mask:0,zoom:820/(2*W),u:0,v:0,focus:0,stain:'H&E'})
        job.rows(0,h)
        el.getContext('2d').putImageData(finishLayer(job.layer,0).image,0,0)
        return el.toDataURL('image/webp',.76).split(',')[1]
      },{topic,altered})
      await writeFile(output+'/'+name+'.webp',Buffer.from(preview,'base64'))
      console.log(name,ids.w,ids.h)
    }
  }
}finally{await browser.close();await server.close()}
