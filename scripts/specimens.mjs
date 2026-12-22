// Bake the deterministic face textures and overview images once. On Pages the
// browser needs only the faces and previews for the active section.
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import { createServer } from 'vite'

const server = await createServer({server:{host:'127.0.0.1',port:5176},logLevel:'error'})
await server.listen()
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
})
try {
  const page = await browser.newPage()
  await page.route('**/bake.html', route => route.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(server.resolvedUrls.local[0] + 'bake.html')
  await mkdir('public/specimens',{recursive:true})
  for (const kind of await page.evaluate(async () => (await import('/src/anatomy.ts')).specimens)) {
    const images = await page.evaluate(async specimen => {
      const {topTexture,wallTexture} = await import('/src/tissue.ts')
      const {renderSlide} = await import('/src/slide.ts')
      const thumbnail = document.createElement('canvas')
      const w = thumbnail.width = 174, h = thumbnail.height = 108
      const {image} = renderSlide({ w,h,specimen,zoom:310,u:0,v:0,focus:0,stain:'H&E',
        angle:specimen==='adenoma'||specimen==='ssl'?90:0, position:specimen==='hp'?81:50 })
      thumbnail.getContext('2d').putImageData(image,0,0)
      const {section,W} = await import('/src/anatomy.ts')
      // These are complete planes. The client crops them to the current
      // viewport, including the longer diagonal and mobile aspect ratios.
      const planes = [0,45,90].map(angle=>{
        const cut = {angle,position:50}
        const {min,max}=section(cut)
        const canvas=document.createElement('canvas')
        const w=canvas.width=640, h=canvas.height=Math.round(w*(max-min)/(2*W))
        const {image}=renderSlide({...cut,w,h,specimen,zoom:820/(2*W),u:0,v:0,focus:0,stain:'H&E'})
        canvas.getContext('2d').putImageData(image,0,0)
        return canvas
      })
      const canvases = [thumbnail, topTexture(specimen), ...[5,4,5,4].map((width,i)=>wallTexture(width,i,specimen)), ...planes]
      return canvases.map((canvas,i)=>canvas.toDataURL('image/webp',i===0 ? .92 : i>5 ? .78 : .84).split(',')[1])
    }, kind)
    for(const [i,name] of ['thumb','top',0,1,2,3,'cut0','cut45','cut90'].entries())
      await writeFile('public/specimens/'+kind+'-'+name+'.webp',Buffer.from(images[i],'base64'))
  }
} finally {
  await browser.close()
  await server.close()
}
