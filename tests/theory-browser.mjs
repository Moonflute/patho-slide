import {localSite} from './localSite.mjs'
import assert from 'node:assert/strict'
import {contents,pageOf} from '../src/digital/book/index.ts'

const {page:p,url,close}=await localSite()
p.setDefaultTimeout(process.env.VERIFY_PAGES?45000:13000)
const errors=[],files=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('response',r=>{files.push(r.url());if(r.status()>=400)errors.push([r.status(),r.url()])})
const $=s=>p.locator(s)
const chapter=id=>$('[data-chapter="'+id+'"]')
const button=name=>p.getByRole('button',{name,exact:true})
const snap=async label=>{
  if(process.env.CAPTURE)await p.screenshot({path:process.env.CAPTURE+'/'+label+'.png'})
}
async function check(width){
  await p.setViewportSize({width,height:width<650?812:880})
  await p.evaluate(()=>document.fonts.ready)
  const issues=await p.evaluate(()=>{
    const sel='.sh-scroll,.dt-layout,.dt-column,.dt-directory,.dt-main,.dt-turn,.dp-catalog,.dp-row,.dp-current,.dt-chapter :is(div,table,p,h2,h3,a,th,td,summary)'
    return [...document.querySelectorAll(sel)].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2)
      .map(el=>[el.tagName,el.className,el.clientWidth,el.scrollWidth,el.textContent.slice(0,25)])
  })
  assert.deepEqual(issues,[],p.url()+' · '+width+' '+JSON.stringify(issues))
}
try{
  await p.goto(url+'#start/digital',{waitUntil:'networkidle'})
  await $('.dp-catalog').waitFor()
  const links=await $('.dp-row a').evaluateAll(nodes=>nodes.map(a=>a.hash))
  assert.deepEqual(links,contents.flatMap(({id})=>[pageOf(id),'#start/digital/'+id]))
  assert.ok(!files.some(x=>x.includes('/Reader-')))
  await check(1366)
  await snap('contents')
  await $('.dp-row a').first().click()
  await chapter('identity').waitFor()
  assert.equal(await $('.dt-list a').count(),16)
  for(const [i,c] of contents.entries()){
    await chapter(c.id).waitFor()
    await p.waitForFunction(name=>document.title.startsWith(name),c.name)
    assert.equal(await $('.dt-main h2').textContent(),c.title)
    assert.equal(await $('.dt-sources a').count(),c.sources.length)
    assert.equal(await $('.dt-review p').textContent(),c.review[1])
    assert.equal(await $('.dp-current a').last().getAttribute('href'),'#start/digital/'+c.id)
    assert.equal(await $('.dp-current select').inputValue(),c.id)
    assert.equal(await $('.dp-current a').first().getAttribute('aria-current'),'page')
    if(i===8)await button('다크 모드').click()
    for(const w of [320,390,760,845,1366]){
      await check(w)
      if(['identity','mil','train','coords'].includes(c.id)&&[390,1366].includes(w))await snap(c.id+w)
    }
    if(await $('.dt-figure').count()){
      await $('.dt-figure').scrollIntoViewIfNeeded()
      await snap(c.id+'-graph')
    }
    if(i+1<contents.length)await $('.dt-turn a').last().click()
  }
  console.log('16 chapters · 80 layouts · 16 matching labs')
  assert.ok(!files.some(x=>/\/wsi\/|\/specimens\/|Workbench-|\.vol$|\.wasm$/.test(x)),'No media downloads while reading')
  await button('라이트 모드').click()
  await check(390)
  await $('.dt-show').click()
  const search=$('.dt-search input')
  await search.fill('HoVer-Net')
  assert.equal(await $('.dt-list a').count(),1)
  await search.press('Enter')
  await chapter('segment').waitFor()
  await $('.dt-outline>button').click()
  await $('.dt-outline>div button').last().click()
  assert.ok(await $('.sh-scroll').evaluate(e=>e.scrollTop>0))
  await $('.dt-review summary').click()
  await $('.dt-review p').waitFor()
  await $('.dt-actions button').click()
  await $('.dp-current a').last().click()
  await $('.dx-desk[data-lab=segment] .dx-panel').waitFor()
  await button('이진화').click()
  const before=await $('.dx-result').textContent()
  await $('.dp-current a').first().click()
  await chapter('segment').waitFor()
  await check(390);await snap('theory-mobile')
  await check(1366);await snap('theory-desktop')
  assert.equal(await $('dialog[open],.dx-desk:visible').count(),0)
  await p.goBack()
  await $('.dx-desk[data-lab=segment]:visible').waitFor()
  assert.equal(await button('이진화').getAttribute('aria-pressed'),'true')
  assert.equal(await $('.dx-result').textContent(),before)
  await $('.dp-current a').first().click()
  await $('.dt-directory').waitFor()
  assert.equal(p.url(),url+pageOf('segment'))
  await p.reload({waitUntil:'domcontentloaded'})
  await chapter('segment').waitFor()
  assert.deepEqual(errors,[])
  console.log('Index search · deep links · subheadings · references · exercise state retained')
}finally{if(errors.length)console.log(errors.slice(-4));await close()}
