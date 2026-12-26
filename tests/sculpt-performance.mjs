// Observe completed canvas submissions, including independent worker replies.
// This is a browser timing measurement, not a hardware display FPS counter.
import {localSite} from './localSite.mjs'
const {page,url,close}=await localSite()
try{
  await page.setViewportSize({width:1440,height:900})
  for(const path of process.argv.length>2?process.argv.slice(2):['model/GU-01','volume/L-06']){
    await page.goto(url+'#'+path)
    const anatomy=path.startsWith('anatomy/')
    const selector=anatomy?'.ha-viewport .ha-render[data-model="'+path.slice(8)+'"] canvas':'.micro-stage canvas'
    const canvas=page.locator(selector+'[data-quality=fine]')
    await canvas.waitFor()
    const stats=await canvas.evaluate(async el=>{
      const records=[]
      const observer=new MutationObserver(()=>{
        if(el.dataset.quality==='motion')records.push(performance.now())
      })
      observer.observe(el,{attributes:true,attributeFilter:['data-pose']})
      const turn=()=>el.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}))
      const tick=()=>new Promise(requestAnimationFrame)
      for(let i=0;i<20;i++){turn();await tick()}
      records.length=0
      const begin=performance.now()
      for(let i=0;i<98;i++){turn();await tick()}
      const end=performance.now()
      while(el.dataset.quality!=='fine'&&performance.now()-end<10000)await tick()
      observer.disconnect()
      const shown=records.filter(t=>t<=end)
      const gaps=shown.slice(1).map((t,i)=>t-shown[i]).sort((a,b)=>a-b)
      if(gaps.length<2||el.dataset.quality!=='fine')throw new Error('Incomplete orbit')
      return {model:el.dataset.id??el.closest('[data-model]')?.dataset.model,engine:el.dataset.engine,frames:shown.length,inputMs:Math.round(end-begin),
        medianGapMs:+gaps[Math.floor(gaps.length/2)].toFixed(1),p95GapMs:+gaps[Math.floor(.95*gaps.length)].toFixed(1),
        submissionsPerSecond:+(shown.length*1000/(end-begin)).toFixed(1),settledMs:Math.round(performance.now()-end)}
    })
    console.log(stats)
  }
}finally{await close()}
