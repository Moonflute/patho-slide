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
      const button=Array.from(document.querySelectorAll('.organ-tabs button')).find(b=>b.textContent===label)
      button.click()
      const el=document.querySelector('.slide>canvas')
      return {quality:el.dataset.quality,topic:el.dataset.topic,
        sample:Array.from(el.getContext('2d').getImageData(el.width/2,el.height/2,4,4).data)}
    },label)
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
}finally{release();await close()}
