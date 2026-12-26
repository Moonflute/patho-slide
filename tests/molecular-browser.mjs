import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import assert from 'node:assert/strict'
import {localSite} from './localSite.mjs'
import {localScene,measure,sceneTargets} from '../src/molecular/model.ts'
import {framing,window3D,project} from '../src/molecular/camera.ts'
import {structures} from '../src/molecular/structures.ts'

const {page,url,close}=await localSite()
const live=!!process.env.VERIFY_PAGES
const issues=[],requests=[]
page.setDefaultTimeout(live?50000:14000)
page.on('pageerror',e=>issues.push(e.message))
page.on('response',r=>{
  if(!r.ok()&&r.status()!==304)issues.push('HTTP '+r.status()+' '+r.url())
  if(r.url().endsWith('.vol'))requests.push(r.url().split('/').at(-1))
})
const get=s=>page.locator(s)
const btn=name=>page.getByRole('button',{name,exact:true}).click()
const go=path=>page.goto(url+'#atlas/mol/'+path,{waitUntil:'domcontentloaded'})
const files=()=>requests.filter(s=>s.startsWith('atoms-'))
const model=id=>JSON.parse(inflateSync(readFileSync('public/specimens/atoms-'+id+'.vol')))
const canvas=get('.rb-stage canvas')
const fit=()=>get('.rb-stage canvas[data-quality=fine]').first().waitFor()
const modes=get('.ma-tools button')
function route(tail){assert.equal(new URL(page.url()).hash,'#atlas/mol/'+tail)}
const value=()=>get('.ma-measure output').textContent()
async function sizeCheck(){
  const p=await page.evaluate(()=>{
    const query='body,.resident,.ma-tools,.ma-grid,.ma-left,.ma-inspect,.ma-measure,.ma-views,.ma-index,.rb-article,.rb-stage,.rb-protein,.rb-motion,.ma-config'
    return Array.from(document.querySelectorAll(query)).filter(n=>n.scrollWidth>n.clientWidth+3)
      .map(n=>[n.className,n.clientWidth,n.scrollWidth])
  })
  assert.deepEqual(p,[])
}
async function atoms(id,index=0){
  const m=model(id)
  await get('.ma-views canvas[data-id="'+id+'"][data-quality=fine][data-pair="'+m.pairs[index].join(',')+'"]').waitFor()
  assert.equal(await value(),structures[id].targets[index][3].toFixed(2)+' Å')
  const count=Number(await canvas.first().getAttribute('data-atoms'))
  assert.ok(count>4&&count<140)
  return m
}
async function measureByTap(m){
  const scene=localScene(m,0,'near','ball')
  const target=canvas.first()
  await target.scrollIntoViewIfNeeded()
  const {width:w,height:h}=await target.boundingBox()
  const cam=window3D(framing([scene],w/h),w,h)
  for(const [j,xyz] of sceneTargets(scene).entries()){
    const [x,y]=project(cam,xyz)
    await target.click({position:{x,y}})
    const control=page.getByRole('combobox',{name:'측정 원자 '+(j+1)})
    assert.equal(await control.inputValue(),String(scene.pair[j]))
    if(!j)assert.equal(await value(),'두 번째 원자 선택')
  }
  assert.equal(await value(),measure(m,scene.pair).toFixed(2)+' Å')
  await btn('기준 쌍으로 복원')
  const third=scene.balls.find(b=>!scene.pair.includes(b.id)).id
  await page.getByRole('combobox',{name:'측정 원자 2'}).selectOption(String(third))
  assert.equal(await value(),measure(m,[scene.pair[0],third]).toFixed(2)+' Å')
  await btn('기준 쌍으로 복원')
}

try{
  await go('1M17')
  await fit()
  assert.equal(files().length,0)
  await get('.ma-index>button').nth(1).click()
  await page.waitForFunction(()=>document.querySelector('.rb-stage canvas').dataset.pose.split(',').length===8)
  route('1M17/ribbon/2')
  await btn('표시한 원자쌍 확대')
  await atoms('1M17',1)
  assert.deepEqual(files(),['atoms-1M17.vol'])
  route('1M17/atoms/2')
  assert.equal(await canvas.getAttribute('data-kernel'),'wasm')
  await sizeCheck()
  await get('.ma-index>button').first().click()
  const container=await atoms('1M17')
  await measureByTap(container)
  const initial=await canvas.getAttribute('data-pose')
  await canvas.press('ArrowRight')
  await page.waitForFunction(first=>document.querySelector('.rb-stage canvas').dataset.pose!==first,initial)
  await fit()
  await btn('분자 초기화')
  await page.waitForFunction(first=>document.querySelector('.rb-stage canvas').dataset.pose===first,initial)
  const n=Number(await canvas.getAttribute('data-atoms'))
  await page.getByRole('combobox',{name:'표시 범위'}).selectOption('shell')
  await page.waitForFunction(n=>+document.querySelector('.rb-stage canvas').dataset.atoms>n,n)
  for(const v of ['space','stick','ball']){
    await page.getByRole('combobox',{name:'원자 표현'}).selectOption(v)
    await page.waitForTimeout(165)
    await fit()
    await sizeCheck()
  }
  await btn('전체 구조')
  await fit()
  await btn('원자·거리')
  await atoms('1M17')
  assert.deepEqual(files(),['atoms-1M17.vol'])
  console.log('Covalent display, two independent picks, selectors, zoom reset and bounded cache passed')
  for(const code of (live?['1TUP','3INM']:Object.keys(structures))){
    await get('.rb-index button').filter({hasText:code}).click()
    await fit()
    await modes.nth(1).click()
    for(let i=0;i<3;i++){
      if(i)await get('.ma-index>button').nth(i).click()
      await atoms(code,i)
      route(code+'/atoms/'+(i+1))
    }
    await sizeCheck()
    console.log('All three site measurements',code)
  }
  for(const [width,height] of [[1440,900],[820,768],[390,844],[320,690]]){
    await page.setViewportSize({width,height})
    await go('4OBE/compare/2')
    await get('.ma-two canvas[data-quality=fine]').nth(1).waitFor()
    const poses=()=>canvas.evaluateAll(ns=>ns.map(n=>n.dataset.pose))
    const [left,right]=await poses()
    assert.equal(left,right)
    await canvas.last().press('ArrowDown')
    await page.waitForFunction(prev=>[...document.querySelectorAll('.rb-stage canvas')].every(n=>n.dataset.pose!==prev&&n.dataset.quality==='fine'),left)
    const [a,b]=await poses()
    assert.equal(a,b)
    assert.notEqual(left,a)
    await sizeCheck()
    await btn('원자·거리')
    await atoms('4OBE',1)
    await sizeCheck()
    await page.reload()
    await atoms('4OBE',1)
    route('4OBE/atoms/2')
    await go('2HYY/compare/2')
    await get('.ma-two canvas[data-id="2GQG"][data-quality=fine]').waitFor()
    assert.deepEqual(await get('.ma-corner').allTextContents(),['2HYY · 이매티닙','2GQG · 다사티닙'])
    assert.equal(await get('.ma-index button[aria-pressed=true] output').textContent(),'13.97 / 8.78 Å')
    await sizeCheck()
    const [u,v]=await poses()
    assert.equal(u,v)
    console.log('Linked KRAS and ABL1, fit, saved site',width,height)
  }
  if(!live){
    await page.setViewportSize({width:1200,height:810})
    await page.route('**/atoms-1T46.vol',r=>r.abort(),{times:1})
    await go('1T46/atoms/1')
    await btn('다시 읽기')
    await atoms('1T46')
  }
  assert.deepEqual(issues,[])
}finally{await close()}
