import {begin,limits} from '../src/studio/optics.ts'
import {colors,deskStore} from '../src/studio/marks.ts'
import {localSite} from './localSite.mjs'
import assert from 'node:assert/strict'
const {page,url,close}=await localSite()
const cdp=await page.context().newCDPSession(page)
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{if(r.status()>=400)errors.push([r.url(),r.status()])})
page.setDefaultTimeout(35000)
const stable=async()=>{
  await page.waitForFunction(()=>document.querySelector('.ps-plate')&&
    !document.querySelector('.ps-plate:not([data-quality=fine])'))
}
const jump=async path=>{
  await page.evaluate(v=>{location.hash=v},path)
  await page.waitForFunction(s=>document.querySelector('.ps-pane')?.dataset.slide===s,path.split('/')[1].split('~')[0])
  await stable()
}
const metrics=async()=>{
  await cdp.send('HeapProfiler.collectGarbage')
  const {usedSize,backingStorageSize}=await cdp.send('Runtime.getHeapUsage')
  const {documents,nodes,jsEventListeners}=await cdp.send('Memory.getDOMCounters')
  return {heapMB:+(usedSize/1e6).toFixed(2),arraysMB:+(backingStorageSize/1e6).toFixed(2),documents,nodes,jsEventListeners,workers:page.workers().length}
}
async function bench(op){
  await stable()
  const stats=await page.locator('.ps-draw').first().evaluate(async (el,op)=>{
    const b=el.getBoundingClientRect()
    const frames=[],x=b.x+b.width*.5,y=b.y+b.height*.5
    const dispatch=(name,ox,oy)=>el.dispatchEvent(new PointerEvent(name,{clientX:x+ox,clientY:y+oy,buttons:1,pointerType:'mouse',pointerId:1,isPrimary:true,bubbles:true,cancelable:true}))
    const saved=el.setPointerCapture
    el.setPointerCapture=()=>{}
    if(op==='drag')dispatch('pointerdown',0,0)
    for(let i=0;i<=72;i++){
      frames.push(await new Promise(requestAnimationFrame))
      const a=Math.sin(Math.PI*i/18)
      if(op==='drag')dispatch('pointermove',a*113,Math.sin(Math.PI*i/9)*43)
      else el.dispatchEvent(new WheelEvent('wheel',{clientX:x,clientY:y,cancelable:true,bubbles:true,deltaY:i%36<18?10:-10,shiftKey:op==='turn'}))
    }
    if(op==='drag')dispatch('pointerup',0,0)
    el.setPointerCapture=saved
    const dt=frames.slice(1).map((t,i)=>t-frames[i]).sort((a,b)=>a-b)
    return {fps:Math.round(72000/(frames.at(-1)-frames[0])),medianMs:+dt[36].toFixed(1),p95Ms:+dt[68].toFixed(1),maxMs:+dt.at(-1).toFixed(1)}
  },op)
  await stable()
  return stats
}
async function marked(count){
  const {x,y}=begin('mucosa'),{w,h}=limits('mucosa')
  const list=Array.from({length:count},(_,n)=>({
    key:'mucosa',type:n%5?'count':'point',id:String(n+1),stroke:colors[n%colors.length],
    path:[{x:Math.max(0,Math.min(w,x+n*83%1699-849)),y:Math.max(0,Math.min(h,y+n*97%1301-650))}],
    label:n%5?'':'관찰 지점 '+(n+1),k:1,angle:0
  }))
  const seed=async route=>{
    await route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>fixture</title>'})
  }
  await page.route(url+'fixture',seed,{times:1})
  await page.goto(url+'fixture')
  await page.evaluate(([key,list])=>localStorage.setItem(key,JSON.stringify(list)),[deskStore+'marks',list])
  await page.goto(url+'#slide/mucosa')
  await stable()
  await page.locator('.ps-dock-head button').nth(2).click()
  await page.locator('.ps-line').first().waitFor()
  assert.ok((await page.locator('.ps-notes .ps-strip strong').first().textContent()).includes('주석 '+count+'개'))
  const rows=await page.locator('.ps-notes .ps-line').count()
  console.log(count,'annotations',JSON.stringify({rows,...await bench('drag')}))
}
try{
  await page.addInitScript(()=>{
    performance.setResourceTimingBufferSize(3000)
    globalThis.stableAt=null
    const obs=new MutationObserver(()=>{
      if(document.querySelector('.ps-plate[data-quality=fine]')){globalThis.stableAt=performance.now();obs.disconnect()}
    })
    obs.observe(document,{subtree:true,attributes:true,attributeFilter:['data-quality']})
  })
  const widths=process.env.WIDTHS?.split(',').map(Number)??[1440,390]
  for(const width of widths){
    await page.goto('about:blank')
    await page.setViewportSize({width,height:width>800?900:844})
    await cdp.send('Network.clearBrowserCache')
    await page.goto(url+'#slide/mucosa',{waitUntil:'domcontentloaded'})
    await stable()
    await page.waitForTimeout(420)
    const start=await page.evaluate(()=>{
      const entries=performance.getEntriesByType('resource')
      const sum=list=>list.reduce((a,r)=>a+r.encodedBodySize,0)
      return {readyMs:Math.round(globalThis.stableAt),requests:entries.length,bytes:sum(entries),modelBytes:sum(entries.filter(t=>/\.vol/.test(t.name))),slides:sum(entries.filter(t=>t.name.includes('/wsi/')))}
    })
    console.log(width,'first view',JSON.stringify(start))
    assert.equal(start.modelBytes,0)
    if(process.env.MARKS==='1'&&width>800&&!process.env.VERIFY_PAGES){
      for(const n of [480,2000])await marked(n)
      continue
    }
    for(const op of ['drag','zoom','turn'])console.log(width,op,JSON.stringify(await bench(op)))
    await jump('slide/mucosa~coad')
    console.log(width,'pair',JSON.stringify(await bench('drag')))
    if(width>800){
      const cycle=async()=>{
        for(const key of ['kidney','wall','thyroid','alveoli','luad','mucosa'])await jump('slide/'+key)
        await page.waitForTimeout(420)
        return await metrics()
      }
      const reports=[await cycle(),await cycle(),await cycle()]
      console.log(width,'switch cycles',JSON.stringify(reports))
      assert.equal(reports.at(-1).workers,0)
    }
  }
  assert.deepEqual(errors,[])
}finally{await close()}
