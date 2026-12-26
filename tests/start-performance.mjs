import {localSite} from './localSite.mjs'
import assert from 'node:assert/strict'
if(process.env.VERIFY_PAGES)throw Error('Use a local build')
const {page,url,close}=await localSite()
const cdp=await page.context().newCDPSession(page)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{if(r.status()>=400)errors.push(r.url())})
page.on('console',m=>{if(m.type()==='warning')console.log(m.text().slice(0,78))})
try{
  page.setDefaultTimeout(34000)
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:115,downloadThroughput:1.0e6,uploadThroughput:3e5,connectionType:'cellular4g'})
  await page.addInitScript(()=>{
    window.homeReady=0
    const event=new MutationObserver(()=>{
      if(!document.querySelector('.sh-task'))return
      window.homeReady=performance.now()
      event.disconnect()
    })
    event.observe(document,{subtree:true,childList:true})
  })
  // Disable only the preload on alternating trials. The JS, CSS, server,
  // images, simulated link and browser remain unchanged for both modes.
  const html=await (await page.request.get(url)).text()
  const plain=html.replace(/<script>if\(!location\.hash[\s\S]+?<\/script>/,'')
  assert.notEqual(plain,html)
  let preload=false
  await page.route(url,r=>r.fulfill({contentType:'text/html',body:preload?html:plain}))
  const samples=[[],[]]
  for(let r=-2;r<12;r++){
    preload=[false,true,true,false][(r+4)%4]
    await page.goto('about:blank')
    await cdp.send('Network.clearBrowserCache')
    await page.goto(url)
    await page.waitForSelector('.sh-primary')
    const info=await page.evaluate(async()=>{
      await document.fonts.ready
      await Promise.all([...document.images].map(img=>img.decode()))
      const list=performance.getEntriesByType('resource')
      const resources=list.filter(e=>e.name.includes('Start-'))
      return {ms:Math.round(window.homeReady),cover:Math.round(performance.now()),js:Math.round(resources[0]?.startTime),css:Math.round(resources[1]?.startTime),
        kb:Math.round(list.reduce((a,v)=>a+v.encodedBodySize,0)/1024),starts:resources.length}
    })
    if(r>=0)samples[Number(preload)].push(info)
    console.log(preload?'preloaded':'on demand',r,JSON.stringify(info))
    assert.equal(info.starts,2)
  }
  for(const [i,data] of samples.entries()){
    const mid=k=>{
      const list=data.map(d=>d[k]).sort((a,b)=>a-b)
      return (list[2]+list[3])/2
    }
    console.log(i?'preloaded':'on demand','medians (ms)',{js:mid('js'),ms:mid('ms'),cover:mid('cover')})
  }
  await page.unroute(url)
  await page.goto('about:blank')
  await page.goto(url+'#slide/mucosa')
  await page.waitForSelector('.ps-plate')
  assert.ok(!await page.evaluate(()=>performance.getEntriesByType('resource').some(f=>f.name.includes('/Start-'))))
  assert.deepEqual(errors,[])
}finally{await close()}
