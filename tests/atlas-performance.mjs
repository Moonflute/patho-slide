import {localSite} from './localSite.mjs'
import {primary} from '../src/atlasCatalog.ts'

const {page,url,close}=await localSite(process.argv[2])
try{
  await page.goto(url+'#GI-05')
  await page.locator('.slide>canvas[data-quality=fine]').waitFor()
  await page.locator('.model canvas[data-quality=fine]').waitFor()
  const samples=await page.evaluate(async primary=>{
    const results=[]
    for(const [code,label] of [...primary.slice(1),primary[0]]){
      const before=document.querySelector('.slide>canvas')
      const button=Array.from(document.querySelectorAll('.organ-tabs button')).find(b=>b.textContent===label)
      const start=performance.now()
      button.click()
      let first=0,fine=0,complete=0
      while(performance.now()-start<30000){
        await new Promise(requestAnimationFrame)
        const c=document.querySelector('.slide>canvas')
        if(!c||(before===c&&c.dataset.topic!==code)||!['preview','fine'].includes(c.dataset.quality))continue
        if(!first)first=Math.round(performance.now()-start)
        if(!fine&&c.dataset.quality==='fine')fine=Math.round(performance.now()-start)
        if(fine&&document.querySelector('.model canvas[data-quality=fine]')){complete=Math.round(performance.now()-start);break}
      }
      if(!first||!fine||!complete)throw Error(code+' did not finish')
      results.push({code,first,fine,complete})
    }
    return results
  },primary)
  console.log('Time to first visible section, refined image, and both slide and 3D block, in milliseconds',samples)
}finally{await close()}
