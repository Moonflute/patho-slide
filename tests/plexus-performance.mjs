// npm run bench:plexus. Use a local build without simultaneous test suites.
// Browser frame cadence, actual 3D updates and worker time are different
// quantities. Keep all three and the delay after releasing the controls.
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {localSite} from './localSite.mjs'
if(process.env.VERIFY_PAGES)throw Error('Local performance test only')
const {page,url,close}=await localSite()
const cdp=await page.context().newCDPSession(page)
const base=url+'#anatomy/plexus/'
const fine=()=>page.waitForSelector('.px-space canvas[data-quality=fine]')
const native=()=>page.waitForSelector('.px-optical canvas[data-source=native]')
const wait=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
const round=v=>Math.round(v*10)/10
function stats(a){
  if(!a.length)return {n:0}
  a.sort((x,y)=>x-y)
  return {n:a.length,median:round(a[Math.floor(a.length/2)]),p90:round(a[Math.ceil(.9*a.length)-1]),max:round(a.at(-1))}
}
// Performance entries in window do not include requests by the volume worker.
const assets=new Map()
page.on('response',response=>{
  if(response.ok()&&response.url().includes('/specimens/plexus/'))assets.set(response.url(),statSync((process.env.TEST_ROOT||'dist')+'/'+response.url().slice(url.length)).size)
})
async function cold(id,small){
  await page.goto('about:blank')
  await cdp.send('Network.clearBrowserCache')
  assets.clear()
  await page.goto(base+id,{waitUntil:'domcontentloaded'})
  await native()
  const times=await page.evaluate(()=>window.plexusTiming)
  if(small)await page.locator('.px-small-switch button').nth(1).click()
  await fine()
  await wait()
  const scans=[...assets].map(([url,len])=>({url,len}))
  const loads=scans.filter(f=>f.url.endsWith('.vol'))
  const result={small,...await page.evaluate(()=>window.plexusTiming),
    bytes:scans.reduce((total,f)=>total+f.len,0),
    gridCount:loads.length,gridByteCount:loads.reduce((total,f)=>total+f.len,0)}
  for(const item of loads)assert.ok(item.len,item.url)
  if(small)assert.equal(times.render,undefined)
  assert.equal(result.gridCount,2)
  assert.ok(result.full>=result.render&&result.native>=result.grid,JSON.stringify(result))
  return result
}
async function spin(){
  await fine()
  const sample=await page.evaluate(async()=>{
    const root=document.querySelector('.px-space'),canvas=root.querySelector('canvas')
    const trigger=document.querySelector('[title="자동 회전 시작"]')
    const start=performance.now(),ft=[],updated=[],work=[]
    let stamp=canvas.dataset.seq
    trigger.click()
    while(performance.now()-start<2100){
      await new Promise(requestAnimationFrame)
      const t=performance.now()-start
      ft.push(t)
      if(canvas.dataset.seq!==stamp){
        updated.push(t)
        stamp=canvas.dataset.seq
        work.push(+canvas.dataset.ms)
      }
    }
    const end=performance.now()
    trigger.click()
    return {elapsed:end-start,ft,updated,work,end}
  })
  await fine()
  const size=await page.evaluate(()=>{
    const c=document.querySelector('.px-space canvas')
    return [performance.now(),c.width,c.height,+c.dataset.ms]
  })
  const rate=values=>round(values.length*1000/sample.elapsed)
  const gaps=a=>stats(a.slice(1).map((x,i)=>x-a[i]))
  assert.ok(sample.updated.length>3)
  return {browserFPS:rate(sample.ft),volumeFPS:rate(sample.updated),browserGap:gaps(sample.ft),
    volumeGap:gaps(sample.updated),workerMS:stats(sample.work),settleMS:round(size[0]-sample.end),final:size.slice(1)}
}
async function scrub(){
  return page.evaluate(async()=>{
    const el=document.querySelector('.px-step input[type=range]')
    const image=document.querySelector('.px-optical canvas')
    const renderer=document.querySelector('.px-space canvas')
    const input=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set
    const stamp=renderer?.dataset.seq
    const begin=performance.now()
    let prev=-1,count=0,late=0,max=0
    const range=Number(el.max)+1
    while(performance.now()-begin<1440){
      const t=await new Promise(requestAnimationFrame)
      if(prev>=0){
        if(t-prev>50)late++
        max=Math.max(max,t-prev)
      }
      prev=t
      const n=(count++*3)%range
      input.call(el,n)
      el.dispatchEvent(new Event('input',{bubbles:true}))
      if(+image.dataset.slice!==n)throw Error('stale optical section')
    }
    if(stamp!==renderer?.dataset.seq)throw Error('Redundant 3D work')
    const duration=performance.now()-begin
    return {slices:count,perSecond:Math.round(count*10000/duration)/10,over50ms:late,max:Math.round(max)}
  })
}
try{
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await cdp.send('Network.enable')
  if(/^\d+,\d+$/.test(process.env.NETWORK)){
    const [latency,rate]=process.env.NETWORK.split(',').map(Number)
    await cdp.send('Network.emulateNetworkConditions',{offline:false,latency,downloadThroughput:rate,uploadThroughput:rate})
  }
  await page.addInitScript(()=>{
    const t=window.plexusTiming={}
    window.addEventListener('click',e=>{
      if(e.target.closest('.px-small-switch button'))t.pressed=Math.round(performance.now())
    },true)
    new MutationObserver(()=>{
      const grid=document.querySelector('.px-optical canvas[data-source]')
      const model=document.querySelector('.px-space canvas[data-quality]')
      const now=Math.round(performance.now())
      if(grid)t.grid??=now
      if(grid?.dataset.source==='native')t.native??=now
      if(model)t.render??=now
      if(model?.dataset.quality==='fine')t.full??=now
    }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-quality','data-source']})
  })
  for(const width of (process.env.WIDTHS||'1440 390').split(' ').map(Number)){
    const small=width<=875,height=small?844:900
    await page.setViewportSize({width,height})
    for(const id of (process.env.SPECIMENS||'donor margin transition distal').split(' ')){
      const coldLoad=await cold(id,small)
      const rotate=await spin()
      if(small)await page.locator('.px-small-switch button').first().click()
      await native()
      const depth=await scrub()
      console.log(JSON.stringify({width,id,coldLoad,rotate,depth}))
    }
  }
  assert.deepEqual(errors,[])
}finally{await close()}
