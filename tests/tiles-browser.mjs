import assert from 'node:assert/strict'
import {begin,poseHash} from '../src/studio/optics.ts'
import {scans} from '../src/wsi.ts'
import {localSite} from './localSite.mjs'
if(process.env.VERIFY_PAGES)throw Error('Run the simulated failures locally')
const {page,url,close}=await localSite()
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.setDefaultTimeout(33000)
const stable=id=>page.waitForSelector('.ps-pane[data-slide='+id+'] .ps-plate[data-quality=fine]')
const jump=async id=>{await page.evaluate(s=>{location.hash='slide/'+s},id)}
try{
  await page.addInitScript(()=>{
    window.pictures={opened:0,closed:0,failed:0}
    const bitmap=createImageBitmap
    const close=ImageBitmap.prototype.close
    const live=new WeakSet()
    window.createImageBitmap=async function(input,...args){
      if(input instanceof Blob&&input.type.startsWith('image/')){
        if(window.failOnce){window.failOnce=false;window.pictures.failed++;throw new Error('Unsupported image')}
        const result=await bitmap.call(this,input,...args)
        window.pictures.opened++
        live.add(result)
        return result
      }
      return bitmap.call(this,input,...args)
    }
    ImageBitmap.prototype.close=function(){
      if(live.delete(this))window.pictures.closed++
      close.call(this)
    }
    // Reproduce an address-writing timer firing between setting the new
    // hash and delivery of the asynchronous hashchange event.
    const later=window.setTimeout
    window.pendingAddress=[]
    window.setTimeout=(task,ms,...args)=>{
      if(ms===350&&typeof task==='function'){
        window.pendingAddress.push(()=>task(...args))
        return later(()=>{},ms)
      }
      return later(task,ms,...args)
    }
    window.restore=()=>{window.setTimeout=later}
  })
  await page.goto(url+'#slide/mucosa')
  await stable('mucosa')
  const address=await page.evaluate(()=>{
    window.restore()
    location.hash='slide/pancreas'
    const waiting=window.pendingAddress.length
    for(const callback of window.pendingAddress)callback()
    return {waiting,now:location.hash}
  })
  assert.ok(address.waiting>=1)
  assert.equal(address.now,'#slide/pancreas')
  await stable('pancreas')
  console.log('Changing specimen during a deferred address update preserves the new location')
  await page.evaluate(()=>{window.failOnce=true})
  await jump('brca')
  await stable('brca')
  assert.equal(await page.evaluate(()=>window.pictures.failed),1)
  console.log('Fallback after a rejected bitmap decode displays the original tile')
  // A full transfer frees a network slot even if its decode has not
  // completed yet. Slow decoders must not unbound the queue.
  const amount=await page.evaluate(()=>{
    const make=window.createImageBitmap
    const waiters=[]
    window.createImageBitmap=async (...args)=>{
      await new Promise(resolve=>waiters.push(resolve))
      return make(...args)
    }
    window.blocked=()=>waiters.length
    window.resume=()=>{window.createImageBitmap=make;waiters.forEach(w=>w())}
    const network=navigator.connection
    return (network?.saveData||/2g|3g/.test(network?.effectiveType??'')?5:8)+2
  })
  await jump(poseHash({...begin('esca',0),k:scans.esca.mpp*1.14}))
  await page.waitForFunction(n=>window.blocked()>=n,amount)
  const queued=await page.evaluate(async()=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
    const plate=document.querySelector('.ps-pane[data-slide=esca] .ps-plate')
    const progress=document.querySelector('.ps-source progress')
    const state=[window.blocked(),plate.dataset.quality,+plate.dataset.tiles,progress.max,progress.value]
    window.resume()
    return state
  })
  assert.equal(queued[0],amount)
  assert.equal(queued[1],'preview')
  assert.ok(queued[2]>amount)
  assert.equal(queued[3],queued[2])
  assert.equal(queued[4],0)
  await stable('esca')
  assert.equal(await page.locator('.ps-source progress').count(),0)
  console.log('Overlapped fetch and decode within the working set, with accurate progress')
  const attempts=new Map()
  await page.route('**/wsi/adenoma/detail/*/*',r=>{
    const path=r.request().url()
    attempts.set(path,(attempts.get(path)??0)+1)
    if(attempts.size===1&&attempts.get(path)===1)return r.fulfill({status:503,body:'test'})
    return r.continue()
  })
  await jump('adenoma')
  await stable('adenoma')
  assert.equal([...attempts.values()][0],2)
  assert.equal(await page.locator('.ps-retry').count(),0)
  console.log('Transient HTTP error recovered automatically on the second request')
  await page.route('**/wsi/luad/detail/*/*',r=>r.fulfill({status:404,body:'test'}),{times:1})
  await jump('luad')
  await page.locator('.ps-retry').click()
  await stable('luad')
  console.log('Failure indicator and manual retry recovered the missing tile')
  // Keep a decoded response alive even after abort, revisit those exact
  // tile paths, and ensure the late completions cannot swallow new requests.
  await page.evaluate(()=>{
    const network=window.fetch
    window.late={phase:1,aborts:0,gates:[[],[],[]],names:[[],[],[]]}
    window.fetch=async function(path,options){
      const state=window.late,n=state.phase
      if(!n||!String(path).includes('pancreas/detail/'))return network(path,options)
      options.signal.addEventListener('abort',()=>state.aborts++)
      const result=await network(path,options)
      const saved=new Response(await result.blob())
      state.names[n].push(path)
      await new Promise(allow=>state.gates[n].push(allow))
      return saved
    }
    window.unhook=()=>{window.fetch=network}
  })
  const field=n=>poseHash({...begin('pancreas',n),k:.29})
  await jump(field(0))
  await page.waitForFunction(()=>window.late.gates[1].length>=2)
  await page.evaluate(()=>window.late.phase=0)
  await jump(field(1))
  await page.waitForFunction(()=>window.late.aborts>0)
  await stable('pancreas')
  await page.evaluate(()=>window.late.phase=2)
  await jump(field(0))
  await page.waitForFunction(()=>window.late.gates[2].some((_,i)=>window.late.names[1].includes(window.late.names[2][i])))
  await page.evaluate(async()=>{
    window.unhook()
    window.late.gates[1].forEach(release=>release())
    await new Promise(resolve=>setTimeout(resolve,180))
  })
  assert.equal(await page.locator('.ps-plate').getAttribute('data-quality'),'preview')
  await page.evaluate(()=>window.late.gates[2].forEach(release=>release()))
  await stable('pancreas')
  assert.equal(await page.locator('.ps-retry').count(),0)
  console.log('Cancelled stale tiles, restored the same paths and ignored late responses')
  for(const key of ['gbm','melanoma','esca','bph']){
    await jump(key)
    await page.waitForSelector('.ps-pane[data-slide='+key+']')
  }
  await page.evaluate(()=>{location.hash='start'})
  await page.waitForSelector('.sh-home')
  await page.waitForFunction(()=>window.pictures.opened>0&&window.pictures.opened===window.pictures.closed)
  console.log('All decoded bitmaps released after switching slides',await page.evaluate(()=>window.pictures))
  assert.deepEqual(errors,[])
}finally{await close()}
