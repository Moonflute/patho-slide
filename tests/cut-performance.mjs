// npm run bench:cut. Observe painted buffers, not pointer frequency. A queued
// preview flag can precede the visible ray-cast frame by several frames.
import {localSite} from './localSite.mjs'
import assert from 'node:assert/strict'
if(process.env.VERIFY_PAGES)throw Error('Use a local production build for measurements')
const {page,url,close}=await localSite()
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
await page.addInitScript(()=>{
  const log=window.framesDrawn=[]
  const put=CanvasRenderingContext2D.prototype.putImageData
  CanvasRenderingContext2D.prototype.putImageData=function(...args){
    const result=put.apply(this,args)
    if(this.canvas.isConnected){
      log.push({t:performance.now(),w:this.canvas.width,kind:this.canvas.closest('.ct-volume')?'model':'slide'})
    }
    return result
  }
})
try{
  for(const [width,height] of [[1440,900],[390,844]]){
    await page.setViewportSize({width,height})
    for(const id of (process.env.TOPICS||'GI-01 GU-01 TH-03').split(' ')){
      await page.goto('about:blank')
      await page.goto(url+'#cut/'+id,{waitUntil:'domcontentloaded'})
      await page.locator('.ct-surface[data-state=linked]').waitFor()
      await page.waitForFunction(()=>document.querySelectorAll('.ct-desk canvas[data-quality=fine]').length===2)
      const data=await page.evaluate(()=>{
        const time=()=>performance.now()
        const first=type=>Math.round(window.framesDrawn.find(x=>x.kind===type)?.t??0)
        const firstModel=first('model'),both=Math.round(time())
        const stats=(list,delta=false)=>{
          const ns=delta?list.slice(1).map((v,i)=>v-list[i]):list
          ns.sort((a,b)=>a-b)
          return {n:ns.length,p50:Math.round(ns[Math.floor(ns.length*.5)]),p90:Math.round(ns[Math.ceil(ns.length*.90)-1]),max:Math.round(ns.at(-1))}
        }
        let raf,ticks,start,end
        window.track=()=>{
          ticks=[]
          function tick(){
            ticks.push(time())
            raf=requestAnimationFrame(tick)
          }
          start=time()
          tick()
        }
        window.release=()=>{
          end=time()
          cancelAnimationFrame(raf)
        }
        window.read=()=>{
          const frames=window.framesDrawn.filter(x=>x.t>=start&&x.t<=end)
          return {raf:stats(ticks,true),model:stats(frames.filter(x=>x.kind==='model').map(x=>x.t),true),settle:Math.round(time()-end)}
        }
        return {firstModel,both}
      })
      for(const [key,el] of [['rotation','.ct-volume'],['pan','.ct-scope']]){
        await page.waitForTimeout(250)
        const {x,y,width:w,height:h}=await page.locator(el).boundingBox()
        await page.mouse.move(x+w*.44,y+h*.48)
        await page.mouse.down()
        await page.evaluate(()=>window.track())
        await page.mouse.move(x+w*.66,y+h*.56,{steps:40})
        await page.mouse.up()
        await page.evaluate(()=>window.release())
        await page.waitForFunction(()=>document.querySelectorAll('.ct-desk canvas[data-quality=fine]').length===2&&document.querySelector('.ct-surface[data-state=linked]'))
        data[key]=await page.evaluate(()=>window.read())
      }
      if(process.env.CUSTOM){
        for(const [key,selector,action] of [['oblique','.ct-presets button:nth-child(2)','click'],['stain','select[aria-label="모의 염색"]','PAS']]){
          data[key]=await page.evaluate(async({selector,action})=>{
            const start=performance.now(),target=document.querySelector(selector)
            if(action==='click')target.click()
            else{target.value=action;target.dispatchEvent(new Event('change',{bubbles:true}))}
            const step=()=>new Promise(r=>requestAnimationFrame(r))
            const done=()=>document.querySelectorAll('.ct-desk canvas[data-quality=fine]').length===2&&document.querySelector('.ct-surface[data-state=linked]')
            await step()
            while(!done()&&performance.now()-start<15000)await step()
            const fresh=window.framesDrawn.filter(f=>f.t>=start)
            return {volume:Math.round(fresh.find(f=>f.kind==='model')?.t-start),slide:Math.round(fresh.find(f=>f.kind==='slide')?.t-start),both:Math.round(performance.now()-start)}
          },{selector,action})
          assert.ok(data[key].both<14999&&data[key].slide>=0)
        }
      }
      console.log(JSON.stringify({id,width,...data}))
      assert.ok(data.rotation.model.n>=1)
      assert.ok(data.pan.settle<14999&&data.rotation.settle<14999)
    }
  }
  assert.deepEqual(errors,[])
}finally{await close()}
