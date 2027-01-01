import assert from 'node:assert/strict'
import {localSite} from './localSite.mjs'
import {internalAction} from './interior-action.mjs'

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
  const act=async(name,n)=>console.log(name,await internalAction(page,name,n))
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
  // A viewer can permit the main 3D module but restrict module workers.
  // Prove the internal view still responds after a synchronous policy block.
  await page.addInitScript(()=>{
    const Native=window.Worker
    window.Worker=class extends Native{
      constructor(url,options){
        if(String(url).includes('modelWorker'))throw new DOMException('Worker blocked','SecurityError')
        super(url,options)
      }
    }
  })
  await page.goto('about:blank')
  await page.setViewportSize({width:1120,height:760})
  await page.goto(url+'#GI-01')
  await fine(slide)
  await fine(model)
  // No network response from a shell texture is necessary to inspect the
  // gland layout. Hold one input until the user has rotated the preview.
  const imagePath='**/specimens/normal-top.webp'
  const {promise:gate,resolve:release}=Promise.withResolvers()
  const held=page.waitForRequest(imagePath)
  await page.route(imagePath,async route=>{await gate;await route.continue()},{times:1})
  try{
    await click('내부')
    await held
    const preview=page.locator(model+'[data-quality=preview]')
    await preview.waitFor()
    await page.locator('.model .model-loading').waitFor({state:'hidden',timeout:5000})
    const visible=()=>preview.evaluate(c=>{
      const ctx=c.getContext('2d')
      const d=ctx.getImageData(0,0,c.width,c.height).data
      let n=0,s=0
      for(let i=3;i<d.length;i+=32)if(d[i]>10){n++;s+=d[i-2]*i}
      return [getComputedStyle(c).opacity,n,s]
    })
    const before=await visible()
    assert.equal(before[0],'1')
    assert.ok(before[1]>100)
    await preview.press('ArrowRight')
    const after=await visible()
    assert.notEqual(before[2],after[2])
    console.log('Internal layers can be seen and rotated before the exterior finishes downloading')
  }finally{release()}

  await page.locator(model+'[data-backend=fallback][data-quality=fine]').waitFor()
  await page.locator('.model .internal-note').waitFor()
  await click('횡단면')
  await fine(model)
  assert.deepEqual(errors,[])
  console.log('Passed scan calibration, selective loading, linked pan/zoom, cut, layers, mobile and comparison')
} finally {await close()}
