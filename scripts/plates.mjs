import { chromium } from 'playwright'
import {existsSync} from 'node:fs'
import {mkdir,writeFile} from 'node:fs/promises'
import {createServer} from 'vite'
import {createRequire} from 'node:module'
import {field} from '../src/studyFormats.ts'
import {studies,choices} from '../src/foundations.ts'

// Regeneration of AVIF files only needs sharp (0.35.6) during baking.
const require=createRequire(import.meta.url)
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
      const name=field(id,k).split('/').at(-1)
      const avif=name.endsWith('.avif')
      const file=dir+'/'+name
      if(process.env.RESUME&&existsSync(file))continue
      const result=await page.evaluate(async({id,k,avif})=>{
        const {teachingField}=await import('/src/teachingField.ts')
        const el=teachingField(id,k)
        if(avif)return el.toDataURL('image/png').split(',')[1]
        // Preserve fine membranous detail, reaction dots and dark fields.
        const fine=/^(?:C|S)-|^H-(?:09|10|11)$/.test(id)
        return el.toDataURL('image/webp',fine?.89:.86).split(',')[1]
      },{id,k,avif})
      const bytes=Buffer.from(result,'base64')
      if(avif){
        const sharp=require('sharp')
        sharp.concurrency(1)
        const quality=/^(?:C|S)-|^H-(?:09|10|11)$/.test(id)?73:70
        await sharp(bytes).removeAlpha().avif({quality,chromaSubsampling:'4:4:4',effort:6}).toFile(file)
      }else await writeFile(file,bytes)
    }
    console.log(id)
  }
}finally{await browser.close();await server.close()}
