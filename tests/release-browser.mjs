import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {localSite} from './localSite.mjs'
import {newScans} from '../src/scanLibrary.ts'
const live=process.env.VERIFY_PAGES
async function hosted(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader'],
    proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined})
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1440,height:900}})
  return {page,url:'https://moonflute.github.io/patho-slide/',close:()=>browser.close()}
}
const {page,url,close}=await (live?hosted():localSite(process.argv[2]))
const errors=[]
page.setDefaultTimeout(60000)
page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,150))})
const click=(name,root=page)=>root.getByRole('button',{name,exact:true}).click()
const capture=async name=>{
  if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'/'+name+'.jpg',quality:92,fullPage:true})
}
const fine=selector=>page.locator(selector+'[data-quality=fine]').first().waitFor()
const select=async id=>{await page.goto(url+'#'+id);await page.waitForURL(url+'#'+id)}
try{
  await select('L-06')
  if(live)assert.ok(readFileSync('dist/index.html','utf8').includes(await page.locator('script[type=module]').getAttribute('src')))
  await page.locator('.work-pane:nth-child(2) .photo-field canvas[data-quality=fine]').waitFor()
  assert.equal(await page.getByText('실제 도말 ↗').count(),2)
  await capture('smear')
  await click('호염기구',page.locator('.work-pane').last())
  await page.locator('canvas[aria-label*="호염기구"][data-quality=fine]').waitFor()
  await click('모의 도말',page.locator('.work-pane').first())
  await page.locator('canvas[aria-label*="호중구 · 모형"][data-quality=fine]').waitFor()
  await capture('simulation')
  await select('volume/L-06')
  await page.getByRole('button',{name:'절편 연동',exact:true}).click()
  await fine('.practice-volume canvas')
  await capture('neutrophil')
  const model=page.locator('.practice-volume canvas')
  const rect=await model.boundingBox()
  await page.mouse.click(rect.x+rect.width*.51,rect.y+rect.height*.31)
  await page.locator('.volume-hint button').waitFor()
  await click('연속 절편 보기')
  await click('25%')
  assert.equal(await page.getByLabel('입체 절단 위치').inputValue(),'0.3')
  await click('절단면 열기')
  await capture('volume-section')
  await click('호산구')
  await click('호염기구')
  await select('volume/P-10')
  await page.locator('.volumes header strong').first().getByText('혈관 안').waitFor()
  await fine('.practice-volume canvas')
  console.log('Smear, volume selection, serial sections and lesion volume passed')
  await select('GI-05')
  await fine('.slide>canvas')
  await click('연속 절편 보기')
  await page.waitForFunction(()=>[...document.querySelectorAll('.slice-strip canvas')].every(c=>c.width===160))
  await click('35%')
  assert.equal(await page.getByRole('slider',{name:'절단 위치',exact:true}).inputValue(),'35')
  await fine('.slide>canvas')
  await capture('tissue-section')
  await select('L-01')
  await page.locator('.cell-caption').waitFor()
  await click('미토콘드리아')
  await fine('.practice-volume canvas')
  await capture('mitochondria')
  await click('선택한 세포로 돌아가기')
  await page.locator('.cell-caption').waitFor()
  await click('전장 표본')
  const catalogue=page.locator('.sh-results[data-mode=slides]')
  await catalogue.waitFor()
  assert.equal(await page.locator('.sh-filters output').textContent(),'45개 항목')
  assert.equal(await page.locator('dialog[open]').count(),0)
  await page.locator('.sh-groups button').filter({hasText:'병변 전체'}).click()
  await page.getByLabel('자료 종류').selectOption('염증')
  assert.equal(await catalogue.locator('.sh-pair').count(),4)
  await capture('gallery')
  await catalogue.locator('.sh-pair').first().click()
  await fine('.reference canvas')
  await capture('scan')
  const keys=live?['cortex','skin','thyroid','pancreas','prostate','esophagitis','myoma','adenoma','gbm']:Object.keys(newScans)
  for(const key of keys){
    await select('wsi/'+key)
    await page.locator('.scan-map img[src*="/'+key+'/"]').waitFor()
    await fine('.reference canvas')
    for(const n of [1,2]){
      await click('관찰점 '+n)
      await page.locator('.scan-note').waitFor()
      await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))))
      await fine('.reference canvas')
      assert.equal(await page.locator('.reference canvas').first().getAttribute('data-level'),'detail')
    }
    console.log(key)
  }
  for(const width of [390,320]){
    await page.setViewportSize({width,height:832})
    await select('L-06')
    await fine('.photo-field canvas')
    await capture('smear-'+width)
    await click('전장 표본')
    await catalogue.waitFor()
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    await page.goBack()
    await fine('.photo-field canvas')
  }
  assert.deepEqual(errors,[])
  console.log('Passed release checks on',url)
}finally{await close()}
