// Compare the path from entering a URL to the first usable controls. A
// fresh navigation and cache reset precede every sample. Network shaping is
// on the local Chromium target. The local HTTP server does not compress JS.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {gzipSync} from 'node:zlib'
import {localSite} from './localSite.mjs'
if(process.env.VERIFY_PAGES)throw Error('Local comparison only')
const baseline=process.env.COMPARE_ROOT
const modes=process.env.MODES??(baseline?'rbbrbrrb':'bbbb')
assert.match(modes,baseline?/^[rb]+$/:/^b+$/)
let root=process.env.TEST_ROOT||'dist'
const {page,url,close}=await localSite(()=>root)
const records={},errors=[]
const width=+(process.env.WIDTH||1440)
const [latency,rate]=(process.env.MENU_NETWORK||'65,2500000').split(',').map(Number)
const routes=process.env.PAGES?.split(',')??['home','slides','pairs','models','stain','hem','mol','search']
const modeNames={b:'current',r:'reference'}
const median=arr=>{
  const sorted=arr.toSorted((a,b)=>a-b),i=sorted.length>>1
  return sorted.length%2?sorted[i]:(sorted[i]+sorted[i-1])/2
}
try{
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(!r.ok())errors.push([r.url(),r.status()])})
  await page.setViewportSize({width,height:width<720?844:900})
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions',{offline:false,latency,downloadThroughput:rate,uploadThroughput:rate})
  await page.addInitScript(()=>{
    let timer=0
    function check(){
      if(document.querySelector('.sh-task,.sh-item,.rc-entry,.cp-table,.ix-book,.ha-grid,.su-pagebar,.dp-row')){
        window.initial=performance.now()
        if(document.querySelector('.sh-item,.rc-entry,.cp-table,.ix-book,.ha-grid,.su-pagebar,.dp-row'))window.loaded=window.initial
        return
      }
      if(++timer<1800)requestAnimationFrame(check)
    }
    requestAnimationFrame(check)
  })
  console.log('Chromium',page.context().browser().version(),{width,latency,rate,modes})
  for(const mode of modes)for(const name of routes){
    await page.goto('about:blank')
    root=mode==='r'?baseline:process.env.TEST_ROOT||'dist'
    const find=name==='search'
    await cdp.send('Network.clearBrowserCache')
    const route=name==='home'||find?'':name==='atlas'||name.startsWith('anatomy/')?name:'start/'+name
    await page.goto(url+(route?'#'+route:''),{waitUntil:'domcontentloaded'})
    await page.waitForFunction(()=>window.initial>0)
    if(find){
      await page.evaluate(async()=>{
        const input=document.querySelector('.sh-search input')
        const begin=performance.now()
        window.searchStart=begin
        input.focus()
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(input,'HER2')
        input.dispatchEvent(new Event('input',{bubbles:true}))
        while(!document.querySelector('.sh-item')){
          if(performance.now()-begin>30000)throw Error('Search results timeout')
          await new Promise(resolve=>requestAnimationFrame(resolve))
        }
        window.loaded=performance.now()-begin
      })
    }
    const result=await page.evaluate(async()=>{
      await document.fonts.ready
      const parts=performance.getEntriesByType('resource').filter(r=>/\/assets\/[^/]+\.(css|js)$/.test(r.name))
      const scripts=parts.map(f=>[f.name.split('/patho-slide/').at(-1),f.encodedBodySize])
      const searchFiles=parts.filter(f=>f.startTime>=window.searchStart).length
      return {scripts,searchFiles,ms:Math.round(window.loaded??window.initial),media:performance.getEntriesByType('resource').filter(r=>/\/wsi\/|\.vol$|\.wasm$/.test(r.name)).length}
    })
    let raw=0,gzip=0
    for(const [name,n] of result.scripts){
      assert.ok(/^assets\/[\w.-]+$/.test(name))
      const file=readFileSync(resolve(root,name))
      assert.equal(file.length,n,name)
      raw+=n;gzip+=gzipSync(file).length
    }
    const row={files:result.scripts.length,raw,gzip,ms:result.ms}
    if(find){
      row.searchFiles=result.searchFiles
      // On HTTP/1.1 one focus event should fit in the first six slots.
      if(mode==='b')assert.ok(row.searchFiles<=6,JSON.stringify(row))
    }
    assert.equal(result.media,0)
    const key=name+' '+modeNames[mode]
    const log=records[key]??=[]
    log.push(row)
    console.log('sample',key,JSON.stringify(row))
  }
  for(const [key,rows] of Object.entries(records)){
    const result=Object.fromEntries(Object.keys(rows[0]).map(k=>[k,median(rows.map(r=>r[k]))]))
    console.log(key,JSON.stringify(result))
  }
  assert.deepEqual(errors,[])
}finally{await close()}
