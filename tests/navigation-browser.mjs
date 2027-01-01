import assert from 'node:assert/strict'
import {localSite} from './localSite.mjs'
const {page:p,url,close}=await localSite()
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})
p.setDefaultTimeout(process.env.VERIFY_PAGES?45000:14000)
const get=s=>p.locator(s)
const step=async(path,selector)=>{
  await p.goto(url+'#'+path,{waitUntil:'domcontentloaded'})
  await get(selector).first().waitFor()
}
const nav=path=>get('.site-nav nav a[href="#'+path+'"]').click()
const frame=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
const top=()=>get('.sh-scroll').evaluate(el=>el.scrollTop)
const near=(a,b)=>assert.ok(Math.abs(a-b)<3,'scroll '+a+' vs '+b)
const active=async path=>{
  const selected=get('.site-nav nav a[aria-current=page]')
  assert.equal(await selected.count(),1)
  assert.equal(await selected.getAttribute('href'),'#'+path)
  assert.equal(await get('dialog[open]').count(),0)
}
// Reproduce a throttled background tab without relying on a slow machine.
// Hold the next animation frame until the fine render has been requested.
async function delayedPreview(control,canvas,field){
  const before=Number(await canvas.getAttribute('data-'+field))
  const lag=await control.evaluate(async (button,{before,field})=>{
    const raf=window.requestAnimationFrame,cancel=window.cancelAnimationFrame,post=Worker.prototype.postMessage
    const queued=new Map(),sent=[]
    let held=0
    try{
      window.requestAnimationFrame=fn=>{queued.set(--held,fn);return held}
      window.cancelAnimationFrame=id=>{if(!queued.delete(id))cancel.call(window,id)}
      Worker.prototype.postMessage=function(message,...rest){
        if(message?.[field]>before)sent.push(message.fine)
        return post.call(this,message,...rest)
      }
      button.click()
      const begin=performance.now()
      while(!sent.includes(true)&&performance.now()-begin<5000)await new Promise(r=>setTimeout(r,20))
      window.requestAnimationFrame=raf
      for(const callback of queued.values())callback(performance.now())
      return {held:-held,sent}
    }finally{
      window.requestAnimationFrame=raf
      window.cancelAnimationFrame=cancel
      Worker.prototype.postMessage=post
    }
  },{before,field})
  assert.ok(lag.held>0)
  assert.deepEqual(lag.sent,[true])
  await canvas.page().waitForFunction(({c,field,before})=>c.dataset.quality==='fine'&&Number(c.dataset[field])>before,
    {c:await canvas.elementHandle(),field,before})
}
try{
  await p.setViewportSize({width:1024,height:625})
  await step('atlas','.ix-chapter')
  await active('atlas')
  const book=get('.ix-chapter[data-chapter=GU] [data-key=kidney]')
  await book.scrollIntoViewIfNeeded()
  const pos=await top()
  assert.ok(pos>50)
  await book.click()
  await get('.su-pagebar').waitFor()
  await p.goBack()
  await book.waitFor()
  near(await top(),pos)
  await p.goForward()
  await get('.su-pagebar').waitFor()
  await active('atlas')
  await get('.su-subtopics [data-topic=GU-03]').click()
  await get('.su-row [data-path="slide/ccrcc"]').click()
  await get('.ps-pane[data-slide=ccrcc]').waitFor()
  await active('start/slides')
  await p.keyboard.press('Control+k')
  const search=get('.sh-search input')
  await search.waitFor()
  assert.ok(await search.evaluate(el=>el===document.activeElement))
  await search.fill('호산구')
  await get('.su-matches button').first().click()
  await get('.su-row [data-path="blood/eosinophil/model"]').waitFor()
  assert.ok(!decodeURIComponent(p.url()).includes('호산구'))
  assert.ok(!JSON.stringify(await p.evaluate(()=>history.state)).includes('호산구'))
  await get('.site-return').click()
  await get('.su-matches').waitFor()
  assert.equal(await search.inputValue(),'호산구')
  await search.fill('비뇨기계')
  await get('.su-matches button').first().waitFor()
  assert.equal(await get('.sh-nothing').count(),0)
  await search.press('Enter')
  await get('[data-chapter=GU] [data-key=kidney]').waitFor()
  assert.equal(new URL(p.url()).hash,'#atlas/index/systems/GU')
  await search.fill('세뇨관')
  await search.press('Enter')
  await get('.su-subtopics [data-topic=GU-02][aria-pressed=true]').waitFor()
  console.log('History, precise subtopic, keyboard search and in-memory return passed')

  await nav('anatomy/list')
  const grid=get('.ha-grid')
  await grid.waitFor()
  await active('anatomy/list')
  const filter=get('[aria-label="계통 필터"]')
  await filter.selectOption({label:'신장·요로'})
  await grid.locator('button').filter({hasText:'왼쪽 신장'}).first().click()
  await get('.ha-render[data-model=kidney]').waitFor()
  await get('.ha-top button').filter({hasText:'장기 목록'}).click()
  await grid.waitFor()
  assert.equal(await filter.inputValue(),'신장·요로')
  await filter.selectOption('')
  await grid.locator('button').last().scrollIntoViewIfNeeded()
  const scroll=await grid.evaluate(el=>el.scrollTop)
  assert.ok(scroll>80)
  await grid.locator('button').last().click()
  await get('.ha-render').waitFor()
  await p.goBack()
  await grid.waitFor()
  near(await grid.evaluate(el=>el.scrollTop),scroll)
  const term=get('[aria-label="장기와 구조 검색"]')
  await term.fill('kidney')
  await grid.locator('button').filter({hasText:'왼쪽 신장'}).first().click()
  await get('.ha-render[data-model=kidney]').waitFor()
  await get('.ha-top select[aria-label="장기 선택"]').selectOption('heart')
  await get('.ha-render[data-model=heart]').waitFor()
  await get('.ha-top button').filter({hasText:'장기 목록'}).click()
  await grid.waitFor()
  assert.equal(await term.inputValue(),'kidney')
  console.log('Anatomy filter, scroll, search across multiple specimens passed')

  await step('start/models/large-intestine','.sh-item[data-id=models-GI-03]')
  const models=get('[aria-label="모델 주제 선택"]')
  assert.equal(await models.inputValue(),'colon')
  await models.selectOption('L-06')
  assert.equal(await get('.sh-filters button').filter({hasText:'3D 조직 절단'}).count(),0)
  await models.selectOption('kidney')
  await p.reload()
  await get('.sh-item[data-id=models-GU-02]').waitFor()
  assert.equal(await models.inputValue(),'kidney')
  await nav('start/digital')
  await get('.dp-row').first().waitFor()
  await active('start/digital')
  await get('.dp-row [href="#start/digital/theory/identity"]').click()
  await get('.dt-chapter').waitFor()
  await get('.sh-scroll').evaluate(el=>el.scrollTop=370)
  const theory=await top()
  assert.ok(theory>125)
  await get('.dp-current [href="#start/digital/identity"]').evaluate(el=>el.click())
  await get('.dx-desk[data-lab=identity]').waitFor()
  near(await top(),0)
  await p.goBack()
  await get('.dt-chapter').waitFor()
  await frame()
  near(await top(),theory)
  console.log('Legacy organ links and independent digital reading positions passed')

  await p.setViewportSize({width:340,height:700})
  for(const [route,selector] of [['slide','.sh-item'],['cut','.ix-entry'],['anatomy/unit','.hu-grid'],['anatomy/cell','.ha-grid'],['atlas/index','.ix-chapter']]){
    await step(route,selector)
    assert.equal(await get('canvas,dialog[open]').count(),0,route)
  }
  for(const path of [
    'start/topic/kidney/GI-01','start/topic/not-here','atlas/index/systems/L','start/digital/theory/not-here',
    'anatomy/not-here','anatomy/unit/not-here','anatomy/cell/999','anatomy/series/not-here',
    'anatomy/volume/not-here','anatomy/tissue/not-here','anatomy/crypt/not-here','anatomy/plexus/not-here',
    'atlas/read/not-here','atlas/hem/not-here','atlas/cases/not-here','atlas/mol/not-here','atlas/stain/not-here','atlas/not-here',
    'cut/not-here','slide/not-here','slide/kidney~not-here','wsi/not-here','volume/not-here',
    'blood/not-here','marrow/not-here','panel/not-here','model/not-here','not-here'
  ]){
    await step(path,'.site-missing')
    assert.equal(await get('canvas,dialog[open]').count(),0,path)
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),path)
    await get('.site-missing a[href="#start/search"]').click()
    await search.waitFor()
  }
  console.log('Collection aliases and invalid links do not silently open unrelated specimens')
  await p.setViewportSize({width:1280,height:810})
  await step('atlas/read/ccrcc','.rb-article .rb-field')
  await get('.rb-path .rb-related').click()
  await get('.su-page[data-subject=kidney][data-focus=GU-03]').waitFor()
  await get('.su-row [data-path="atlas/cases/papillary"]').click()
  await get('.rb-path .rb-related').click()
  await get('.su-page[data-subject=kidney][data-focus=GU-03]').waitFor()
  await step('wsi/ccrcc','.reference canvas[data-quality=fine]')
  await active('start/slides')
  assert.equal(await get('.topbar h1').textContent(),'신장 종양')
  assert.match(await get('.topbar .english').textContent(),/참고 모형 · 신장 종양/)
  assert.equal(await get('.organ-select select').inputValue(),'GU-03')
  await get('.other-scan').click()
  await get('.reference .scan-map img[src*="/kidney/"]').waitFor({state:'attached'})
  await p.waitForURL(url+'#wsi/kidney')
  assert.equal(await get('.organ-select select').inputValue(),'GU-01')
  await get('.other-scan').click()
  await p.waitForURL(url+'#wsi/ccrcc')
  assert.equal(await get('.organ-select select').inputValue(),'GU-03')
  assert.equal(await p.title(),'신장 종양 · 모형 대조 · Patho Slide')
  await get('.organ-bar [aria-label="주제 자료"]').click()
  await get('.su-page[data-subject=kidney][data-focus=GU-03] .su-row [data-path="slide/ccrcc"]').waitFor()
  await active('atlas')
  await step('slide/ccrcc','.ps-pane[data-slide=ccrcc]')
  await get('.ps-model button').filter({hasText:'모의 절단'}).click()
  await get('.ct-desk[data-topic=GU-03]').waitFor()
  await active('anatomy/list')
  await step('wsi/adenoma','.reference canvas[data-quality=fine]')
  assert.equal(await get('.topbar h1').textContent(),'관융모샘종')
  await get('[aria-label="실제 표본 닫기"]').click()
  await p.waitForURL(url+'#GI-01')
  await active('atlas')
  console.log('Whole-slide identity, related pathology and reference model transitions passed')
  await step('anatomy/barrier/slit','.gb-solid canvas[data-quality=fine]')
  await delayedPreview(get('.gb-work [title="3D 시점 초기화"]'),get('.gb-solid canvas'),'serial')
  await step('anatomy/plexus/donor','.px-space canvas[data-quality=fine]')
  await delayedPreview(get('.px-channel').first(),get('.px-space canvas'),'seq')
  await nav('start')
  await get('.ix-home').waitFor()
  assert.equal(await get('canvas').count(),0)
  console.log('Late previews cannot overwrite a settled barrier or plexus render')
  assert.deepEqual(errors,[])
}finally{
  await close()
}
