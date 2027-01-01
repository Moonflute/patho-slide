import assert from 'node:assert/strict'

// Time the dispatch and the settled frame in the page, excluding Playwright.
// The quick projection must not count as a completed WebGL render.
export async function internalAction(page,name,value) {
  const {first,fine,backend}=await page.evaluate(async ({name,value})=>{
    const canvas=document.querySelector('.model canvas')
    const control=value===undefined
      ?Array.from(document.querySelectorAll('button')).find(b=>(b.ariaLabel||b.textContent.trim())===name)
      :document.querySelector('input[aria-label="'+name+'"]')
    if(!control)throw Error('Missing internal control '+name)
    let first,fine
    const observer=new MutationObserver(()=>{
      if(getComputedStyle(canvas).opacity==='0')return
      first??=performance.now()-start
      if(canvas.dataset.quality==='fine')fine=performance.now()-start
    })
    observer.observe(canvas,{attributes:true,attributeFilter:['data-quality','style']})
    const start=performance.now()
    try{
      if(value===undefined)control.click()
      else{
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(control,value)
        control.dispatchEvent(new Event('input',{bubbles:true}))
      }
      while(fine===undefined&&performance.now()-start<50000)await new Promise(requestAnimationFrame)
      if(fine===undefined)throw Error('No GL response for '+name)
      return {first:Math.round(first),fine:Math.round(fine),backend:canvas.dataset.backend}
    }finally{observer.disconnect()}
  },{name,value})
  assert.equal(backend,'webgl',name)
  return {first,fine}
}
