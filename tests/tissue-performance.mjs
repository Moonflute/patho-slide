import {strict as assert} from 'node:assert'
import {localSite} from './localSite.mjs'
import {rotation} from './rotate-probe.mjs'
import {humanGrids} from '../src/sections/grids.ts'
if(process.env.VERIFY_PAGES)throw Error('Use a local build for this benchmark')
const {page,url,close}=await localSite()
const volumes=[]
page.on('response',res=>{if(res.url().includes('.vol'))volumes.push(res.url().split('/').pop())})
const width=+(process.env.WIDTH||1440),height=+(process.env.HEIGHT||900)
const wait=selector=>page.locator(selector).first().waitFor()
try{
  await page.setViewportSize({width,height})
  console.log(width,height,await page.evaluate(()=>navigator.userAgent))
  for(const [i,level] of Object.keys(humanGrids).entries()){
    const begin=performance.now()
    await page.goto(url+'#anatomy/tissue/'+level,{waitUntil:'domcontentloaded'})
    await wait('.td-work[data-level='+level+'] .gb-plane .gb-scale')
    const section=performance.now()
    if(await page.locator('.gb-tabs').isVisible())await page.getByRole('button',{name:'3D 재구성',exact:true}).click()
    await wait('.gb-solid canvas[data-quality=fine]')
    const t=Math.round(performance.now()-section)
    async function measure(mode){
      const stats=await rotation(page)
      console.log(JSON.stringify({level,mode,bytes:humanGrids[level].bytes,local2D:Math.round(section-begin),toInitialFine:t,...stats}))
      assert.equal(stats.final[2],'fine')
    }
    await measure(level==='acinus'?'trace':'signal')
    const extra=page.locator(level==='lobule'?'.td-work button:has-text("최대강도")':'.td-isolate')
    const prev=await page.locator('.gb-solid canvas').getAttribute('data-serial')
    await extra.click()
    await page.waitForFunction(prev=>{
      const c=document.querySelector('.gb-solid canvas')
      return c?.dataset.quality==='fine'&&+c.dataset.serial>+prev
    },prev)
    await measure(i===0?'projection':i===1?'trace':'signal')
  }
  assert.deepEqual(volumes,['tissue-lobule.vol','tissue-tubule.vol','tissue-acinus.vol'])
}finally{await close()}
