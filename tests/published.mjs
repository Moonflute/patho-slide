// Build the release first. VERIFY_PAGES=1 exercises the public Pages site.
import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {localSite} from './localSite.mjs'
// The worker must refer to the same hashed engine as the cell viewer.
// A self-contained worker used to ship another complete copy of Three.js.
const assets=(process.env.TEST_ROOT||'dist')+'/assets/'
const files=readdirSync(assets)
const workers=files.filter(f=>f.startsWith('modelWorker-')&&f.endsWith('.js'))
const engines=files.filter(f=>f.startsWith('engine-')&&f.endsWith('.js'))
assert.equal(workers.length,1)
assert.equal(engines.length,1)
assert.ok(readFileSync(assets+workers[0],'utf8').includes(engines[0]))
const {page,url,close}=await localSite()
const errors=[],failed=[]
const routes=[
  ['', '.sh-task',6],
  ['atlas','.ix-chapter',33],
  ['atlas/index/systems/GU','.ix-chapter [data-key=kidney]'],
  ['start/topic/kidney','.su-row [data-path="anatomy/barrier"]'],
  ['start/topic/L-06','.su-row [data-path="blood/eosinophil/model"]'],
  ['start/review','.rc-entry'],
  ['start/digital','.dp-intro .dp-row',16],
  ['start/digital/basics','.dp-intro .dp-art',6],
  ['start/guide/colon','.tg-choices button[aria-pressed=true] img'],
  ['start/guide/plexus','.tg-choices button[aria-pressed=true] img'],
  ['start/guide/blood','.tg-choices button[aria-pressed=true] img'],
  ['start/slides/kidney','.sh-item',2],
  ['start/mol/lab','.sh-item[data-id=cases-her2-blocks] img'],
  ['start/models','.sh-item[data-id=models-gross-heart]'],
  ['start/models/measured','.sh-gallery .sh-item',26],
  ['start/pairs/read','[data-id=read-adenoma] .sh-half img',2],
  ['start/hem/cells','.sh-item[data-id=hem-segmented_neutrophil] img'],
  ['start/mol/3d','.sh-item[data-id=mol-1M17] img'],
  ['cut/GI-01/guide','.ct-desk[data-step="0"] canvas[data-quality=fine]',2],
  ['cut/GU-01','.ct-desk[data-topic="GU-01"] canvas[data-quality=fine]',2],
  ['cut/TH-03','.ct-desk[data-topic="TH-03"] canvas[data-quality=fine]',2],
  ['slide/mucosa', '.ps-pane[data-slide=mucosa] .ps-plate[data-quality=fine]'],
  ['slide/adenoma~mucosa','.ps-plate[data-quality=fine]',2],
  ['anatomy/kidney','.ha-render[data-model=kidney] canvas[data-quality=fine]'],
  ['panel','.lp-image[data-state=ok]',2],
  ['panel/he~ki67~bcl2~tp53/2/2/sq3','.lp-board[data-count="4"] .lp-image[data-state=ok]',4],
  ['blood/neutrophil/1/vs/eosinophil/3','.bf-original img[data-state=ok]',2],
  ['blood/basophil/section/y/12/23','.bf-spatial[data-cell=basophil] canvas[data-quality=fine]',2],
  ['marrow/cml/274','.mr-negative[data-state=ready]'],
  ['atlas/hem/cml-cp','.rb-hem-row .mr-crop',3],
  ['atlas/mol/2HYY/compare/2','.ma-two canvas[data-quality=fine]',2],
  ['atlas/mol/2GQG/pathway/4/variant','.mc-stage canvas[data-stage="4"][data-condition=alternate][data-quality=fine]'],
  ['anatomy/cell/33','.ha-render[data-model=em-33] canvas[data-quality=fine]'],
  ['anatomy/list','.ha-grid button b',48],
  ['anatomy/tissue/lobule','.gb-work[data-level=lobule] .gb-solid canvas[data-quality=fine]'],
  ['anatomy/tissue/tubule','.gb-work[data-level=tubule] .gb-solid canvas[data-quality=fine]'],
  ['anatomy/tissue/acinus','.gb-work[data-level=acinus] .gb-solid canvas[data-quality=fine]'],
  ['anatomy/tissue/acinus/stains','.td-field[data-state=ready]',2],
  ['anatomy/barrier/wall','.gb-volume canvas[data-quality=fine]'],
  ['anatomy/plexus/donor','.px-optical canvas[data-source=native]'],
  ['anatomy/plexus/donor','.px-space canvas[data-quality=fine]'],
  ['anatomy/plexus/donor/compare','.px-box img',4],
  ['anatomy/plexus/transition/wall-markers','.px-photo canvas[data-quality=fine]',2],
  ['anatomy/plexus/distal/biopsy-control','.px-photo canvas[data-quality=fine]',2],
  ['anatomy/crypt/straight','.cr-desk[data-type=straight] canvas[data-quality=fine]',2],
  ['anatomy/crypt/cryptitis/he-41','.cr-desk[data-type=cryptitis] canvas[data-quality=fine]',2],
  ['anatomy/crypt/abscess/plane-31-2','.cr-desk[data-type=abscess] canvas[data-quality=fine]',2],
  ['anatomy/crypt/cryptitis/stains-15-1','.cr-desk[data-type=cryptitis][data-paired=true] canvas[data-quality=fine]',2],
  ['anatomy/crypt/twist','.cr-desk[data-type=twist] canvas[data-quality=fine]',2],
  ['anatomy/series/colon','.ss-right canvas[data-quality=fine]'],
  ['anatomy/volume/chest','.mp-panels[data-study=chest] .mp-ray canvas[data-quality=fine]'],
  ['anatomy/volume/brain','.mp-panels[data-study=brain] .mp-ray canvas[data-quality=fine]'],
  ['atlas/stain/mmr/artifact-b~artifact-c','.as-field[data-state=ready]',2],
  ['atlas/stain/barrett/cle-C~muc-Biv','.as-field[data-state=ready]',2],
  ['atlas/stain/lobular','.as-field[data-state=ready]',2],
  ['atlas/cases/her2-blocks/herFish~herOther','.dx-pane[data-item=herOther] .dx-field[data-state=ready]'],
  ['atlas/cases/colon-mmr','.dx-pane[data-item=colonMorph] .dx-field[data-state=ready]'],
  ['atlas/cases/glioma-idh','.dx-pane[data-item=idhFirst] .dx-field[data-state=ready]'],
  ['atlas/cases/alk-rna','.dx-pane[data-item=alkNoI] .dx-field[data-state=ready]'],
  ['atlas/cases/sampling','.dx-pane:is([data-item=fad1],[data-item=dcis1]) .dx-field[data-state=ready]',2],
  ['atlas/cases/met','.dx-pane:is([data-item=papck],[data-item=trisomy]) .dx-field[data-state=ready]',2],
  ['atlas/cases/interstitium','.dx-pane:is([data-item=renal],[data-item=ain]) .dx-field[data-state=ready]',2],
  ['atlas/mol/1N8Z','canvas[data-id="1N8Z"][data-quality=fine]'],
  ['atlas/mol/1M17/atoms/2','.ma-views canvas[data-id="1M17"][data-quality=fine]'],
  ['atlas/mol/4OBE/compare/2','.ma-two canvas[data-quality=fine]',2],
  ['atlas/mol/1JPW/pathway/3/variant','.mc-stage canvas[data-stage="3"][data-condition=alternate][data-quality=fine]'],
  ['slide/practice','.rv-answers button',4]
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
    if(!route){
      assert.equal(await page.locator('.ps-pane,canvas').count(),0)
      assert.equal(await page.locator('.ix-system').count(),16)
      assert.ok(!await page.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('.vol')||e.name.includes('/wsi/'))))
    }
    if(route==='start/review'){
      assert.equal(await page.locator('.rc-sources button').count(),4)
      assert.equal(await page.locator('.rc-board canvas,.rc-board img').count(),0)
      assert.ok(!await page.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('.vol')||e.name.includes('/wsi/'))))
    }else if(route==='start/digital'){
      assert.equal(await page.locator('.dp-row').count(),16)
      assert.equal(await page.locator('.dp-row a').count(),32)
    }else if(route==='start/digital/basics'){
      assert.equal(await page.locator('canvas,.ct-desk,.ps-pane').count(),0)
      assert.equal(await page.locator('.sh-computing[aria-current=page]').count(),1)
      await page.locator('.dp-levels button').first().click()
      assert.equal(await page.locator('.dp-pixel .dp-result strong').textContent(),'64 µm')
      await page.locator('.dp-cuts button').last().click()
      assert.deepEqual(await page.locator('.dp-metric strong').allTextContents(),['40%','100%'])
    }else if(route.startsWith('cut/')){
      await page.locator('.ct-surface[data-state=linked]').waitFor()
      assert.equal(await page.locator('.ct-choose optgroup option').count(),89)
    }else if(route.startsWith('start/topic/')){
      await page.locator('.su-feature img').evaluateAll(images=>Promise.all(images.map(image=>image.decode())))
    }else if(route.startsWith('start/')){
      const example=page.locator(selector).nth(count-1)
      await example.scrollIntoViewIfNeeded()
      const photo=await example.evaluateHandle(item=>item instanceof HTMLImageElement?item:item.querySelector('img'))
      await page.waitForFunction(img=>img?.complete&&img.naturalWidth>0,photo)
      await photo.evaluate(img=>img.decode())
      await photo.dispose()
    }
    if(route==='start/guide/colon'){
      await page.locator('.tg-steps button[data-index="1"]').click()
      await page.locator('.model canvas[data-backend=volume][data-quality=fine]').waitFor()
      await page.getByRole('button',{name:'종단면',exact:true}).click()
      await page.locator('.model canvas[data-pose^="90,"][data-quality=fine]').waitFor()
      await page.locator('.tg-controls .tg-primary').click()
      await page.locator('.tg-answers button').first().click()
      await page.locator('.tg-why').waitFor()
      await page.locator('.tg-quiz-head button').click()
      await page.locator('.tg-all').click()
      await page.locator('.tg-status.ok').waitFor()
    }
    if(route.includes('/crypt/abscess/')){
      assert.equal(await page.locator('.cr-turn input').inputValue(),'31')
      assert.equal(await page.locator('.cr-segment button[aria-pressed=true]').innerText(),'282 μm')
      await page.getByRole('button',{name:'PAS',exact:true}).click()
      await page.locator('.cr-plate canvas[data-quality=fine]').waitFor()
      assert.match(await page.locator('.cr-plate .cr-describe').innerText(),/인접 조직/)
    }
    if(route==='anatomy/volume/brain'){
      await page.getByRole('button',{name:'0.4 mm · 14.4 MB'}).click()
      await page.locator('.mp-panels[data-study=detail] .mp-ray canvas[data-quality=fine]').waitFor()
    }
    if(route==='slide/practice')await page.locator('.ps-plate[data-quality=fine]').waitFor()
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth+1))
    if(route.startsWith('atlas/mol/'))assert.match(await page.title(),/분자병리/)
    console.log('✓',route||'home',await page.title())
  }
  const link=url+'specimens/markers.html'
  assert.ok((await page.goto(link)).ok())
  assert.equal(await page.locator('article[id]').count(),11)
  for(const doc of ['blood','marrow','sculpt','assays']){
    const source=await page.goto(url+'specimens/'+doc+'.html')
    assert.ok(source.ok())
    assert.match(await page.locator('body').textContent(),doc==='blood'?/snkd93bnjr/:doc==='marrow'?/14933087/:doc==='assays'?/10\.7717\/peerj\.4341/:/2HYY/)
  }
  assert.ok((await page.goto(url+'specimens/cases.html')).ok())
  assert.equal(await page.locator('article[id]').count(),33)
  assert.equal(await page.locator('article li[id]').count(),197)
  assert.ok((await page.goto(url+'specimens/plexus.html')).ok())
  assert.equal(await page.locator('[id^=paper-PMC]').count(),3)
  assert.match(await page.locator('body').textContent(),/10\.26275\/whgt-j5vy/)
  assert.ok((await page.goto(url+'specimens/crypt.html')).ok())
  assert.equal(await page.locator('article[id]').count(),4)
  assert.equal(await page.locator('article li[id]').count(),17)
  assert.ok((await page.goto(url+'specimens/tissue.html')).ok())
  assert.equal(await page.locator('article[id]').count(),3)
  assert.match(await page.locator('#tubule').innerText(),/2.461632/)
  assert.ok((await page.goto(url+'specimens/barrier.html')).ok())
  assert.match(await page.locator('body').textContent(),/janelia.24164004.v1/)
  assert.ok((await page.goto(url+'wsi/collections.html')).ok())
  assert.equal(await page.locator('article[id]').count(),17)
  assert.ok((await page.goto(url+'sources.html')).ok())
  assert.equal(await page.locator('tbody tr').count(),Object.keys(JSON.parse(readFileSync('scripts/rights/media-lock.json'))).length)
  const search=page.getByLabel('자료 검색')
  await search.fill(url+'wsi/ccrcc/detail/13/19.webp')
  assert.equal(await page.locator('tbody tr:visible').count(),1)
  assert.equal(await page.locator('tbody tr:visible').getAttribute('data-term'),'by/3.0')
  await search.fill(url+'specimens/cases/papck.webp')
  await page.locator('#case-8606058').waitFor()
  await search.fill('slide-adenoma.webp')
  await page.locator('#slide-adenoma').waitFor()
  await search.fill('bm-guide-spicule.webp')
  await page.locator('#marrow').waitFor()
  await search.fill('pdb-1M17.webp')
  await page.locator('#atoms').waitFor()
  await search.fill('case-herMorph.webp')
  await page.locator('#case-6854277').waitFor()
  await search.fill('tissue-insulin.webp')
  await page.locator('#tissue-acinus').waitFor()
  await search.fill('abscess-0.webp')
  await page.locator('#colon-3d').waitFor()
  await search.fill('barrier-slit.vol')
  await page.locator('#barrier').waitFor()
  await search.fill('10.18632/oncotarget.10291')
  await page.locator('#paper-cle').waitFor()
  assert.equal(await page.locator('tbody tr:visible').getAttribute('data-term'),'by/2.5')
  console.log('✓ Source search and attribution')
  assert.deepEqual(errors,[])
}finally{
  if(errors.length||failed.length)console.log({errors:errors.slice(-9),failed:failed.slice(-5)})
  await close()
}
