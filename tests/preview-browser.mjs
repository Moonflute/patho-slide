import assert from 'node:assert/strict'
import {localSite} from './localSite.mjs'
import {primary} from '../src/atlasCatalog.ts'

const {page,url,close}=await localSite()
let release
const blocked=new Promise(resolve=>{release=resolve})
try{
  // Hold every organ image except the initial stomach until the browser
  // has drawn and identified the first frame of each new selection.
  await page.route('**/specimens/*',async route=>{
    if(!route.request().url().includes('GI-05'))await blocked
    await route.continue()
  })
  await page.goto(url+'#GI-05')
  await page.locator('.slide>canvas[data-quality=fine]').waitFor({timeout:60000})
  const signatures=new Set()
  for(const [id,label] of primary.slice(1)){
    const {quality,topic,sample}=await page.evaluate(label=>{
      const select=document.querySelector('.organ-select select')
      select.value=label
      select.dispatchEvent(new Event('change',{bubbles:true}))
      const el=document.querySelector('.slide>canvas')
      return {quality:el.dataset.quality,topic:el.dataset.topic,
        sample:Array.from(el.getContext('2d').getImageData(el.width/2,el.height/2,4,4).data)}
    },id)
    assert.equal(topic,id)
    assert.equal(quality,'preview')
    assert.ok(sample.some(x=>x>0))
    signatures.add(sample.join(','))
    await page.waitForURL(url+'#'+id)
  }
  assert.equal(signatures.size,5)
  release()
  await page.locator('.slide>canvas[data-quality=fine][data-topic="BR-01"]').waitFor({timeout:60000})
  console.log('Distinct same-event previews with image downloads held, followed by correct full-resolution view')
  // Let local sampling start. A late map must still be usable, with
  // exactly one effective result for the selected topic and variant.
  page.setDefaultTimeout(60000)
  const errors=[],fetched=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.url().endsWith('.png')||r.url().includes('-hd.avif'))fetched.push(r.url().split('/').at(-1))})
  let unblock,loading
  const gate=new Promise(res=>unblock=res)
  const waiting=new Promise(res=>loading=res)
  await page.route('**/GI-04-ids.png',async route=>{loading();await gate;await route.continue()})
  const click=name=>page.getByRole('button',{name,exact:true}).click()
  const slide=page.locator('.slide>canvas[data-quality=fine][data-topic=GI-04]').first()
  const returned=page.waitForResponse('**/GI-04-ids.png')
  await page.goto(url+'#GI-04')
  await Promise.race([waiting,page.waitForTimeout(8000)])
  const start=Date.now()
  await page.waitForTimeout(1690)
  unblock()
  await returned
  await slide.waitFor()
  const digest=()=>slide.evaluate(c=>c.toDataURL('image/jpeg',.25).slice(-1200))
  const original=await digest()
  console.log('slow image handled',Date.now()-start,fetched)
  assert.ok(fetched.includes('GI-04-ids.png'))
  await click('편평상피')
  await slide.waitFor()
  assert.notEqual(await digest(),original)
  await click('전체 보기')
  await slide.waitFor()
  const changed=page.waitForResponse('**/GI-04-alt-hd.avif')
  await click('염증세포 침윤')
  await changed
  await slide.waitFor()
  assert.ok(fetched.includes('GI-04-alt-hd.avif'))
  assert.ok(!fetched.includes('GI-04-alt-ids.png'))
  const second=await digest()
  assert.notEqual(original,second)
  await page.waitForTimeout(1000)
  assert.equal(await digest(),second)
  console.log('matching altered mask',fetched)
  let held
  const block=new Promise(res=>held=res)
  let intercepted=false
  await page.route('**/GI-09-hd.avif',async route=>{intercepted=true;await block;await route.abort()})
  await page.goto(url+'#GI-09')
  await page.locator('.slide>canvas[data-quality=fine][data-topic=GI-09]').first().waitFor()
  held()
  assert.equal(intercepted,true)
  assert.deepEqual(errors,[])
  console.log('local fallback completed when HD request held')
}finally{release();await close()}
