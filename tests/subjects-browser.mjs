import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {localSite} from './localSite.mjs'
import {parsePlan} from '../src/catalog.ts'
import {buildMenus} from '../src/start/menu.ts'
import {buildSubjects} from '../src/start/subjects.ts'
const topics=parsePlan(readFileSync('PLAN.md','utf8'))
const {index,data,lookup,outline}=buildSubjects(topics,buildMenus(topics).all)
const names=Object.fromEntries(outline.flatMap(p=>p.chapters.flatMap(c=>c.units.flatMap(u=>u.entries.map(t=>[t.id,t.name])))))
const {page:p,url,close}=await localSite()
const errors=[],files=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('response',r=>{files.push(r.url());if(r.status()>=400)errors.push([r.status(),r.url()])})
p.setDefaultTimeout(process.env.VERIFY_PAGES?45000:16000)
const loc=s=>p.locator(s)
const press=(s,name)=>loc(s).getByRole('button',{name,exact:true}).click()
const wait=selector=>loc(selector).first().waitFor()
const active=(key,part)=>wait('.su-page[data-subject="'+key+'"]'+(part?'[data-focus="'+part+'"]':':not([data-focus])'))
const open=path=>loc('.su-row button[data-path="'+path+'"]').click()
const back=async key=>{await loc('.site-return').click();await active(key)}
const nav=path=>loc('.site-nav nav a[href="#'+path+'"]').click()
async function layout(){
  const issues=await p.evaluate(()=>{
    const sel='.site-nav,.sh-scroll,.sh-frame,.su-workspace,.ix-trail,.ix-rail,.su-page,.su-register,.su-row,.su-matches,.su-filter,.su-feature,.su-subtopics,.ps-menubar,.ct-header,.topbar'
    return [...document.querySelectorAll(sel)].filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth+2).map(el=>[el.className,el.clientWidth,el.scrollWidth])
  })
  assert.deepEqual(issues,[],p.url()+' '+JSON.stringify(issues))
}
const shoot=async name=>{
  if(process.env.CAPTURE)await p.screenshot({path:process.env.CAPTURE+'/'+name+'.png'})
}
try{
  await p.goto(url)
  await wait('.ix-main')
  if(process.env.VERIFY_PAGES)assert.ok(readFileSync('dist/index.html','utf8').includes(await loc('script[type=module]').getAttribute('src')))
  assert.equal(await loc('.ix-system').count(),16)
  assert.ok(!files.some(s=>/SubjectView-|\/wsi\/|\.vol$|\.wasm$/.test(s)))
  await nav('atlas')
  await wait('.ix-entry')
  assert.equal(await loc('.ix-entry').count(),159)
  await loc('.ix-entry [data-key=L-06]').click()
  await active('L-06')
  await nav('start')
  await loc('.ix-system [data-key=kidney]').click()
  await active('kidney')
  await loc('.su-feature img').evaluateAll(imgs=>Promise.all(imgs.map(i=>i.decode())))
  await shoot('kidney')
  await layout()
  await press('.su-row','표본 목록')
  await press('.su-cross','신장 관련 자료 모아보기')
  await active('kidney')
  await open('anatomy/barrier')
  await wait('.gb-work')
  assert.equal(await loc('dialog[open]').count(),0)
  await p.keyboard.press('Escape')
  await p.waitForURL('**/#start/topic/kidney')
  await open('slide/kidney')
  await wait('.ps-plate[data-quality=fine]')
  await layout()
  await back('kidney')
  await open('cut/GU-01')
  await wait('.ct-desk[data-topic="GU-01"]')
  await layout()
  await back('kidney')
  await nav('start')
  await press('.ix-types','세포')
  await press('.ix-sections','과립구')
  await active('L-06')
  await loc('.su-row[aria-label="골수 소견"] [aria-expanded=false]').click()
  assert.equal(await loc('section[aria-label="골수 소견"] [data-path]').count(),18)
  assert.equal(await loc('[data-path="atlas/hem/basophilic_erythroblast"]').count(),0)
  await open('volume/L-06')
  await wait('.micro canvas[data-quality=fine]')
  await back('L-06')
  assert.equal(await loc('section[aria-label="골수 소견"] [data-path]').count(),18)
  await loc('.su-filter button').filter({hasText:'구조와 단면'}).click()
  assert.equal(await loc('.su-row[aria-label="도말 사진"]').count(),0)
  assert.equal(await loc('.su-row[aria-label="3D 세포"]').count(),1)
  await loc('.su-filter button').first().click()
  await press('.su-matches','호중구')
  await active('neutrophil')
  assert.equal(await loc('[data-path="blood/neutrophil/model"]').count(),1)
  console.log('Subject → slide, cut, atlas, cell model → original subject passed')
  const search=p.getByRole('searchbox',{name:'통합 검색'})
  await search.fill('콩팥')
  await press('.su-matches','신장')
  await active('kidney')
  await search.fill('mitochondria')
  await search.press('Enter')
  await active('C-06')
  await search.fill('술잔세포')
  await search.press('Enter')
  await active('L-02')
  await p.setViewportSize({width:390,height:844})
  await open('L-02')
  await wait('.cell-caption')
  await wait('.cells canvas[data-quality=fine]')
  await shoot('goblet')
  await layout()
  await back('L-02')
  await nav('start')
  await loc('.ix-system [data-key=colon]').click()
  await active('colon')
  await layout()
  console.log('Search aliases, exact term Enter and mobile subject picker passed')

  // Each grouped subject and each narrower topic must render the exact
  // directory subset on its own public URL, even after another volume loaded.
  const all=index.map(s=>[s.key,null]).concat(Object.keys(data.focus).map(id=>[lookup[id],id]))
  let checked=0
  for(const [i,[key,id]] of all.entries()){
    const width=[320,360,390,720,721,768,900,1024,1140,1366,1536][i%11]
    await p.setViewportSize({width,height:790})
    await p.goto(url+'#start/topic/'+key+(id?'/'+id:''),{waitUntil:'domcontentloaded'})
    await active(key,id)
    const subset=id?data.focus[id]:data.pages[key].groups.flatMap(([,ids])=>ids)
    const expected=subset.map(j=>data.links[j].path).sort()
    const rendered=await loc('.su-page').evaluate(async e=>{
      await Promise.all([...e.querySelectorAll('img')].map(img=>img.decode()))
      for(const b of e.querySelectorAll('.su-more[aria-expanded=false]'))b.click()
      await new Promise(r=>requestAnimationFrame(r))
      return {
        paths:[...e.querySelectorAll('.su-row button[data-path]')].map(b=>b.dataset.path).sort(),
        count:e.querySelector('.su-pagebar small').textContent,
        blocked:e.querySelectorAll('dialog[open],canvas,button:disabled').length,
        title:e.querySelector('.su-pagebar h2').firstChild.textContent
      }
    })
    assert.equal(rendered.title,id?names[id]:index.find(s=>s.key===key).name,key)
    assert.equal(rendered.blocked,0,key)
    assert.equal(rendered.count,'자료 '+expected.length+'개',key)
    assert.deepEqual(rendered.paths,expected,key+' '+(id??''))
    assert.ok(expected.length>0)
    await layout()
    checked+=expected.length
  }
  console.log(index.length,'subject pages,',Object.keys(data.focus).length,'focused topics,',checked,'rendered resource links matched')
  assert.deepEqual(errors,[])
}finally{await close()}
