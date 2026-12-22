// Bake the deterministic face textures and overview images once. On Pages the
// browser only downloads the five faces of the specimen it actually opens.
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
      const canvases = [thumbnail, topTexture(specimen), ...[5,4,5,4].map((width,i)=>wallTexture(width,i,specimen))]
      return canvases.map((canvas,i)=>canvas.toDataURL('image/webp',i ? .84 : .92).split(',')[1])
    }, kind)
    for(const [i,name] of ['thumb','top',0,1,2,3].entries())
      await writeFile('public/specimens/'+kind+'-'+name+'.webp',Buffer.from(images[i],'base64'))
  }
} finally {
  await browser.close()
  await server.close()
}
