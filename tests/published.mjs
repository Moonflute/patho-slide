// Build the release first. VERIFY_PAGES=1 exercises the public Pages site.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {localSite} from './localSite.mjs'
const {page,url,close}=await localSite()
const errors=[],failed=[]
const routes=[
  ['', '.ps-pane[data-slide=mucosa] .ps-plate[data-quality=fine]'],
  ['slide/adenoma~mucosa','.ps-plate[data-quality=fine]',2],
  ['anatomy/kidney','.ha-render[data-model=kidney] canvas[data-quality=fine]'],
  ['panel','.lp-image[data-state=ok]',2],
  ['anatomy/cell/33','.ha-render[data-model=em-33] canvas[data-quality=fine]'],
  ['anatomy/series/colon','.ss-right canvas[data-quality=fine]'],
  ['anatomy/volume/chest','.mp-panels[data-study=chest] .mp-ray canvas[data-quality=fine]'],
  ['atlas/mol/1N8Z','canvas[data-id="1N8Z"][data-quality=fine]'],
  ['atlas/mol/1M17/atoms/2','.ma-views canvas[data-id="1M17"][data-quality=fine]'],
  ['atlas/mol/4OBE/compare/2','.ma-two canvas[data-quality=fine]',2],
  ['atlas/mol/1JPW/pathway/3/variant','.mc-stage canvas[data-stage="3"][data-condition=alternate][data-quality=fine]']
]
page.setDefaultTimeout(60000)
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{
  if(r.status()>=400)errors.push([r.status(),r.url()])
})
page.on('requestfailed',r=>{if(!r.failure()?.errorText.includes('ABORTED'))failed.push([r.url(),r.failure()?.errorText])})
try{
  const response=await page.goto(url,{waitUntil:'domcontentloaded'})
  const src=await page.locator('script[type=module]').getAttribute('src')
  console.log('Release',response.status(),url,src)
  assert.ok(response.ok())
  assert.ok(readFileSync((process.env.TEST_ROOT||'dist')+'/index.html','utf8').includes('"'+src+'"'),'HTML must reference the current local build')
  for(const [route,selector,count=1] of routes){
    if(route)await page.goto(url+'#'+route)
    await page.locator(selector).nth(count-1).waitFor()
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth+1))
    if(route.startsWith('atlas/mol/'))assert.match(await page.title(),/분자기전/)
    console.log('✓',route||'home',await page.title())
  }
  const link=url+'specimens/markers.html'
  assert.ok((await page.goto(link)).ok())
  assert.equal(await page.locator('article[id]').count(),11)
  assert.deepEqual(errors,[])
}finally{
  if(errors.length||failed.length)console.log({errors:errors.slice(-9),failed:failed.slice(-5)})
  await close()
}
