// Derive small inline previews from the atlas fields. These are only shown
// before the 440px overview or full-resolution worker output becomes available.
import {chromium} from 'playwright'
import {existsSync} from 'node:fs'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {primary} from '../src/atlasCatalog.ts'

const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
})
try{
  await mkdir('src/previews',{recursive:true})
  const page=await browser.newPage()
  for(const [topic] of primary){
    const data=await readFile('public/specimens/'+topic+'.webp','base64')
    const frame=await page.evaluate(async data=>{
      const img=new Image()
      img.src='data:image/webp;base64,'+data
      await img.decode()
      const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
      canvas.width=176
      canvas.height=Math.round(img.height*canvas.width/img.width)
      c.imageSmoothingQuality='high'
      c.drawImage(img,0,0,canvas.width,canvas.height)
      return canvas.toDataURL('image/webp',.65).split(',')[1]
    },data)
    await writeFile('src/previews/'+topic+'.webp',Buffer.from(frame,'base64'))
  }
}finally{await browser.close()}
