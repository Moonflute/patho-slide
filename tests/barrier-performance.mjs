// Keep this local so throughput measurements never hammer the live site.
import {localSite} from './localSite.mjs'
import {grids} from '../src/barrier/volumes.ts'
if(process.env.VERIFY_PAGES)throw Error('Use a local build for this benchmark')
const {page,url,close}=await localSite()
const wait=selector=>page.locator(selector).first().waitFor()
const volumes=[]
page.on('response',r=>{if(r.url().includes('.vol'))volumes.push(new URL(r.url()).pathname.split('/').pop())})
try{
  const width=+(process.env.WIDTH||1440),height=+(process.env.HEIGHT||900)
  await page.setViewportSize({width,height})
  console.log(width,height,await page.evaluate(()=>navigator.userAgent))
  await page.goto(url+'#anatomy/barrier')
  await wait('.gb-plane .gb-scale')
  for(const [i,level] of ['loop','wall','slit'].entries()){
    const start=performance.now()
    if(i)await page.locator('.gb-head nav button').nth(i).click()
    await wait('.gb-work[data-level='+level+'] .gb-plane .gb-scale')
    const section=performance.now()
    if(await page.locator('.gb-tabs').isVisible())await page.getByRole('button',{name:'3D 재구성',exact:true}).click()
    await wait('.gb-solid canvas[data-quality=fine]')
    const ready=performance.now()
    const result=await page.evaluate(async()=>{
      const root=document.querySelector('.gb-solid'),canvas=root.querySelector('canvas')
      const rect=root.getBoundingClientRect()
      const next=()=>new Promise(r=>requestAnimationFrame(r))
      // Mouse capture cannot be simulated for synthetic pointers.
      const capture=root.setPointerCapture
      root.setPointerCapture=()=>{}
      function pointer(type,x,y){
        root.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:41,pointerType:'mouse',buttons:type==='pointerup'?0:1,clientX:rect.x+rect.width*.5+x,clientY:rect.y+rect.height*.5+y}))
      }
      const times=[],frames=[],sizes=[]
      pointer('pointerdown',0,0)
      const begin=await next()
      let now=begin,serial=canvas.dataset.serial
      while(now-begin<2800){
        const t=(now-begin)*.001
        pointer('pointermove',Math.sin(2.8*t)*168,Math.sin(5*t)*88)
        const prev=now
        now=await next()
        times.push(now-prev)
        if(canvas.dataset.serial!==serial){
          frames.push(now)
          sizes.push(canvas.width*canvas.height)
          serial=canvas.dataset.serial
        }
      }
      pointer('pointerup',0,0)
      while(canvas.dataset.quality!=='fine'&&performance.now()-now<10000)await next()
      root.setPointerCapture=capture
      const pct=(a,p=.95)=>a.length?Math.round(a.toSorted((a,b)=>a-b)[Math.floor(a.length*p)]):null
      const rate=n=>+(1000*n/(now-begin)).toFixed(1)
      const intervals=frames.slice(1).map((t,i)=>t-frames[i])
      return {mainHz:rate(times.length),mainP95:pct(times),previewHz:rate(frames.length),previewP95:pct(intervals),pixels:pct(sizes,.5),
        toFine:Math.round(performance.now()-now),final:[canvas.width,canvas.height,canvas.dataset.quality]}
    })
    console.log(JSON.stringify({level,bytes:grids[level].bytes,local2D:i?Math.round(section-start):null,
      toInitialFine:Math.round(ready-section),...result}))
    if(i!==2&&await page.locator('.gb-tabs').isVisible())await page.getByRole('button',{name:'2D 단면',exact:true}).click()
  }
  console.log('Requested volumes',volumes)
}finally{await close()}
