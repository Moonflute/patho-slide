import {crypts} from '../src/crypt/directory.ts'
import {lessons} from '../src/crypt/observations.ts'
import {viewPath} from '../src/crypt/view.ts'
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
    const sel='body,.ha-atlas,.ha-source,.ha-top,.cr-desk,.cr-list,.cr-list button,.cr-main,.cr-intro,.cr-lens,.cr-compare,.cr-tab,.cr-controls,.cr-segment,.cr-plate,.cr-describe,.cr-quiz,.cr-more'
    return [...document.querySelectorAll(sel)].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.clientWidth,e.scrollWidth])
  })
  assert.deepEqual(issues,[],[page.url(),JSON.stringify(page.viewportSize()),JSON.stringify(issues)].join(' '))
}
async function dims(node){
  const b=await node.boundingBox()
  return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width,h:b.height}
}

const view=get('.cr-turn canvas'),photo=get('.cr-plate canvas'),range=get('.cr-turn input')
const fine=()=>page.waitForFunction(()=>document.querySelectorAll('.cr-desk canvas[data-quality=fine]').length===2)
const chosen=id=>wait('.cr-desk[data-type='+id+']')
const ready=async id=>{await chosen(id);await fine()}
const size=async(width,height)=>{
  await page.setViewportSize({width,height})
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
}
const sig=node=>node.evaluate(c=>{
  const probe=document.createElement('canvas')
  probe.width=90;probe.height=64
  const ctx=probe.getContext('2d')
  ctx.drawImage(c,0,0,90,64)
  const px=ctx.getImageData(0,0,90,64).data
  let n=0,sum=0
  for(let i=0;i<px.length;i+=4){
    const r=px[i]+px[i+1]+px[i+2]
    if(r>44)n++
    sum=(Math.imul(31,sum)+r)|0
  }
  if(n<46)throw Error('Empty viewport '+c.outerHTML)
  return sum
})
const controls=()=>get('.cr-list>button')
const current=()=>range.inputValue().then(Number)
const pick=async n=>{
  await range.fill(String(n))
  await page.waitForFunction(n=>+document.querySelector('.cr-turn input').value===n,n)
  await fine()
}
const rates=async()=>{
  const frames=await page.evaluate(()=>new Promise(res=>{
    const intervals=[],changes=[]
    const root=document.querySelector('.cr-turn')
    const n=root.querySelector('input')
    const tick=performance.now()
    let prior=tick,value=+n.value,steps=0,coarse=0
    function report(now){
      const dt=now-prior
      if(dt>0)intervals.push(dt)
      prior=now
      if(value!==+n.value){
        steps++
        changes.push(value)
        if(root.querySelector('canvas').dataset.quality!=='fine')coarse++
        value=+n.value
      }
      if(now-tick<6300)requestAnimationFrame(report)
      else res({steps,coarse,distinct:new Set(changes).size,intervals})
    }
    requestAnimationFrame(report)
  }))
  const {intervals,...rest}=frames
  intervals.sort((a,b)=>a-b)
  console.log('Rotation observation',rest,'median/p95 paint interval (ms)',[.5,.95].map(q=>Math.round(intervals[Math.floor(intervals.length*q)])))
  assert.ok(frames.distinct>12)
}
try{
  await page.goto(url)
  await wait('.sh-home')
  assert.deepEqual(files.filter(f=>f.includes('/crypt/')),[])
  await btn('대장샘 3D')
  await ready('straight')
  await layout()
  assert.equal(await controls().count(),4)
  assert.equal(await get('.ha-source a').getAttribute('href'),'./specimens/crypt.html#straight')
  assert.equal(files.filter(f=>f.includes('/crypt/')&&!f.endsWith('-thumb.webp')).length,3)
  const before=await sig(view),still=await sig(photo)
  const p=await dims(view)
  await page.mouse.move(p.x,p.y)
  await page.mouse.down()
  await page.mouse.move(p.x+p.w*.26,p.y+2,{steps:10})
  await page.mouse.up()
  await fine()
  const index=await current()
  assert.ok(index>12&&index<45,index)
  assert.notEqual(before,await sig(view))
  assert.equal(still,await sig(photo))
  await view.press('ArrowLeft')
  assert.equal(await current(),index-1)
  await btn('대장샘 3D 확대')
  await view.press('0')
  assert.equal(await current(),1)
  await btn('이전 시점')
  await fine()
  assert.equal(await current(),96)
  await btn('다음 시점')
  await fine()
  assert.equal(before,await sig(view))
  await btn('자동 회전')
  await rates()
  await btn('회전 멈춤')
  await fine()
  const frozen=await current()
  await page.waitForTimeout(180)
  assert.equal(await current(),frozen)
  console.log('Rotation, previous / next, wrap, zoom, keyboard and static paired panel passed')
  for(let i=0;i<crypts.length;i++){
    const {id}=crypts[i]
    if(i)await controls().nth(i).click()
    await ready(id)
    const row=lessons[id]
    const imgs=new Set()
    for(let k=1;k<=96;k+=8){
      await pick(k)
      imgs.add(await sig(view))
    }
    assert.equal(imgs.size,12)
    await pick(25)
    for(const f of row.fields){
      await get('.cr-plate .cr-tab').getByText(f.name,{exact:true}).click()
      await fine()
      const original=await sig(photo)
      if(f.inspect){
        await get('.cr-segment button').first().click()
        if(f.key!=='pas')await route('anatomy/'+viewPath(id,f,24))
        const full=await sig(photo)
        const sections=new Set()
        for(let k=0;k<f.inspect.length;k++){
          await btn(f.inspect[k])
          await route('anatomy/'+viewPath(id,f,24,k+1))
          const now=await sig(photo)
          assert.notEqual(full,now)
          sections.add(now)
        }
        assert.equal(sections.size,f.inspect.length)
        await btn('전체')
      }else assert.ok(original)
      await layout()
      assert.equal(await current(),25)
    }
    await btn('관찰 확인')
    const answers=get('.cr-answer button')
    await answers.nth((row.correct+1)%3).click()
    assert.match(await get('.cr-quiz p').innerText(),/다시/)
    await answers.nth(row.correct).click()
    assert.match(await get('.cr-quiz p').innerText(),/맞습니다/)
    await page.keyboard.press('Escape')
    await get('.cr-quiz').waitFor({state:'detached'})
    await ready(id)
    await get('.cr-tab button').first().click()
    console.log('Verified all sheets, captions and exercise for',id)
  }
  await size(1440,900)
  await jump('anatomy/crypt/abscess/he-31-2')
  await ready('abscess')
  assert.equal(await current(),31)
  await pressed('확대 부위')
  const he=await sig(photo)
  await btn('PAS')
  await fine()
  await route('anatomy/crypt/abscess/pas-31-2')
  await pressed('확대 부위')
  assert.notEqual(he,await sig(photo))
  const detail=await sig(photo)
  await btn('염색 비교')
  await fine()
  await route('anatomy/crypt/abscess/stains-31-2')
  assert.equal(await get('.cr-turn input').count(),0)
  assert.equal(await get('.cr-segment button[aria-pressed=true]').count(),2)
  for(const [w,h] of [[1440,900],[1024,768],[844,390],[390,844],[320,568]]){
    await size(w,h)
    await layout()
    assert.ok(await sig(view))
    assert.ok(await sig(photo))
    assert.notEqual(await sig(view),await sig(photo))
  }
  await size(1440,900)
  await get('.cr-left .cr-segment button').nth(1).click()
  await route('anatomy/crypt/abscess/stains-31-1')
  assert.deepEqual(await get('.cr-segment button[aria-pressed=true]').allInnerTexts(),['저배율','저배율'])
  await get('.cr-plate .cr-segment button').nth(2).click()
  await btn('3D로 복귀')
  await fine()
  await route('anatomy/crypt/abscess/pas-31-2')
  assert.equal(await current(),31)
  await page.reload()
  await ready('abscess')
  await pressed('확대 부위')
  assert.equal(detail,await sig(photo))
  await btn('대조 사진 크게 보기')
  assert.ok(!await view.isVisible())
  await page.keyboard.press('Escape')
  await wait('.cr-turn')
  await btn('광학 단면')
  await fine()
  const s=await dims(photo)
  await page.mouse.click(s.x+Math.min(s.w,s.h*1.43)*.31,s.y-s.h*.12)
  await pressed('244 μm')
  await btn('282 μm')
  await route('anatomy/crypt/abscess/plane-31-2')
  const sizes=[[1920,1080],[1440,900],[1200,650],[1024,768],[941,663],[940,701],[844,390],[768,1024],[700,620],[660,820],[568,320],[430,932],[390,844],[360,652],[320,568]]
  for(const [w,h] of sizes){
    await size(w,h)
    await layout()
    for(const item of [view,photo]){
      const b=await dims(item)
      assert.ok(b.h>=106&&b.w>=225,JSON.stringify([w,h,b]))
      assert.ok(await sig(item))
    }
    await btn('관찰 확인')
    await get('.cr-answer button').first().click()
    await layout()
    await btn('관찰 문제 닫기')
  }
  await size(390,844)
  await get('.cr-list button').nth(3).click()
  await ready('twist')
  await layout()
  await btn('노랑')
  await layout()
  await get('.td-library').selectOption('crypt/cryptitis')
  await ready('cryptitis')
  console.log('Reload exact rotation / magnified panel, paired stains, keyboard, 15 sizes and phone navigation')
  if(!live){
    await page.route('**/crypt/abscess-5.webp',r=>r.abort(),{times:2})
    await jump('anatomy/crypt/abscess/plane-42')
    await wait('.cr-turn button.cr-try')
    await wait('.cr-turn canvas[data-quality=error]')
    await page.waitForFunction(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('abscess-preview.webp')))
    await get('.cr-turn button.cr-try').click()
    await fine()
    await page.route('**/crypt/abscess-he.webp',r=>r.abort(),{times:2})
    await btn('H&E')
    await wait('.cr-plate .cr-try')
    await get('.cr-plate .cr-try').click()
    await fine()
    assert.ok(await sig(photo))
    console.log('Independent retries in both panes')
  }
  await page.goto(url+'specimens/crypt.html')
  await get('#cryptitis-he a').first().click()
  await ready('cryptitis')
  await pressed('H&E')
  await btn('장기 해부 닫기')
  await wait('.sh-home')
  assert.deepEqual(errors,[])
}finally{
  if(errors.length)console.log(errors.slice(-5))
  await close()
}
