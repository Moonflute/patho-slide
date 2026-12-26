import {rotation} from './rotate-probe.mjs'
// Keep this local so throughput measurements never hammer the live site.
import {localSite} from './localSite.mjs'
import {grids} from '../src/barrier/volumes.ts'
if(process.env.VERIFY_PAGES)throw Error('Use a local build for this benchmark')
const {page,url,close}=await localSite()
const wait=selector=>page.locator(selector).first().waitFor()
const volumes=[]
page.on('response',r=>{if(r.url().includes('.vol'))volumes.push(new URL(r.url()).pathname.split('/').pop())})
try{
  const width=+(process.env.WIDTH||1440),height=+(process.env.HEIGHT||900)
  await page.setViewportSize({width,height})
  console.log(width,height,await page.evaluate(()=>navigator.userAgent))
  await page.goto(url+'#anatomy/barrier')
  await wait('.gb-plane .gb-scale')
  for(const [i,level] of ['loop','wall','slit'].entries()){
    const start=performance.now()
    if(i)await page.locator('.gb-head nav button').nth(i).click()
    await wait('.gb-work[data-level='+level+'] .gb-plane .gb-scale')
    const section=performance.now()
    if(await page.locator('.gb-tabs').isVisible())await page.getByRole('button',{name:'3D 재구성',exact:true}).click()
    await wait('.gb-solid canvas[data-quality=fine]')
    const ready=performance.now()
    const result=await rotation(page)
    console.log(JSON.stringify({level,bytes:grids[level].bytes,local2D:i?Math.round(section-start):null,
      toInitialFine:Math.round(ready-section),...result}))
    if(i!==2&&await page.locator('.gb-tabs').isVisible())await page.getByRole('button',{name:'2D 단면',exact:true}).click()
  }
  console.log('Requested volumes',volumes)
}finally{await close()}
