// Measure first opening and time to the final surface following a keyboard
// rotation. Includes debounce, worker time, transfer and the next browser tick.
// Do not run concurrently with other performance or browser tests.
import {localSite} from './localSite.mjs'
const {page,url,close}=await localSite()
const models=process.argv.length>2?process.argv.slice(2):['brain','heart','lung-ct','kidney','eye']
try{
  await page.setViewportSize({width:1440,height:900})
  for(const id of models){
    await page.goto('about:blank')
    const now=Date.now()
    await page.goto(url+'#anatomy/'+id)
    const selector='.ha-viewport .ha-render[data-model="'+id+'"] canvas'
    await page.locator(selector+'[data-quality]').waitFor()
    const first=Date.now()-now
    const canvas=page.locator(selector+'[data-quality=fine]')
    await canvas.waitFor()
    const open=Date.now()-now
    const report=await canvas.evaluate(async el=>{
      const tick=()=>new Promise(requestAnimationFrame)
      const turn=()=>el.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true,cancelable:true}))
      const samples=[]
      for(let i=0;i<7;i++){
        const previous=el.dataset.pose
        for(let j=0;j<(i?9:25);j++){turn();await tick()}
        const end=performance.now()
        while(el.dataset.quality!=='fine'||el.dataset.pose===previous){
          if(performance.now()-end>10000)throw Error('Refinement timeout')
          await tick()
        }
        samples.push(Math.round(performance.now()-end))
      }
      const {engine,kernel,bands}=el.dataset
      return {engine,kernel,bands,samples,median:[...samples].sort((a,b)=>a-b)[3]}
    })
    console.log(JSON.stringify({id,first,open,...report}))
  }
}finally{await close()}
