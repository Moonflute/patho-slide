// Time actual 2D contour updates, aligned cap submissions, and final paint.
// With a 60 Hz keyboard/pointer sequence the number of displayed slices
// should reflect the available CPU time. Stale work should never queue up.
import {localSite} from './localSite.mjs'
const {page,url,close}=await localSite()
const targets=process.argv.slice(2)
try{
  for(const id of targets.length?targets:['kidney','heart','brain','lung-ct']){
    if(page.url()===url+'#anatomy/'+id)await page.reload()
    else await page.goto(url+'#anatomy/'+id)
    const model=page.locator('.ha-render[data-model="'+id+'"] canvas[data-quality=fine]')
    await model.waitFor()
    if(id==='lung-ct'){
      await page.getByRole('button',{name:'폐 창',exact:true}).click()
      await page.locator('.ha-map[data-ct=true]').waitFor()
    }
    await page.getByRole('button',{name:'3D에 적용'}).click()
    await page.getByRole('button',{name:'앞',exact:true}).click()
    await page.locator('.ha-cap[data-exposed=true]').waitFor()
    const data=await page.evaluate(async()=>{
      const render=document.querySelector('.ha-render>canvas')
      const cap=document.querySelector('.ha-cap')
      const map=document.querySelector('.ha-map canvas')
      const slider=document.querySelector('[aria-label="장기 절단 깊이"]')
      const tick=()=>new Promise(requestAnimationFrame)
      const write=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set
      const seen=new Set(),drawn=new Set(),dropped=[]
      let frames=0,empty=0,wrong=0,longest=0,aligned=0
      const times=[],inputs=[],waits=[]
      let last=performance.now(),lastCut=''
      const mark=new MutationObserver(()=>{
        if(map.dataset.plane===lastCut)return
        lastCut=map.dataset.plane
        waits.push(performance.now()-last)
      })
      mark.observe(map,{attributes:true,attributeFilter:['data-plane']})
      const change=new MutationObserver(()=>{
        frames++
        if(cap.dataset.exposed==='true'&&cap.dataset.pose===render.dataset.pose&&cap.dataset.cut===render.dataset.cut){
          drawn.add(render.dataset.cut);aligned++
        }else dropped.push([render.dataset.cut,map.dataset.plane,cap.dataset.exposed])
      })
      change.observe(render,{attributes:true,attributeFilter:['data-cut']})
      const start=performance.now()
      let previous=start
      for(let i=0;i<120;i++){
        last=performance.now()
        write.call(slider,String((.48-i/125)*Number(slider.max)))
        slider.dispatchEvent(new Event('input',{bubbles:true}))
        inputs.push(performance.now()-last)
        await tick()
        const plane=map.dataset.plane
        if(plane)seen.add(plane)
        else empty++
        if(cap.dataset.exposed==='true'&&(cap.dataset.pose!==render.dataset.pose||cap.dataset.cut!==render.dataset.cut))wrong++
        const now=performance.now()
        times.push(now-previous)
        longest=Math.max(longest,now-previous)
        previous=now
      }
      const end=performance.now(),moves=drawn.size
      while(performance.now()-end<7000){
        if(render.dataset.quality==='fine'&&map.dataset.quality==='fine'&&cap.dataset.exposed==='true'&&
          Math.abs(+render.dataset.cut-Number(slider.value))<.0001&&
          +map.dataset.plane?.split('/')[1]===+render.dataset.cut)break
        await tick()
      }
      change.disconnect()
      const settled=Math.round(performance.now()-end)
      mark.disconnect()
      const medianP95=values=>{
        const sorted=values.sort((a,b)=>a-b)
        return [.5,.95].map(frac=>+sorted[Math.floor(frac*sorted.length)]?.toFixed(1))
      }
      return {dropped:dropped.slice(0,2),ticks:medianP95(times),inputs:medianP95(inputs),waits:medianP95(waits),shown:seen.size,empty,drawn:moves,aligned,frames,wrong,slowest:Math.round(longest),duration:Math.round(end-start),settled}
    })
    console.log(id,JSON.stringify(data))
    if(data.settled>=7000||data.wrong||data.empty||data.dropped.length||!data.drawn)throw new Error('Mismatched section')
  }
}finally{await close()}
