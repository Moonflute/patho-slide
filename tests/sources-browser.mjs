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
    const sel='body,nav,form,table,tbody,tbody tr'
    return [...document.querySelectorAll(sel)].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.clientWidth,e.scrollWidth])
  })
  assert.deepEqual(issues,[])
}
async function dims(node){
  const b=await node.boundingBox()
  return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width,h:b.height}
}

import {readFileSync} from 'node:fs'
const lock=JSON.parse(readFileSync('scripts/rights/media-lock.json'))
try{
  await page.goto(url+'#slide/mucosa')
  await page.getByRole('menuitem',{name:'도움말'}).click()
  const [list]=await Promise.all([
    page.context().waitForEvent('page'),
    page.getByRole('menuitem',{name:'이미지 출처와 이용 조건'}).click()
  ])
  await list.waitForLoadState()
  assert.equal(list.url(),url+'sources.html')
  await list.close()
  await page.goto(url+'sources.html')
  const term=page.getByLabel('이용 조건',{exact:true}),cat=page.getByLabel('자료 종류')
  const query=page.getByLabel('자료 검색')
  const output=get('output')
  const count=async n=>{
    assert.equal(await get('tbody tr:visible').count(),n)
    if(n>0)assert.match(await output.innerText(),new RegExp('자료 '+n+'건'))
    else assert.match(await output.innerText(),/없습니다/)
  }
  await count(Object.keys(lock).length)
  for(const v of new Set(Object.values(lock).map(r=>r[1]))){
    await term.selectOption(v)
    await count(Object.values(lock).filter(r=>r[1]===v).length)
  }
  await term.selectOption('by/3.0')
  await cat.selectOption('전장 슬라이드')
  await count(11)
  await query.fill('교모세포종'.normalize('NFD'))
  await count(1)
  await btn('초기화')
  await page.waitForFunction(()=>!document.querySelector('tbody tr[hidden]'))
  const row=async (q,k)=>{
    await query.fill(q)
    await count(1)
    assert.equal(await get('tbody tr:visible').getAttribute('id'),k)
  }
  await row('public/wsi/ccrcc/detail/13/19.webp','slide-ccrcc')
  await row(url+'specimens/barrier-slit.vol','barrier')
  await row('specimens/plexus/transition-14.vol','plexus')
  await row('specimens/plexus/biopsy.jpg','plexus-PMC9343274')
  await row('10.18632/oncotarget.10291','paper-cle')
  await row('10.1111/pin.70203','case-13780411')
  await row('public/specimens/cases/papck.webp','case-8606058')
  await row('card-alc.webp','paper-cle')
  await row('표 피 능 선','unit-skin-epidermal-ridge')
  await query.fill('Fedorov')
  assert.ok(await get('tbody tr:visible').count()>=45)
  await query.fill('not a slide or a DOI')
  await count(0)
  await btn('초기화')
  await page.waitForFunction(()=>!document.querySelector('tbody tr[hidden]'))
  await get('summary').click()
  for(const width of [1440,1080,850,651,650,540,414,360,320]){
    await page.setViewportSize({width,height:800})
    await layout()
    await count(Object.keys(lock).length)
  }
  await row('표피능선','unit-skin-epidermal-ridge')
  assert.equal(await get('tbody tr:visible td:first-child a').getAttribute('href'),'specimens/human.html#skin-epidermal-ridge')
  assert.deepEqual(errors,[])
  console.log('Credits search · path/author/DOI · 9 widths · '+Object.keys(lock).length+' groups')
}finally{await close()}
