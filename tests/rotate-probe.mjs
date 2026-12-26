export async function rotation(page){
  return page.evaluate(async()=>{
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
}
