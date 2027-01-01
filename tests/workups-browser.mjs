import {localSite} from './localSite.mjs'
import assert from 'node:assert/strict'
const {page,url,close}=await localSite()
const live=!!process.env.VERIFY_PAGES
page.setDefaultTimeout(live?55000:16000)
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
    const sel='body,.sh-groups,.sh-shortcuts,.sh-item,.sh-open,.sh-kind,.sh-scores,.rb-tabs,.rb-choice,.rb-header,.rb-body,.rb-article,.ig-nav,.ig-mobile,.ig-nav button,.ig-prompt,.ig-question,.ig-label,.ig-reason,.ig-answers,.ig-answers button,.as-bar,.as-view,.dx-field,.dx-hint,.dx-picker,.ig-report,.ig-report dd,.rb-links'
    return [...document.querySelectorAll(sel)].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.clientWidth,e.scrollWidth])
  })
  assert.deepEqual(issues,[])
}
async function dims(node){
  const b=await node.boundingBox()
  return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width,h:b.height}
}

import {workups} from '../src/cases/workups.ts'
import {revisit} from '../src/cases/thumbs.ts'
import {scoreKey} from '../src/cases/score.ts'
const resize=async(w,h=830)=>{
  await page.setViewportSize({width:w,height:h})
  await frames()
  await layout()
}
const exercise=id=>get('.sh-item[data-id="cases-'+id+'"] .sh-open')
const frames=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
const stages=get('.ig-nav>button')
async function check(id,j){
  const data=workups[id].steps[j]
  await route(revisit(id,j))
  for(const key of data.pair)await wait('.dx-pane[data-item="'+key+'"] .dx-field[data-state=ready]')
  assert.equal(await get('.ig-prompt').textContent(),data.focus)
  assert.equal(await get('.ig-mobile select').inputValue(),String(j))
  assert.equal(await get('.ig-observation span').textContent(),data.reason)
  assert.equal(await get('.ig-answers,.ig-reason').count(),0)
  assert.deepEqual(await get('.ig-report dd').allTextContents(),[workups[id].why,workups[id].control,workups[id].limit])
  assert.equal(await stages.nth(j).getAttribute('aria-current'),'step')
  await layout()
}
try{
  await jump('start/mol')
  await wait('.sh-item')
  assert.equal(await get('.sh-item').count(),31)
  assert.equal(files.some(f=>f.includes('CaseViewer-')||f.includes('/specimens/cases/')||f.endsWith('.vol')),false)
  await get('.sh-groups button').nth(2).click()
  assert.equal(await get('.sh-item').count(),14)
  await get('.sh-groups button').nth(1).click()
  assert.equal(await get('.sh-item').count(),17)
  const id='her2-blocks'
  await exercise(id).click()
  await check(id,0)
  assert.equal(await get('.rb-path select option').count(),17)
  assert.equal(await get('.dx-hint').count(),2)
  assert.equal(await get('.dx-example').count(),0)
  await btn('예시 위치')
  await wait('.dx-example')
  assert.equal(await get('.dx-hint').count(),2)
  await btn('예시 위치')
  await btn('명칭 가리기')
  assert.equal(await get('.ig-answers,.ig-nav,.ig-report,.dx-dye,.dx-hint').count(),0)
  await btn('명칭·해설 보기')
  await stages.nth(1).click()
  await check(id,1)
  await stages.nth(2).click()
  await check(id,2)
  await wait('.ig-report dd')
  assert.match(await get('.ig-report').innerText(),/2\.19/)
  assert.match(await get('.ig-report a').first().getAttribute('href'),/PMC6854277/)
  await page.reload({waitUntil:'domcontentloaded'})
  await check(id,2)
  assert.equal(await get('.ig-answers,.sh-scores').count(),0)
  await get('.dx-pane select').first().selectOption('adh')
  await wait('.dx-pane[data-item=adh]')
  assert.match(await get('.ig-prompt').innerText(),/비교할 검사 조합/)
  assert.equal(await get('.ig-report').count(),0)
  await stages.first().click()
  await check(id,0)
  await btn('분자 3D · 1N8Z')
  await wait('.rb-workups button')
  await get('.rb-workups button').filter({hasText:'두 조직 블록'}).click()
  await check(id,0)
  console.log('Direct findings, reload, selective loading, linked model, manual pair and back to investigation')
  let count=0
  for(const [k,w] of Object.entries(workups)){
    await jump(revisit(k,0))
    for(let j=0;j<w.steps.length;j++){
      await check(k,j)
      count++
      if(j+1<w.steps.length)await stages.nth(j+1).click()
    }
  }
  assert.equal(count,68)
  const log=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),scoreKey)
  assert.equal(log,null,'reading an observation should not save a score')
  console.log('All',count,'steps, data pair links, explanations and 17 reports checked')
  await jump('atlas/cases/colon-mmr')
  await check('colon-mmr',0)
  for(const w of [1850,1440,1366,1160,998,840,820,801,790,735,621,560,448,390,365,360,320])await resize(w,w===840?390:844)
  await btn('뒤 단계')
  await check('colon-mmr',1)
  await btn('도구')
  await btn('예시 위치')
  await wait('.dx-hint')
  await layout()
  await btn('도구')
  await get('.ig-mobile select').selectOption('5')
  await check('colon-mmr',5)
  await layout()
  await btn('검사 판독 목록')
  await route('start/pairs/lab')
  await wait('.sh-item')
  assert.equal(await get('.sh-item').count(),17)
  await jump('start/stain')
  await btn('분자검사 판독')
  await route('start/mol/lab')
  await wait('.sh-item')
  assert.equal(await get('.sh-item').count(),17)
  await layout()
  await exercise('colon-mmr').click()
  await check('colon-mmr',0)
  await page.keyboard.press('Escape')
  await wait('.sh-item')
  await resize(390,844)
  await btn('다크 모드')
  await exercise('alk-pairs').click()
  await check('alk-pairs',0)
  await btn('뒤 단계')
  await check('alk-pairs',1)
  await layout()
  assert.deepEqual(errors,[])
  console.log('17 sizes, phone controls, dark mode, direct stage and study selection passed')
}finally{await close()}
