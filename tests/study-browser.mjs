import assert from 'node:assert/strict'
import {localSite} from './localSite.mjs'

const {page,url,close}=await localSite()
const button=name=>page.getByRole('button',{name,exact:true})
const click=name=>button(name).click()
const fine=selector=>page.waitForFunction(s=>document.querySelector(s)?.dataset.quality==='fine',selector,{timeout:60000})
const model='.model canvas', scan='.reference canvas', slide='.slide > canvas:first-child'
const all=()=>Promise.all([fine(scan),fine(slide)])
const errors=[]
const requests=new Set()
page.on('response',r=>{
  if(r.url().includes('/wsi/colon/'))requests.add(r.url())
  if(r.status()>=400)errors.push([r.status(),r.url()])
})
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
async function shot(name){
  if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'/'+name+'.jpg',quality:90,fullPage:true})
}
try {
  await page.goto(url+'#GI-01')
  await fine(slide);await fine(model)
  assert.equal(requests.size,0)
  await click('실제 표본')
  await all()
  const initial=requests.size
  assert.ok(initial>1 && initial<25)
  console.log('First viewport downloaded',initial,'files including the navigator')
  assert.deepEqual(await page.locator('.paired .scale b').allTextContents(),['100 µm','100 µm'])
  await shot('paired')
  const pos=()=>page.locator('.scan-map i').evaluate(el=>el.style.left)
  const first=await pos()
  await page.locator(slide).press('ArrowRight')
  await all()
  assert.notEqual(await pos(),first)
  await page.locator(scan).press('ArrowLeft')
  await all()
  assert.equal(await pos(),first)
  await click('표본 배율 높이기')
  await all()
  assert.equal(await button('400×').getAttribute('aria-pressed'),'true')
  await click('실제 표본 전체 보기')
  await fine(scan)
  assert.equal(await button('실제 표본 연동').getAttribute('aria-pressed'),'false')
  await click('세로 샘')
  await all()
  assert.equal(await button('종단면').getAttribute('aria-pressed'),'true')
  assert.equal(await button('실제 표본 연동').getAttribute('aria-pressed'),'true')
  assert.equal(await page.locator('.reference a').getAttribute('href'),'./wsi/source.html')
  await click('사선면')
  await page.getByRole('slider',{name:'절단 방위'}).press('ArrowRight')
  await fine(slide)
  await page.waitForFunction(()=>document.querySelector('.model canvas').dataset.pose?.startsWith('45,1,'))
  await click('실제 표본 닫기')
  // Wait for the actual GL frame, including when a lightweight projection
  // precedes it. Time from dispatch inside the browser, excluding Playwright.
  const act=async(name,n)=>{
    const times=await page.evaluate(async ({name,n})=>{
      const c=document.querySelector('.model canvas')
      let first=0,done=false
      const start=performance.now()
      const obs=new MutationObserver(()=>{
        if(!first)first=performance.now()-start
        if(c.dataset.quality==='fine')done=true
      })
      obs.observe(c,{attributes:true,attributeFilter:['data-quality']})
      if(n!==undefined){
        const el=document.querySelector('input[aria-label="'+name+'"]')
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,n)
        el.dispatchEvent(new Event('input',{bubbles:true}))
      }else{
        Array.from(document.querySelectorAll('button')).find(b=>(b.ariaLabel||b.textContent.trim())===name).click()
      }
      while(!done && performance.now()-start<50000) await new Promise(requestAnimationFrame)
      obs.disconnect()
      if(!done) throw Error('No GL response for '+name)
      return {first:Math.round(first),fine:Math.round(performance.now()-start)}
    },{name,n})
    console.log(name,times)
    assert.equal(await page.locator(model).getAttribute('data-backend'),'webgl')
  }
  await act('내부')
  await act('3D 조직 모델 전체 화면')
  await shot('inside')
  await act('절단 방위',43)
  await act('절단면 열기')
  await shot('cut')
  await act('절단면 열기')
  await act('층 분리',86)
  await shot('separate')
  await act('혈관 표시')
  assert.equal(await button('혈관 표시').getAttribute('aria-pressed'),'false')
  await click('샘 상피')
  await act('샘 상피 불투명도',40)
  await act('층 초기화')
  await page.keyboard.press('Escape')
  await click('조직')
  await click('실제 표본')
  await page.setViewportSize({width:390,height:844})
  await page.waitForTimeout(150)
  await all()
  await shot('phone')
  assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
  await click('실제 표본 전체 화면')
  await click('실제 표본 전체 보기')
  await fine(scan)
  await page.keyboard.press('Escape')
  await click('4종 비교')
  assert.equal(await page.locator('.reference').count(),0)
  assert.equal(await page.locator('.compare-grid canvas').count(),4)
  assert.deepEqual(errors,[])
  console.log('Passed scan calibration, selective loading, linked pan/zoom, cut, layers, mobile and comparison')
} finally {await close()}
