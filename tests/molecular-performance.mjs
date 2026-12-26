// Count new 3D poses submitted by the renderer, rather than RAF callbacks.
import assert from 'node:assert/strict'
import {localSite} from './localSite.mjs'
const {page,url,close}=await localSite()
const issues=[]
page.on('pageerror',e=>issues.push(e.message))
try{
  for(const width of (process.env.WIDTHS||'1440,390').split(',').map(Number)){
    await page.setViewportSize({width,height:width<650?844:900})
    for(const [path,space] of [['1N8Z',false],['3INM/atoms/3',false],['4OBE/compare/2',false],['3NJP/atoms/2',true]]){
      await page.goto(url+'#atlas/mol/'+path)
      const target=page.locator('.rb-stage canvas[data-quality=fine]').first()
      await target.waitFor()
      if(space){
        await page.getByRole('combobox',{name:'표시 범위'}).selectOption('shell')
        await page.getByRole('combobox',{name:'원자 표현'}).selectOption('space')
      }
      await page.waitForTimeout(420)
      const result=await target.evaluate(async el=>{
        const tick=()=>new Promise(requestAnimationFrame)
        const times=[]
        const watch=new MutationObserver(()=>{if(el.dataset.quality==='motion')times.push(performance.now())})
        watch.observe(el,{attributes:true,attributeFilter:['data-pose']})
        const turn=()=>el.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',cancelable:true,bubbles:true}))
        for(let i=0;i<20;i++){turn();await tick()}
        times.length=0
        const start=performance.now()
        let mismatch=0
        for(let i=0;i<120;i++){
          turn()
          await tick()
          const canvases=document.querySelectorAll('.ma-two canvas')
          if(canvases.length===2&&canvases[0].dataset.pose!==canvases[1].dataset.pose)mismatch++
        }
        const stop=performance.now()
        while(el.dataset.quality!=='fine'&&performance.now()-stop<4000)await tick()
        const lag=Math.round(performance.now()-stop)
        const shown=times.filter(t=>t<=stop)
        const gaps=shown.slice(1).map((t,i)=>t-shown[i]).sort((a,b)=>a-b)
        const centile=f=>+gaps[Math.floor((gaps.length-1)*f)].toFixed(1)
        watch.disconnect()
        if(el.dataset.quality!=='fine'||shown.length<2)throw Error('No precise frame')
        return {shown:shown.length,perSecond:+(shown.length*1000/(stop-start)).toFixed(1),
          medianMs:centile(.5),p95Ms:centile(.95),settledMs:lag,mismatch}
      })
      assert.equal(result.mismatch,0)
      console.log(width,path,space?'space':'default',JSON.stringify(result))
    }
  }
  assert.deepEqual(issues,[])
}finally{await close()}
