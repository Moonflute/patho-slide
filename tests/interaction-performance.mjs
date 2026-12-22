import {localSite} from './localSite.mjs'
const {page,url,close}=await localSite(process.argv[2])
try{
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:width===1440?900:844})
    await page.goto('about:blank')
    await page.goto(url+'#GI-05')
    await page.locator('.slide>canvas[data-quality=fine]').waitFor({timeout:60000})
    await page.locator('.model canvas[data-quality=fine]').waitFor({timeout:60000})
    await page.waitForTimeout(660)
    const stats=await page.locator('.slide>canvas').evaluate(async canvas=>{
      const frames=[]
      const rect=canvas.getBoundingClientRect()
      for(let i=0;i<=72;i++){
        frames.push(await new Promise(requestAnimationFrame))
        if(i%18===0){
          canvas.dispatchEvent(new WheelEvent('wheel',{deltaY:i%36===0?-100:100,clientX:rect.left+rect.width/2,clientY:rect.top+rect.height/2,bubbles:true,cancelable:true}))
        }else{
          canvas.dispatchEvent(new KeyboardEvent('keydown',{key:i%18<9?'ArrowLeft':'ArrowRight',bubbles:true,cancelable:true}))
        }
      }
      const times=frames.slice(1).map((t,i)=>t-frames[i]).sort((a,b)=>a-b)
      return {fps:Math.round(72000/(frames.at(-1)-frames[0])),medianMs:Math.round(times[36]),p95Ms:Math.round(times[68])}
    })
    console.log(width,stats)
    await page.locator('.slide>canvas[data-quality=fine]').waitFor({timeout:60000})
  }
}finally{await close()}
