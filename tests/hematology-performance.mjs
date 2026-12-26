// Timings are empirical. Count only distinct poses actually presented, not
// animation callbacks, and wait for the final sharp view after the gesture.
import {localSite} from './localSite.mjs'
import assert from 'node:assert/strict'

const {page,url,close}=await localSite()
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{if(!r.ok())errors.push([r.status(),r.url()])})
const cdp=await page.context().newCDPSession(page)
const modes=[
  ['blood/neutrophil/model','.bf-render canvas','turn'],
  ['blood/eosinophil/section/z/0/0','.bf-render canvas','cut'],
  ['blood/neutrophil/1/vs/monocyte/2','.bf-original','pair'],
  ['marrow','.mr-negative','field']
]
try{
  await page.addInitScript(()=>{
    window.stamps={}
    const watch=new MutationObserver(records=>{
      for(const {target:el} of records){
        const name=el.dataset?.quality||el.dataset?.state
        if(name&&!(name in window.stamps))window.stamps[name]=Math.round(performance.now())
      }
    })
    watch.observe(document,{attributes:true,subtree:true,attributeFilter:['data-quality','data-state']})
  })
  const widths=process.env.WIDTHS?.split(',').map(Number)??[1440,390]
  for(const width of widths){
    await page.setViewportSize({width,height:width>800?900:844})
    for(const [path,selector,op] of modes){
      await page.goto('about:blank')
      await cdp.send('Network.clearBrowserCache')
      await page.goto(url+'#'+path,{waitUntil:'domcontentloaded'})
      const expect={turn:'canvas[data-quality=fine]',cut:'.paper canvas[data-quality=fine]',pair:'.bf-original img[data-state=ok]',field:'.mr-negative[data-state=ready]'}[op]
      await page.locator(expect).last().waitFor()
      if(op==='field')await page.getByRole('button',{name:'주석 표시'}).click()
      await page.waitForTimeout(360)
      const stats=await page.locator(selector).first().evaluate(async(el,op)=>{
        const times=[],tick=()=>new Promise(requestAnimationFrame)
        const entries=performance.getEntriesByType('resource')
        const start=window.stamps.fine??window.stamps.ready??window.stamps.ok
        const bytes=entries.reduce((n,r)=>n+r.encodedBodySize,0)
        const foreign=entries.filter(e=>/\/wsi\/|\.vol$|\.webm$/.test(e.name)).length
        const surface=op==='pair'?el.closest('.bf-window'):op==='field'?el.closest('.mr-field'):el
        const rect=surface.getBoundingClientRect(),clientX=rect.x+rect.width*.59,clientY=rect.y+rect.height*.41
        const slider=document.querySelector('input[aria-label="세포 절단 깊이"]')
        const partner=document.querySelector('.paper canvas')
        const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set
        let last='',mismatch=0
        const attr=op==='turn'?'data-pose':op==='cut'?'data-plane':'style'
        const obs=new MutationObserver(()=>{
          const v=el.getAttribute(attr)
          if(v&&v!==last){
            last=v
            times.push(performance.now())
            if(partner&&partner.dataset.plane!==v)mismatch++
          }
        })
        obs.observe(el,{attributes:true,attributeFilter:[attr]})
        function drive(i){
          if(op==='turn')el.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}))
          else if(op==='cut'){
            set.call(slider,String(-45+2*(i%46)))
            slider.dispatchEvent(new Event('input',{bubbles:true}))
          }else surface.dispatchEvent(new WheelEvent('wheel',{clientX,clientY,deltaY:i%48<24?-29:29,shiftKey:op==='field'&&i>=48,cancelable:true,bubbles:true}))
        }
        for(let i=0;i<20;i++){drive(i);await tick()}
        times.length=0
        const t0=performance.now()
        for(let i=0;i<96;i++){drive(i);await tick()}
        const stop=performance.now()
        if(op==='cut'||op==='turn'){
          while((el.dataset.quality!=='fine'||(partner&&partner.dataset.quality!=='fine'))&&performance.now()-stop<5000)await tick()
          if(el.dataset.quality!=='fine')throw Error('No final rendering')
        }else await tick()
        const shown=times.filter(v=>v<=stop)
        obs.disconnect()
        const gaps=shown.slice(1).map((t,i)=>t-shown[i]).sort((a,b)=>a-b)
        const p95Ms=+gaps[Math.floor(.95*(gaps.length-1))]?.toFixed(1)
        return {start,bytes,foreign,shown:shown.length,fps:+(shown.length*1000/(stop-t0)).toFixed(1),p95Ms,
          settledMs:Math.round(performance.now()-stop),mismatch}
      },op)
      console.log(width,op,JSON.stringify(stats))
      assert.ok(stats.shown>1&&Number.isFinite(stats.start))
      assert.equal(stats.foreign,0)
      assert.equal(stats.mismatch,0)
    }
  }
  assert.deepEqual(errors,[])
}finally{await close()}
