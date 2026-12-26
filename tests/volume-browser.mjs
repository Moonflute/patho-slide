import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {localSite} from './localSite.mjs'

async function deployed(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined})
  const page=await browser.newPage({reducedMotion:'reduce'})
  return {page,url:'https://moonflute.github.io/patho-slide/',close:()=>browser.close()}
}
const live=process.env.VERIFY_PAGES
const {page,url,close}=await (live?deployed():localSite())
const errors=[],files=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{
  if(r.status()>=400)errors.push([r.status(),r.url()])
  if(r.url().endsWith('.vol'))files.push(r.url())
})
page.setDefaultTimeout(60000)
const click=name=>page.getByRole('button',{name,exact:true}).click()
const model=page.locator('.model canvas')
const fine=async()=>{
  await page.locator('.model canvas[data-quality=fine][data-backend=volume]').waitFor()
  return model.evaluate(c=>{
    const context=c.getContext('2d')
    const data=context.getImageData(0,0,c.width,c.height).data
    let lit=0,digest=0
    for(let n=0;n<data.length;n+=68){
      if(data[n+3])lit++
      digest=(digest*31+data[n]+data[n+2])>>>0
    }
    if(!lit)throw Error('Empty model')
    return digest
  })
}
async function capture(name){
  if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'/'+name+'.jpg',quality:94})
}
try{
  await page.setViewportSize({width:1216,height:806})
  await page.goto(url+'#model/GU-01',{waitUntil:'domcontentloaded'})
  if(live)assert.ok(readFileSync('dist/index.html','utf8').includes(await page.locator('script[type=module]').getAttribute('src')))
  await page.locator('.dock.expanded canvas').first().waitFor()
  await click('절편 연동')
  const before=await fine()
  await capture('kidney')
  const labels=page.locator('.atlas-key button')
  assert.ok(await labels.count()>=3)
  await click('구조명')
  assert.equal(await labels.count(),0)
  await click('구조명')
  await click('사구체 다발 위치에서 분리')
  await fine()
  assert.equal(await model.getAttribute('data-region'),'1')
  await click('전체 보기')
  assert.equal(await fine(),before)
  // Click the actual pixel at the end of the leader line.
  const point=await page.locator('.atlas-key').filter({hasText:'사구체 다발'}).locator('circle').boundingBox()
  await page.mouse.click(point.x+point.width/2,point.y+point.height/2)
  await fine()
  assert.equal(await model.getAttribute('data-region'),'1')
  await click('전체 보기')
  await fine()
  await model.press('ArrowRight')
  assert.notEqual(await fine(),before)
  await click('3D 확대')
  await fine()
  await click('단면')
  const cut=await fine()
  await click('사선면')
  assert.notEqual(await fine(),cut)
  await click('사구체 다발')
  await fine()
  assert.equal(await model.getAttribute('data-region'),'1')
  await capture('tuft')
  await page.keyboard.press('Escape')
  await page.waitForURL(url+'#GU-01')
  await page.goto(url+'#model/GI-08')
  await click('절편 연동')
  await page.getByRole('button',{name:'융모 상피'}).waitFor()
  await fine()
  await capture('villi')
  await click('단면')
  await fine()
  await capture('villi-cut')
  await page.goto(url+'#model/GI-01')
  await page.getByRole('button',{name:'내부',exact:true}).waitFor()
  await fine()
  await capture('colon')
  await page.keyboard.press('Escape')
  await page.waitForURL(url+'#GI-01')
  await page.locator('.model canvas[data-backend=volume-still]').waitFor()
  await model.click({position:await model.evaluate(c=>({x:c.clientWidth*.52,y:c.clientHeight*.55}))})
  // A still poster has no selection map. A first fine frame supplies it,
  // then the selected region is rendered in a second frame.
  await page.locator('.model canvas[data-backend=volume][data-quality=fine]:not([data-pose$=","])').waitFor()
  await fine()
  assert.match(await model.getAttribute('data-pose'),/,\d+$/)
  assert.ok(files.some(name=>name.endsWith('/GU-01.vol')))
  assert.ok(files.some(name=>name.endsWith('/GI-08.vol')))
  await page.setViewportSize({width:390,height:844})
  await page.goto(url+'#model/CNS-02')
  await click('절편 연동')
  await page.locator('.model canvas[data-quality=fine]').waitFor()
  await capture('cerebellum-small')
  assert.equal(await page.locator('.atlas-key button:visible').count(),0)
  assert.ok(await model.evaluate(c=>c.clientWidth<=innerWidth&&c.clientHeight>175))
  await click('푸르키네세포층')
  await fine()
  assert.equal(await model.getAttribute('data-region'),'2')
  assert.deepEqual(errors,[])
  console.log('Verified direct links, camera motion, oblique section, isolation, restoration and colon picking',files.length,'volumes')
}finally{await close()}
