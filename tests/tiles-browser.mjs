import assert from 'node:assert/strict'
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
  await page.route('**/wsi/adenoma/detail/*/*',r=>r.fulfill({status:503,body:'test'}),{times:1})
  await jump('adenoma')
  await page.locator('.ps-retry').click()
  await stable('adenoma')
  console.log('Failure indicator and manual retry recovered the missing tile')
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
