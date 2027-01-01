import {courses} from '../src/tour/courses.ts'
import {tourPath} from '../src/tour/progress.ts'
import {localSite} from './localSite.mjs'
import assert from 'node:assert/strict'
const {page,url,close}=await localSite()
const live=!!process.env.VERIFY_PAGES
page.setDefaultTimeout(60000)
const errors=[],files=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{
  if(r.status()>=400)errors.push([r.status(),r.url()])
  files.push(new URL(r.url()).pathname)
})
const get=s=>page.locator(s)
const wait=s=>get(s).first().waitFor()
const button=name=>page.getByRole('button',{name,exact:true})
const btn=name=>button(name).click()
const jump=path=>page.goto(url+'#'+path,{waitUntil:'domcontentloaded'})
const route=hash=>page.waitForFunction(hash=>location.hash==='#'+hash,hash)
const pressed=async name=>assert.equal(await button(name).getAttribute('aria-pressed'),'true',name)
async function layout(){
  const issues=await page.evaluate(()=>{
    const sel='body,.tg-library,.tg-choices,.tg-choices button,.tg-intro,.tg-steps,.tg-steps button,.tg-result,.tg-note,.sh-title,.tg-bar,.tg-controls,.tg-target,.tg-quiz,.tg-quiz-body,.tg-answers button,.tg-quiz-head,.tg-why,.tg-actions,.dock .section-head'
    return [...document.querySelectorAll(sel)].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.clientWidth,e.scrollWidth])
  })
  assert.deepEqual(issues,[])
}

async function direct(route=''){
  await page.goto('about:blank')
  await page.goto(url+(route?'#'+route:''),{waitUntil:'domcontentloaded'})
}
const sheet='.tg-quiz[open]',onExam=()=>get(sheet)
const bar=()=>get('.tg-bar')
const click=s=>get(s).first().click()
const position=async index=>page.waitForFunction(i=>document.querySelector('.tg-all strong')?.textContent===(i+1)+' / 4',index)
const ready=async path=>{
  await wait('.tg-bar[data-origin="'+path+'"]')
  let current=path.split('/').slice(0,3).join('/')
  if(current.endsWith('/stains'))current=current.slice(0,-7)
  const target=path.startsWith('anatomy/plexus/')?(path.includes('/spot-')?'.px-optical canvas[data-source=native]':'.px-photo canvas[data-quality=fine]'):
    path.startsWith('slide/')?'.ps-pane[data-slide='+path.slice(6)+'] .ps-plate[data-quality=fine]':
    path==='GI-01'?'.model canvas[data-quality=fine][data-backend=volume]':
    path.includes('/stains')?'.td-field[data-state=ready]':
    path.startsWith('anatomy/tissue/')?'.gb-work[data-level='+path.split('/')[2]+'] .gb-solid canvas[data-quality=fine]':
    path.startsWith('anatomy/barrier/')?'.gb-volume canvas[data-quality=fine]':
    path.startsWith('atlas/read/')?'.rb-field img':
    path.startsWith('atlas/stain/')?'.as-field[data-state=ready]':
    path.startsWith('atlas/hem/')?'.rb-hem-row .mr-crop':
    path.startsWith('atlas/cases/')?'.dx-pane[data-item='+path.split('/')[3].split('~')[0]+'] .dx-field[data-state=ready]':
    path.includes('/pathway/')?'.mc-stage canvas[data-quality=fine]':
    path.startsWith('atlas/mol/')?'canvas[data-id="'+path.split('/')[2]+'"][data-quality=fine]':
    path.includes('/section/')?'.bf-spatial canvas[data-quality=fine]':'.bf-original img[data-state=ok]'
  if(path.startsWith('anatomy/')&&!path.startsWith('anatomy/plexus/')){
    if(!path.includes('/stains')){
      await wait('.gb-plane')
      if(await get('.gb-tabs').isVisible())await btn('3D 재구성')
    }
  }
  await get(target).first().waitFor({state:'attached'})
  assert.ok(new URL(page.url()).hash.startsWith('#'+current),page.url())
  if(path.includes('~')){
    const [sel,attr]=path.includes('/stain/')?['.as-pane','data-plate']:['.dx-pane','data-item']
    const photos=path.split('/')[3].split('~')
    assert.deepEqual(await get(sel).evaluateAll((els,attr)=>els.map(n=>n.getAttribute(attr)),attr),photos)
  }
  if(path.startsWith('atlas/read/'))await page.waitForFunction(()=>[...document.querySelectorAll('.rb-field img')].every(e=>e.naturalWidth))
  if(path==='GI-01'){
    await pressed('모형의 절단면 표시')
    await btn('종단면')
    await wait('.model canvas[data-pose^="90,"][data-quality=fine]')
    await btn('모형의 절단면 표시')
    await wait('.model canvas[data-quality=fine]')
    await btn('모형의 절단면 표시')
    await wait('.model canvas[data-quality=fine]')
  }
  const overlap=await page.evaluate(()=>{
    const bar=document.querySelector('.tg-bar')
    const top=bar.parentElement.querySelector('.ps-desktop,.topbar,.ha-top,.rb-path,.bf-title,.lp-title')
    return !top||top.getBoundingClientRect().top<bar.getBoundingClientRect().bottom-1
  })
  assert.equal(overlap,false,path+' top toolbar covered')
  await layout()
}
try{
  await direct()
  await wait('.ix-home')
  assert.equal(await get('canvas,dialog[open],.tg-library,.tg-bar').count(),0)
  assert.equal(files.some(f=>/\/(?:Tours|courses|StepBar|patho-ui-detail)-/.test(f)),false)
  assert.equal(await get('.sh-walk').count(),0)
  await page.goto(url+'#start/guide')
  await wait('.tg-library')
  assert.equal(await get('.tg-choices button').count(),7)
  assert.equal(await get('.tg-steps li').count(),4)
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('.tg-choices img')).every(el=>el.naturalWidth))
  assert.equal(files.some(f=>/\/wsi\/|\.vol$|\/cases\/|\/(?:Studio|HumanAtlas|Laboratory|StepBar|Resident|CaseViewer|Blood)-/.test(f)),false)
  console.log('Topic list opened without a slide, volume, renderer or full-size case')
  for(const width of [320,360,375,414,525,720,760,761,800,890,1024,1280,1440]){
    await page.setViewportSize({width,height:width>800?900:812})
    await layout()
  }
  for(const w of (process.env.MOBILE_ONLY?[390]:[1440,390])){
    await page.setViewportSize({width:w,height:w===390?844:900})
    for(const [k,c] of courses.entries()){
      await direct(tourPath(c.id))
      await wait('.tg-library')
      assert.match(await get('.tg-intro').innerText(),new RegExp(c.topic))
      if(await get('.tg-note button').count()){
        await click('.tg-note button')
        await get('.tg-note').getByRole('button',{name:'지우기',exact:true}).click()
      }
      await click('.tg-intro button')
      for(const [i,s] of c.steps.entries()){
        if(process.env.VERBOSE)console.log(w,c.id,s.path)
        await position(i)
        await ready(s.path)
        assert.equal((await get('.tg-target').textContent()).includes(s.instruction),true)
        await click('.tg-controls .tg-primary')
        await wait(sheet)
        assert.equal(await onExam().locator('h2').innerText(),s.question)
        if((i+k)%3===0){
          await page.keyboard.press('Escape')
          await onExam().waitFor({state:'detached'})
          assert.equal(await bar().count(),1)
          await click('.tg-controls .tg-primary')
        }
        const choice=i===1&&w===1440?(s.answer+1)%3:s.answer
        await onExam().locator('.tg-answers button').nth(choice).click()
        assert.equal((await onExam().locator('[data-status=correct]').innerText()).includes(s.options[s.answer]),true)
        assert.equal((await onExam().locator('.tg-why').innerText()).includes(s.reason),true)
        await layout()
        await click('.tg-actions .tg-primary')
      }
      await wait('.tg-result')
      assert.match(await get('.tg-result').innerText(),w===1440?/정답 3 \/ 4/:/정답 4 \/ 4/)
      assert.equal(await get('.tg-bar,.tg-quiz').count(),0)
      console.log(w,c.id,'all renderers, controls and question results')
    }
  }
  await direct('start/guide/blood')
  await click('.tg-steps button[data-index="1"]')
  await position(1)
  await ready(courses[3].steps[1].path)
  await click('.tg-controls button[aria-label="다음 단계"]')
  await position(2)
  await page.goBack()
  await position(1)
  await page.goForward()
  await position(2)
  await page.reload({waitUntil:'domcontentloaded'})
  await position(2)
  await page.getByRole('button',{name:'이 화면에서 안내만 끄기',exact:true}).click()
  await bar().waitFor({state:'detached'})
  assert.equal(await get('main.resident').count(),1)
  await page.reload({waitUntil:'domcontentloaded'})
  await wait('main.resident')
  assert.equal(await bar().count(),0)
  await direct('start/guide/colon')
  await click('.tg-steps button[data-index="0"]')
  await position(0)
  await ready('slide/mucosa')
  await click('.tg-controls button[aria-label="처음 시야로 돌아가기"]')
  await position(0)
  await ready('slide/mucosa')
  await click('.tg-all')
  await wait('.tg-library')
  await page.setViewportSize({width:320,height:668})
  await click('.tg-steps button[data-index="1"]')
  await ready('GI-01')
  await get('.tg-controls .tg-primary').click()
  await onExam().locator('.tg-answers button').first().click()
  await layout()
  await click('.tg-actions button:first-child')
  await get('.tg-controls button[aria-label="이전 단계"]').click()
  await position(0)
  await btn('실습 순서와 기록')
  await wait('.tg-library')
  await page.evaluate(()=>{location.hash='start'})
  await wait('.ix-home')
  assert.equal(await get('.tg-bar,.tg-library,canvas').count(),0)
  await direct('slide/mucosa')
  await wait('.ps-plate[data-quality=fine]')
  assert.equal(await bar().count(),0)
  assert.deepEqual(errors,[])
  console.log('Previous, next, reload, reset, dismiss in place, standalone slide and fresh home')
}finally{await close()}
