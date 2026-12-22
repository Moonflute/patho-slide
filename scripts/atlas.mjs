// Regenerate one small first-view image per organ and variant. The six main
// tabs also have a full-size first section and a lossless region map.
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { patterns,regionChange,primary } from '../src/atlasCatalog.ts'

const server=await createServer({server:{host:'127.0.0.1',port:5176,watch:null},logLevel:'error'})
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
    if(primary.some(p=>p[0]===topic)){
      const [photo,ids,faces]=await page.evaluate(async topic=>{
        const {prepareOrgan}=await import('/src/microanatomy.ts')
        const {finishLayer}=await import('/src/slide.ts')
        const {defaultAngle}=await import('/src/atlasCatalog.ts')
        const {section,W}=await import('/src/anatomy.ts')
        const cut={angle:defaultAngle(topic),position:50}
        const {min,max}=section(cut)
        const el=document.createElement('canvas'),ctx=el.getContext('2d')
        const w=el.width=1600,h=el.height=Math.round(w*(max-min)/(2*W))
        const job=prepareOrgan({...cut,w,h,topic,altered:false,mask:0,zoom:820/(2*W),u:0,v:0,focus:0,stain:'H&E'})
        job.rows(0,h)
        const {image,cells}=finishLayer(job.layer,0)
        ctx.putImageData(image,0,0)
        const photo=el.toDataURL('image/webp',.94).split(',')[1]
        const pixels=new Uint32Array(image.data.buffer)
        for(let k=0;k<cells.length;k++)pixels[k]=0xff000000|cells[k]*0x303030
        ctx.putImageData(image,0,0)
        const ids=el.toDataURL('image/png').split(',')[1]
        // Two rows per stain, in the same order as the cube's six walls.
        const {walls}=await import('/src/atlasGeometry.ts')
        const {wallSize,atlasStep}=await import('/src/wallSize.ts')
        el.width=atlasStep*3;el.height=atlasStep*4
        ctx.fillStyle='#fff8f4';ctx.fillRect(0,0,el.width,el.height)
        walls.forEach((plane,i)=>{
          const {min,max,halfWidth}=section(plane)
          const {w,h}=wallSize(plane)
          const {rows,layer}=prepareOrgan({...plane,w,h,topic,altered:false,mask:0,zoom:820/(2*halfWidth),u:0,v:(min+max)/2,focus:0,stain:'H&E'})
          rows(0,h)
          for(const [j,data] of [layer.data,layer.pas].entries()){
            ctx.putImageData(new ImageData(data,w,h),i%3*atlasStep,(Math.floor(i/3)+j*2)*atlasStep)
          }
        })
        return [photo,ids,el.toDataURL('image/webp',.92).split(',')[1]]
      },topic)
      await writeFile('public/specimens/'+topic+'-hd.webp',Buffer.from(photo,'base64'))
      await writeFile('public/specimens/'+topic+'-ids.png',Buffer.from(ids,'base64'))
      await writeFile('public/specimens/'+topic+'-faces.webp',Buffer.from(faces,'base64'))
    }
    for(const altered of regionChange(topic)?[false,true]:[false]){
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
      await writeFile('public/specimens/'+topic+(altered?'-alt':'')+'.webp',Buffer.from(preview,'base64'))
    }
  }
}finally{await browser.close();await server.close()}
