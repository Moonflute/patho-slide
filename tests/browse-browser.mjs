import {localSite} from './localSite.mjs'
import assert from 'node:assert/strict'
import {groups,routes} from '../src/start/groups.ts'
import {readings} from '../src/reading.ts'
import {normalForReading} from '../src/wsi.ts'

const {page,url,close}=await localSite()
const errors=[],files=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{
  const path=new URL(r.url()).pathname
  files.push(path)
  if(r.status()>=400)errors.push([r.status(),path])
})
page.setDefaultTimeout(30000)
const get=s=>page.locator(s)
const button=name=>page.getByRole('button',{name,exact:true})
const tab=label=>get('.sh-groups button').filter({hasText:label})
const set=(width,height=838)=>page.setViewportSize({width,height})
const ready=async n=>{
  await page.waitForFunction(n=>document.querySelector('.sh-filters output')?.textContent===n+'개 항목',n)
}
async function goto(target,n){
  await page.goto(url+'#start/'+target)
  await ready(n)
}
async function layout(){
  const bad=await page.evaluate(()=>{
    const items='body,.sh-scroll,.sh-frame,.sh-groups,.sh-filters,.sh-layout,.sh-results,.sh-item,.sh-open,.sh-open strong,.sh-kind,.sh-thumb'
    return [...document.querySelectorAll(items)].filter(el=>el.clientWidth>0&&el.scrollWidth>el.clientWidth+2)
      .map(el=>[el.className,el.clientWidth,el.scrollWidth])
  })
  assert.deepEqual(bad,[])
}
async function previews(){
  return page.evaluate(async()=>{
    const fields=[...document.querySelectorAll('.sh-item')]
    const missing=fields.filter(f=>!f.querySelector('img')).map(f=>f.dataset.id)
    const images=[...document.querySelectorAll('.sh-item img')]
    const result=await Promise.all(images.map(async img=>{
      // Verify off-screen assets without relying on the browser's scroll margin.
      if(!img.hasAttribute('src'))img.src=img.dataset.src
      await img.decode()
      return img.naturalWidth>0&&img.naturalHeight>0
    }))
    return {missing,decoded:result.every(Boolean),count:images.length}
  })
}
try{
  if(!process.env.VERIFY_PAGES){
    let release
    const delay=new Promise(ready=>{release=ready})
    await page.route('**/assets/Browse-*.js',async route=>{await delay;await route.continue()},{times:1})
    await page.goto(url)
    const q=get('[aria-label="통합 검색"]')
    await q.fill('PS-005')
    await q.press('Enter')
    await get('.sh-busy').waitFor()
    release()
    await get('.ps-pane[data-slide=kidney]').waitFor()
    console.log('Enter before the lazy index is available opens the requested slide')
  }
  await page.goto('about:blank')
  files.length=0
  const sizes={models:[48,26,7,157,8,30],pairs:[23,39,17],slides:[22,23],hem:[8,9,49],mol:[17,14],stain:[10,14,2]}
  let pictures=0
  for(const [mode,counts] of Object.entries(sizes)){
    await goto(mode,counts.reduce((a,b)=>a+b,0))
    await button('사진으로 보기').click()
    await get('.sh-gallery').waitFor()
    for(let i=0;i<counts.length;i++){
      const label=groups[mode][i],n=counts[i]
      await tab(label).click()
      await ready(n)
      const name=Object.keys(routes[mode]).find(id=>routes[mode][id]===label)
      assert.equal(new URL(page.url()).hash,'#start/'+mode+'/'+name)
      while(await get('.sh-expand').count())await get('.sh-expand').click()
      const {missing,decoded,count}=await previews()
      assert.deepEqual(missing,[])
      assert.ok(decoded)
      assert.equal(count,mode==='pairs'&&i===0?2*n:n)
      pictures+=count
      if(mode==='pairs'&&i===0){
        for(const row of readings){
          const images=get('[data-id="read-'+row.key+'"] img')
          assert.equal(await images.nth(0).getAttribute('src'),'./specimens/slide-'+normalForReading(row.key)+'.webp')
          assert.equal(await images.nth(1).getAttribute('src'),'./specimens/slide-'+row.key+'.webp')
        }
      }
      for(const w of [1440,721,390,320]){
        await set(w)
        await layout()
      }
    }
    await button('목록으로 보기').click()
    await layout()
    console.log(mode,counts,'both layouts')
  }
  assert.deepEqual(files.filter(f=>f.endsWith('.vol')||f.endsWith('.wasm')||f.includes('/specimens/cases/')||f.includes('/wsi/')),[])
  console.log(pictures,'displayed thumbnails including those reused, no full-size cases, WSI tiles or 3D volumes in the lists')
  await set(390)
  await goto('models/measured',26)
  await get('[aria-label="자료 종류"]').selectOption('회전 영상')
  await ready(4)
  assert.equal(await get('[data-id^="models-crypt-"]').count(),4)
  await get('[aria-label="자료 종류"]').selectOption('인체 조직 3D')
  await ready(7)
  await button('목록으로 보기').click()
  const search=get('[aria-label="통합 검색"]')
  await search.fill('cml')
  await get('[data-id="hem-cml-cp"]').waitFor()
  await search.press('Escape')
  await ready(7)
  assert.equal(await button('목록으로 보기').getAttribute('aria-pressed'),'true')
  await get('[data-id="models-tissue-acinus"] .sh-open').click()
  await get('.ha-atlas').waitFor()
  await page.keyboard.press('Escape')
  await ready(7)
  assert.equal(new URL(page.url()).hash,'#start/models/measured')
  await set(1440)
  await goto('pairs',79)
  await get('[aria-label="장기 선택"]').selectOption('breast')
  await tab('검사 판독').click()
  await ready(2)
  await page.reload()
  await ready(2)
  assert.equal(await get('[aria-label="장기 선택"]').inputValue(),'breast')
  assert.deepEqual(errors,[])
  console.log('Filter, close, return and restore a shared organ link')
}finally{await close()}
