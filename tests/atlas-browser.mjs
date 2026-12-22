import assert from 'node:assert/strict'
import {localSite} from './localSite.mjs'
import {primary} from '../src/atlasCatalog.ts'
import {chromium} from 'playwright'
import {readFileSync} from 'node:fs'
const live=process.env.VERIFY_PAGES
async function publicSite(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader'],
    proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined})
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1440,height:900}})
  return {page,url:'https://moonflute.github.io/patho-slide/',close:()=>browser.close()}
}
const {page,url,close}=await (live?publicSite():localSite())
const click=name=>page.getByRole('button',{name,exact:true}).click()
const errors=[],requests=[]
const capture=async name=>{
  if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'/'+name+'.jpg',quality:89,fullPage:true})
}
page.on('pageerror',e=>{console.log('Page error',e.message); errors.push(e.message)})
page.on('request',r=>{if(r.url().includes('/wsi/'))requests.push(r.url())})
page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})
const fine=async (selector)=>page.locator(selector+'[data-quality="fine"]').first().waitFor({timeout:60000})
const slide=()=>fine('.slide>canvas')
const model=()=>fine('.model canvas')
const actual=()=>fine('.reference canvas')
try {
  const response=await page.goto(url+'#GI-05',{waitUntil:'domcontentloaded'})
  assert.equal(response.status(),200)
  const script=await page.locator('script[type=module]').getAttribute('src')
  if(live)assert.ok(readFileSync('dist/index.html','utf8').includes(script),script)
  await slide();await model()
  assert.equal(requests.length,0)
  assert.equal(await page.locator('.organ-select option').count(),90)
  await capture('stomach')
  const canvas=await page.locator('.slide>canvas').first().elementHandle()
  // A pending slice from a previous organ must neither own the canvas
  // nor replace the final selection when the user changes tabs quickly.
  for(const name of ['신장','소장','간','위'])await click(name)
  await slide()
  assert.ok(await canvas.evaluate(el=>el===document.querySelector('.slide>canvas')&&el.dataset.topic==='GI-05'))
  assert.equal(requests.length,0)
  await click('실제 표본')
  for(const [code,name,key] of primary){
    if(code!=='GI-05')await click(name)
    await page.waitForURL(url+'#'+code)
    await Promise.all([model(),slide(),actual()])
    const image=page.locator('.scan-map img')
    assert.match(await image.getAttribute('src'),new RegExp('wsi/'+key+'/0/'))
    const count=requests.filter(f=>f.includes('/'+key+'/')).length
    assert.equal(await page.locator('.reference canvas').getAttribute('data-level'),'detail')
    assert.ok(count>0&&count<16,key+' initial '+count)
    console.log(code,key,count,'visible files',await page.locator('h1').innerText())
    await capture(key+'-pair')
    await click('관찰점 2');await actual()
    await click('관찰점 1');await actual()
    await page.locator('.part-buttons button').first().click()
    await slide()
    assert.equal(await page.locator('.model canvas').getAttribute('data-region'),'1')
    if(key==='kidney')await capture('isolated')
    await click('전체 보기')
  }
  await click('실제 표본 닫기')
  await click('신장')
  await click('사구체 경화')
  await click('PAS');await click('사선면')
  await click('보먼주머니공간')
  await model();await slide()
  await click('관찰 저장');await click('저장')
  await click('학습 목록')
  await page.getByRole('checkbox').check()
  assert.equal(await page.locator('.topic').count(),101)
  await page.getByRole('searchbox').fill('EYE-03')
  await page.locator('.topic').first().click()
  await page.waitForURL(url+'#EYE-03')
  await slide()
  assert.equal(await page.getByRole('button',{name:'실제 표본',exact:true}).count(),0)
  await click('관찰 기록')
  await page.locator('.note button').first().click()
  await page.waitForURL(url+'#GU-01')
  await slide();await model()
  for(const name of ['PAS','사선면','보먼주머니공간','사구체 경화'])
    assert.equal(await page.getByRole('button',{name,exact:true}).getAttribute('aria-pressed'),'true')
  await capture('restored')
  await click('초기화');await click('실제 표본')
  for(const width of [320,360,390,600,760,801,960,1024,1152,1440]){
    await page.setViewportSize({width,height:844})
    await page.waitForTimeout(120)
    const problems=await page.evaluate(()=>Array.from(document.querySelectorAll('body,.toolbar,.control-row,.topbar,.statusbar,.organ-bar,.pair-head,.scan-info')).filter(row=>row.scrollWidth>row.clientWidth+1).map(row=>[row.className,row.clientWidth,row.scrollWidth]))
    if(problems.length)console.log('overflow',width,problems)
    assert.deepEqual(problems,[])
    if(width===390){await slide();await actual();await capture('atlas-mobile')}
  }
  await click('대장');await slide();await model()
  await click('실제 표본');await actual();await slide()
  await capture('colon-final')
  console.log('All scan and atlas checks finished',errors)
  assert.deepEqual(errors,[])
}finally{await close()}
