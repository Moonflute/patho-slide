import { chromium } from 'playwright'
import {existsSync} from 'node:fs'
import {mkdir,writeFile} from 'node:fs/promises'
import {createServer} from 'vite'
import {studies,choices} from '../src/foundations.ts'

const dir=process.env.PLATE_ROOT||'public/specimens'
await mkdir(dir,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:5177,watch:null},logLevel:'error',optimizeDeps:{noDiscovery:true,include:[]}})
await server.listen()
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
})
try{
  const page=await browser.newPage()
  await page.route('**/plates.html',r=>r.fulfill({contentType:'text/html',body:'<!doctype html>'}))
  await page.goto(server.resolvedUrls.local[0]+'plates.html')
  const ids=process.argv.length>2?process.argv.slice(2):Object.keys(studies)
  for(const id of ids){
    for(const [k] of choices(id).entries()){
      const file=dir+'/field-'+id+'-'+k+'.webp'
      if(process.env.RESUME&&existsSync(file))continue
      const result=await page.evaluate(async({id,k})=>{
        const {plate}=await import('/src/plates.ts')
        const {optics}=await import('/src/microscopy.ts')
        const el=document.createElement('canvas')
        el.width=1320;el.height=990
        const ctx=el.getContext('2d',{willReadFrequently:true})
        ctx.scale(2.2,2.2)
        plate(ctx,id,k,31)
        optics(ctx,id)
        // Preserve fine membranous detail, reaction dots and dark fields.
        const fine=/^(?:C|S)-|^H-(?:09|10|11)$/.test(id)
        return el.toDataURL('image/webp',fine?.89:.86).split(',')[1]
      },{id,k})
      await writeFile(file,Buffer.from(result,'base64'))
    }
    console.log(id)
  }
}finally{await browser.close();await server.close()}
