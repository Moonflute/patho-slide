// Compare the whole initial viewport, including fonts and thumbnails.
// Unlike menus-performance.mjs this measures bytes at rest, not latency.
import assert from 'node:assert/strict'
import {localSite} from './localSite.mjs'
if(process.env.VERIFY_PAGES)throw Error('Use local builds for byte counts')
const compare=process.env.COMPARE_ROOT
let root=process.env.TEST_ROOT||'dist'
const {page,url,close}=await localSite(()=>root)
const routes=['start','start/topic/kidney','atlas','atlas/read/ccrcc','anatomy/list','start/digital','start/slides']
const errors=[]
page.on('response',r=>{if(!r.ok())errors.push([r.status(),r.url()])})
page.on('pageerror',e=>errors.push(e.message))
try{
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.setCacheDisabled',{cacheDisabled:true})
  console.log('Chromium',page.context().browser().version(),page.viewportSize())
  for(const route of routes){
    const row={route}
    for(const build of compare?['before','after']:['after']){
      root=build==='before'?compare:process.env.TEST_ROOT||'dist'
      const samples=[]
      for(let trial=0;trial<3;trial++){
        await page.goto('about:blank')
        await page.goto(url+'#'+route,{waitUntil:'networkidle'})
        const result=await page.evaluate(()=>{
          const files=performance.getEntriesByType('resource')
          const bytes=files.reduce((n,f)=>n+f.encodedBodySize,0)
          const heavy=files.filter(f=>/\/wsi\/|\.vol$|\.wasm$|\/assets\/(?:engine|review|Review|ReviewBoard|courses|Tours|Practice|Exercise|modelWorker|BloodPage|StainPage|CasePage|MoleculePage|slide|workups|atlasCatalog)-/.test(f.name))
          return {bytes,requests:files.length,heavy:heavy.map(f=>f.name),ready:!!document.querySelector('.site-nav + #ps-page')&&!document.querySelector('.site-missing,.toast[role=alert],.sh-busy,.work-loading')}
        })
        assert.ok(result.bytes>0)
        if(build==='after'){
          assert.ok(result.ready,route)
          const extra=result.heavy.filter(name=>!route.startsWith('atlas/read/')||!name.includes('/wsi/'))
          assert.deepEqual(extra,[],route)
        }
        samples.push({bytes:result.bytes,requests:result.requests})
      }
      row[build]=samples.sort((a,b)=>a.bytes-b.bytes)[1]
    }
    if(row.before)row.changePercent=Math.round((row.after.bytes/row.before.bytes-1)*1000)/10
    console.log(JSON.stringify(row))
  }
  assert.deepEqual(errors,[])
}finally{await close()}
