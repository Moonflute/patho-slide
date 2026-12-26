// Optional exhaustive local smoke check. Exercise the published entry points,
// both render workers, all tissue conditions and their on-screen association.
import {localSite} from './localSite.mjs'
import {patterns} from '../src/atlasCatalog.ts'
import {make,pathFor} from '../src/cut/session.ts'
import assert from 'node:assert/strict'
if(process.env.VERIFY_PAGES)throw Error('Local build only')
const {page,url,close}=await localSite()
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})
page.setDefaultTimeout(30000)
try{
  await page.setViewportSize({width:756,height:481})
  let total=0,failures=0
  const topics=['GI-01',...Object.keys(patterns)]
  for(const topic of topics){
    const variants=topic==='GI-01'?4:2
    for(let variant=0;variant<variants;variant++){
      const path=pathFor(make(topic,variant))
      await page.goto(url+'#'+path,{waitUntil:'domcontentloaded'})
      const desk=page.locator('.ct-desk[data-topic="'+topic+'"][data-variant="'+variant+'"]')
      try{
        await desk.locator('.ct-volume canvas[data-quality=fine]').waitFor()
        await desk.locator('.ct-scope canvas[data-quality=fine]').waitFor()
        await desk.locator('.ct-surface[data-state=linked]').waitFor()
        const sample=await desk.evaluate(node=>{
          function pixels(source){
            const c=document.createElement('canvas')
            c.width=96;c.height=78
            const ctx=c.getContext('2d')
            ctx.drawImage(source,0,0,96,78)
            const a=ctx.getImageData(0,0,96,78).data
            let n=0
            for(let i=0;i<a.length;i+=4)if(a[i+3]>10&&Math.min(a[i],a[i+1],a[i+2])<230)n++
            return n
          }
          return [...node.querySelectorAll('canvas')].map(pixels)
        })
        assert.ok(sample.length===3&&sample.every(v=>v>3),topic+' '+variant+' '+sample)
        total++
      }catch(e){
        failures++
        console.log('Check',topic,variant,e.message.slice(0,210))
      }
    }
    if(total%20===0)console.log(total,'conditions')
  }
  assert.deepEqual(errors,[])
  assert.equal(failures,0)
  assert.equal(total,180)
  console.log('✓',topics.length,'tissues,',total,'conditions with nonempty 3D, cut face and slide')
}finally{await close()}
