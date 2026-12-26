// Local Chromium. Count changed transforms at paint boundaries rather than
// event deliveries. No microphone, user data or connections to live images.
import {localSite} from './localSite.mjs'
import assert from 'node:assert/strict'
if(process.env.VERIFY_PAGES)throw Error('Run against a local build')
const {page,url,close}=await localSite()
const width=+(process.env.WIDTH||1440),height=+(process.env.HEIGHT||900)
const where=page.locator('.dx-field')
try{
  await page.setViewportSize({width,height})
  console.log(width,height,await page.evaluate(()=>navigator.userAgent))
  for(const id of ['sampling','branching','interstitium']){
    const start=performance.now()
    await page.goto(url+'#atlas/cases/'+id,{waitUntil:'domcontentloaded'})
    await page.locator('.dx-pane .dx-field[data-state=ready]').nth(1).waitFor()
    const ready=Math.round(performance.now()-start)
    await page.evaluate(()=>document.fonts.ready)
    await page.getByRole('button',{name:'확대 연동'}).click()
    await page.getByRole('button',{name:'예시 위치'}).click()
    await where.first().scrollIntoViewIfNeeded()
    const info=await page.evaluate(async()=>{
      const root=document.querySelector('.dx-field')
      const display=root.querySelector('img').closest('.dx-tiles')||root.querySelector('img')
      const next=()=>new Promise(r=>requestAnimationFrame(r))
      const rect=root.getBoundingClientRect()
      const xy=(x,y)=>({clientX:rect.x+rect.width*.5+x,clientY:rect.y+rect.height*.5+y})
      const capture=root.setPointerCapture
      root.setPointerCapture=()=>{}
      const wheel=(x,y,dy)=>root.dispatchEvent(new WheelEvent('wheel',{...xy(x,y),deltaY:dy,bubbles:true,cancelable:true}))
      const pointer=(type,x,y)=>root.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerType:'mouse',pointerId:13,buttons:type==='pointerup'?0:1,...xy(x,y)}))
      const run=async action=>{
        const times=[],changes=[]
        const start=await next()
        let now=start,old=display.style.transform
        while(now-start<2300){
          action((now-start)*.001)
          const prev=now
          now=await next()
          times.push(now-prev)
          if(old!==display.style.transform){
            changes.push(now)
            old=display.style.transform
          }
        }
        const p95=a=>Math.round(a.toSorted((a,b)=>a-b)[Math.floor(a.length*.95)])
        const changed=changes.slice(1).map((x,i)=>x-changes[i])
        const rate=n=>+(1000*n/(now-start)).toFixed(1)
        return {Hz:rate(times.length),p95:p95(times),viewHz:rate(changes.length),p95Change:p95(changed)}
      }
      wheel(0,0,-300);await next();wheel(0,0,-250);await next();await next()
      pointer('pointerdown',0,0)
      const drag=await run(t=>pointer('pointermove',94*Math.sin(t*6),52*Math.sin(t*4)))
      pointer('pointerup',0,0)
      root.setPointerCapture=capture
      const zoom=await run(t=>wheel(0,0,19*Math.cos(5*t)))
      const sources=[...document.querySelectorAll('.dx-pane img')].map(im=>im.src)
      const entries=performance.getEntriesByType('resource')
      const media=entries.filter(e=>sources.includes(e.name))
      return {drag,zoom,requests:media.length,bytes:media.reduce((s,e)=>s+e.encodedBodySize,0),
        volumes:entries.filter(e=>e.name.endsWith('.vol')).length}
    })
    assert.ok(info.drag.viewHz>0&&info.zoom.viewHz>0)
    assert.equal(info.volumes,0)
    if(id==='sampling')assert.equal(info.requests,2)
    console.log(id,{ready,...info})
  }
}finally{await close()}
