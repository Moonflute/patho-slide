import assert from 'node:assert/strict'
import {localSite} from './localSite.mjs'
import {routes,stories} from '../src/molecular/pathways.ts'
import {pathway,cellView} from '../src/molecular/scene.ts'
import {window3D,project} from '../src/molecular/camera.ts'

const {page,url,close}=await localSite()
const live=!!process.env.VERIFY_PAGES
page.setDefaultTimeout(live?60000:16000)
const requests=[],errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{
  if(!r.ok()&&r.status()!==304)errors.push(r.status()+' '+r.url())
  if(r.url().endsWith('.vol'))requests.push(r.url().split('/').at(-1))
})
const get=s=>page.locator(s)
const after=(i,alt)=>get('.mc-stage canvas[data-stage="'+i+'"][data-condition="'+(alt?'alternate':'reference')+'"][data-quality=fine]').waitFor()
const scene=get('.mc-stage canvas')
const btn=name=>page.getByRole('button',{name,exact:true}).click()
const route=tail=>page.goto(url+'#atlas/mol/'+tail)
const at=tail=>assert.equal(new URL(page.url()).hash,'#atlas/mol/'+tail)
const scrub=n=>page.getByRole('slider',{name:'기전 진행'}).fill(String(n))
async function layout(){
  const bad=await page.evaluate(()=>{
    const nodes='body,.resident,.rb-article,.ma-tools,.mc-grid,.mc-motion,.mc-scenario,.mc-review,.ma-index,.ma-left'
    return [...document.querySelectorAll(nodes)].filter(el=>el.scrollWidth>el.clientWidth+3)
      .map(el=>[el.className,el.scrollWidth,el.clientWidth])
  })
  assert.deepEqual(bad,[])
}
async function pick(key,index){
  await scene.scrollIntoViewIfNeeded()
  const {width,height}=await scene.boundingBox()
  const p=cellView(width/height)
  const {at,title}=pathway(key,0,false).labels[index]
  const [x,y]=project(window3D(p,width,height),at)
  await scene.click({position:{x,y}})
  await get('.mc-selection').waitFor()
  assert.ok((await get('.mc-selection').textContent()).includes(title))
}
try{
  await route('4OBE/pathway/1')
  await after(1,false)
  assert.deepEqual(requests,['pathways.vol'])
  await pick('ras',0)
  await btn('다음 단계')
  await after(2,false)
  await btn('이전 단계')
  await after(1,false)
  await btn('기전 재생')
  await page.waitForFunction(()=>Number(document.querySelector('.mc-stage canvas').dataset.time)>.26)
  await btn('기전 일시 정지')
  await get('.mc-stage canvas[data-quality=fine]').waitFor()
  const paused=await scene.getAttribute('data-time')
  await page.waitForTimeout(360)
  assert.equal(await scene.getAttribute('data-time'),paused)
  const storyIDs=live?['4OBE','3INM']:Object.keys(routes)
  for(const code of storyIDs){
    if(code!=='4OBE'){
      await get('.rb-index button').filter({hasText:code}).click()
      await btn('신호 경로')
      await after(1,false)
    }
    const story=stories[routes[code]]
    for(const condition of [0,1]){
      await get('.mc-scenario button').nth(condition).click()
      for(let i=0;i<4;i++){
        await get('.mc-grid .ma-index>button').nth(i).click()
        await after(i+1,condition)
        const step=story.steps[i]
        assert.equal(await get('.mc-grid .ma-inspect p').textContent(),condition&&step[3]||step[2])
        at(code+'/pathway/'+(i+1)+(condition?'/variant':''))
      }
      await layout()
    }
    await get('.mc-review button').click()
    assert.equal(await get('.mc-review p').textContent(),story.answer)
    console.log('Both conditions and 4 steps',code,routes[code])
  }
  assert.equal(requests.filter(file=>file==='pathways.vol').length,1)
  assert.equal(requests.filter(file=>file.startsWith('atoms-')).length,0)
  await route('1N8Z/pathway/3/variant')
  await after(3,true)
  await scrub(281)
  await get('.mc-stage canvas[data-time="2.810"][data-quality=fine]').waitFor()
  await btn('기전 재생')
  await get('.mc-stage canvas[data-time="3.000"][data-quality=fine]').waitFor()
  at('1N8Z/pathway/4/variant')
  await page.reload()
  await after(4,true)
  await btn('전체 구조')
  await get('.rb-stage canvas[data-id="1N8Z"][data-quality=fine]').waitFor()
  await btn('원자·거리')
  await get('.ma-views canvas[data-id="1N8Z"][data-quality=fine]').waitFor()
  for(const width of [1040,820,390,320]){
    await page.setViewportSize({width,height:820})
    await route('6GOD/pathway/4/variant')
    await after(4,true)
    await layout()
    await get('.mc-scenario button').first().click()
    await after(4,false)
    await layout()
    await page.goto('about:blank')
  }
  if(!live){
    await page.route('**/pathways.vol',r=>r.abort(),{times:1})
    await route('1UWH/pathway/2')
    await btn('다시 읽기')
    await after(2,false)
  }
  assert.deepEqual(errors,[])
  console.log('Mechanism playback, selection, retrieval and layout passed')
}finally{await close()}
