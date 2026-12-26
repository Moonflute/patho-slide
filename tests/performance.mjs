// Compare production builds using the same viewport, browser and interactions.
// First response is the first animation frame after the primary slide canvas
// was updated. This measures application latency, not monitor scan-out.
import { localSite } from './localSite.mjs'

const {page,url,close} = await localSite(process.argv[2])
const median = samples => {
  const sorted = samples.toSorted((a,b)=>a-b)
  return (sorted[2]+sorted[3])/2
}
try {
  await page.addInitScript(()=>{
    window.paints=[]
    for(const name of ['putImageData','drawImage']){
      const prototype = CanvasRenderingContext2D.prototype
      const original = prototype[name]
      prototype[name] = function(...args){
        const result = original.apply(this,args)
        if(this.canvas === document.querySelector('.slide canvas')){
          const width = this.canvas.width
          requestAnimationFrame(()=>window.paints.push({time:performance.now(),width}))
        }
        return result
      }
    }
  })
  await page.goto(url+'#GI-01')
  await page.waitForFunction(()=>window.paints.some(p=>p.width>document.querySelector('.slide canvas').clientWidth))
  await page.waitForFunction(()=>document.querySelector('.model canvas')?.width>300)
  await page.waitForTimeout(450)
  console.log('1440 × 900, reduced motion, six samples per interaction, milliseconds')
  console.log('Initial slide update',await page.evaluate(()=>Math.round(window.paints[0].time)))
  for(const mode of ['pan','stain','focus','cut','burst']){
    const samples = await page.evaluate(async mode=>{
      const pause = ms=>new Promise(resolve=>setTimeout(resolve,ms))
      const canvas = document.querySelector('.slide canvas')
      const click = text=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===text).click()
      const key = key=>canvas.dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true}))
      const samples=[]
      for(let i=0;i<6;i++){
        window.paints=[]
        const start=performance.now()
        if(mode==='pan') key(i%2?'ArrowLeft':'ArrowRight')
        if(mode==='burst'){
          for(let j=0;j<12;j++){
            key(j%6<3?'ArrowRight':'ArrowLeft')
            await pause(30)
          }
        }
        if(mode==='stain') click(i%2?'H&E':'PAS')
        if(mode==='cut') click(i%2?'횡단면':'종단면')
        if(mode==='focus'){
          const slider=document.querySelector('input[aria-label="미세 초점"]')
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(slider,i%2?0:50)
          slider.dispatchEvent(new Event('input',{bubbles:true}))
        }
        await pause(350)
        while(true) {
          const last=window.paints.at(-1)
          const ready=canvas.dataset.quality ? canvas.dataset.quality==='fine' : last?.width>canvas.clientWidth
          if (ready && last && performance.now()-last.time>130) break
          if (performance.now()-start>15000) throw new Error(mode+' did not settle')
          await pause(50)
        }
        samples.push({first:Math.round(window.paints[0].time-start),settled:Math.round(window.paints.at(-1).time-start)})
      }
      return samples
    },mode)
    console.log(mode,{first:median(samples.map(x=>x.first)),settled:median(samples.map(x=>x.settled))},samples)
  }
} finally {await close()}
