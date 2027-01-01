import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {localSite} from './localSite.mjs'
import {organs} from '../src/caseCatalog.ts'
const live=process.env.VERIFY_PAGES
async function hosted(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader'],
    proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined})
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1440,height:900}})
  return {page,url:'https://moonflute.github.io/patho-slide/',close:()=>browser.close()}
}
const {page,url,close}=await (live?hosted():localSite(process.argv[2]))
const errors=[]
page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
const click=name=>page.getByRole('button',{name,exact:true}).click()
const capture=async name=>{
  if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'/'+name+'.jpg',quality:87,fullPage:true})
}
const ready=async (n=1)=>page.waitForFunction(n=>document.querySelectorAll('.viewport:not(.model)>canvas[data-quality=fine]').length===n,n,{timeout:60000})
const coverage=()=>page.locator('.slide>canvas').first().evaluate(c=>{
  const a=c.getContext('2d').getImageData(0,0,c.width,c.height).data
  let pixels=0
  for(let k=3;k<a.length;k+=4)if(a[k]>0)pixels++
  return pixels/(c.width*c.height)
})
try{
  await page.goto(url+'#C-04')
  if(live)assert.ok(readFileSync('dist/index.html','utf8').includes(await page.locator('script[type=module]').getAttribute('src')))
  await page.locator('.em-lesson .em-raster canvas').waitFor()
  await page.locator('[data-model="em-14"] canvas[data-quality=fine]').waitFor()
  await click('나란히')
  await ready(2)
  await capture('study')
  await page.getByLabel('B 도식 선택').selectOption('2')
  await click('도식 맞바꾸기')
  assert.equal(await page.getByLabel('A 도식 선택').inputValue(),'2')
  await click('단일')
  await click('필기 및 이미지 저장')
  await click('세포 수동 계수')
  const ink=page.locator('.ink-layer canvas')
  await ink.click({position:{x:270,y:220}})
  await ink.click({position:{x:310,y:210}})
  assert.equal(await page.locator('output').textContent(),'계수 2')
  await click('필기 실행 취소')
  assert.equal(await page.locator('output').textContent(),'계수 1')
  for(const tool of ['자유 필기','영역 표시']){
    await click(tool)
    const {x,y}=await ink.boundingBox()
    await page.mouse.move(x+80,y+90);await page.mouse.down()
    await page.mouse.move(x+200,y+250,{steps:5})
    await page.mouse.move(x+70,y+250,{steps:5});await page.mouse.up()
  }
  const file=page.waitForEvent('download')
  await click('PNG 저장')
  const png=readFileSync(await (await file).path())
  assert.equal(png.subarray(1,4).toString(),'PNG')
  assert.ok(png.length>15000)
  await click('관찰 저장');await click('저장')
  await click('다음 주제');await page.waitForURL(url+'#C-05')
  await click('관찰 기록');await page.locator('.note button').first().click()
  await page.waitForURL(url+'#C-04')
  assert.equal(await page.getByLabel('A 도식 선택').inputValue(),'2')
  console.log('Study, ink, manual count, PNG, history OK')
  assert.equal(await page.getByRole('button',{name:'병변 사진 비교'}).count(),0)
  await page.goto(url+'#GI-01')
  await click('병변 사진 비교')
  await page.waitForURL(url+'#cases/GI-01')
  await ready(2);await capture('pair')
  for(const [id,name] of organs){
    if(id!=='GI-01')await page.getByLabel('병변 사진 장기 선택').selectOption(id)
    await page.waitForURL(url+'#cases/'+id)
    await click('4분할');await ready(4)
    await page.waitForFunction(()=>Array.from(document.querySelectorAll('.field-list img')).every(i=>i.naturalWidth>0))
    if(id==='GU-01')await capture('kidney-four')
    console.log('4 photos',id)
  }
  await click('모형');await ready(4);await click('소견 강조');await ready(4)
  await capture('findings')
  await click('모형과 사진');await ready(2)
  await page.getByLabel('B 표본 선택').selectOption('22')
  await ready(2)
  assert.equal(await page.getByLabel('A 표본 선택').inputValue(),'22')
  await capture('both')
  for(const width of [320,375,390,768,801,980,1080,1440]){
    await page.setViewportSize({width,height:844})
    await page.waitForTimeout(100)
    const overflow=await page.evaluate(()=>Array.from(document.querySelectorAll('body,.topbar,.organ-bar,.lab-controls,.work-pane,.lab-side')).filter(r=>r.scrollWidth>r.clientWidth+1).map(r=>[r.className,r.clientWidth,r.scrollWidth]))
    assert.deepEqual(overflow,[],'overflow '+width+' '+JSON.stringify(overflow))
    if(width===390)await capture('mobile-cases')
  }
  await click('모의 절편')
  await page.waitForURL(url+'#BR-01');await ready()
  await click('실제 표본');await ready(2)
  await click('실제 표본 전체 보기');await ready(2)
  await click('조직 맞춤');await ready(2);await capture('fit')
  const scan=page.locator('.reference')
  await scan.getByRole('button',{name:'필기 및 이미지 저장'}).click()
  await click('표본 길이 측정')
  const layer=scan.locator('.ink-layer canvas')
  const b=await layer.boundingBox()
  await page.mouse.move(b.x+85,b.y+115)
  await page.mouse.down();await page.mouse.move(b.x+195,b.y+174,{steps:4});await page.mouse.up()
  await click('필기 도구 닫기')
  assert.ok(await layer.evaluate(el=>el.getContext('2d').getImageData(0,0,el.width,el.height).data.some(v=>v>0)))
  await click('실제 표본 닫기')
  await page.getByLabel('장기별 조직 선택').selectOption('GI-01');await ready()
  await click('100×');await ready()
  const wide=await coverage()
  await capture('wide')
  await click('넓은 시야 켜짐');await ready()
  const normal=await coverage()
  await capture('original')
  assert.ok(wide>.96&&normal<.7)
  console.log('100× model frame coverage (original, extended)',normal,wide)
  await click('넓은 시야 꺼짐');await ready()
  await click('PAS');await ready()
  await click('종단면');await ready()
  assert.ok(await coverage()>.95)
  await page.setViewportSize({width:390,height:844})
  await ready();await capture('mobile-wide')
  assert.deepEqual(errors,[])
  console.log('Completed',url)
}finally{await close()}
