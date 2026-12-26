// Exercise the public hash routes, calibrated grid, CPU renderer, mobile
// gestures and independent recovery of each kind of educational image.
import {localSite} from './localSite.mjs'
import {specimens} from '../src/plexus/directory.ts'
import {fields} from '../src/plexus/fields.ts'
import {observations} from '../src/plexus/learning.ts'
import {lessons,stains,channelPair} from '../src/plexus/photos.ts'
import assert from 'node:assert/strict'

const {page,url,close}=await localSite(),live=!!process.env.VERIFY_PAGES
const base=url+'#anatomy/plexus/'
const errors=[],files=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{
  if(!r.ok()&&r.status()!==304)errors.push([r.url(),r.status()])
  files.push(r.url().slice(url.length))
})
page.setDefaultTimeout(live?55000:22000)
const $=s=>page.locator(s)
const wait=s=>$(s).first().waitFor()
const click=s=>$(s).first().click()
const press=name=>page.getByRole('button',{name,exact:true}).click()
const label=name=>page.getByLabel(name,{exact:true})
const tool=s=>click('button[title="'+s+'"]:visible')
async function visit(path){
  await page.goto('about:blank')
  files.length=0
  await page.goto(base+path,{waitUntil:'domcontentloaded'})
}
const optical='.px-optical canvas'
const volume='.px-space canvas'
const scan=()=>wait(optical+'[data-quality=fine]')
const fine=()=>wait(volume+'[data-quality=fine]')
const seq=async()=>+(await $(volume).getAttribute('data-seq'))
const latest=stamp=>page.waitForFunction(s=>{
  const c=document.querySelector('.px-space canvas')
  return c?.dataset.quality==='fine'&&+c.dataset.seq>s
},stamp)
const native=k=>wait(optical+'[data-source=native][data-slice="'+k+'"]')
const select=(name,value)=>label(name).selectOption(String(value))
const buttonText=s=>$(s).first().innerText()
async function inspect(id){
  const data=await page.evaluate(()=>{
    const targets='body,.ha-atlas,.ha-top,.px-desk,.px-main,.px-tool,.px-tabs,.px-samples button,.px-secondary,.px-step,.px-small-switch,.px-slider,.px-channels,.px-photo,.px-summary,.px-options,.px-lessons,.px-probe,.px-study,.px-comparison-grid :is(header,footer),.px-sidebar,.px-task'
    return [...document.querySelectorAll(targets)].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2)
      .map(e=>[e.className,e.textContent.slice(0,24),e.scrollWidth,e.clientWidth])
  })
  assert.deepEqual(data,[],id+' at '+JSON.stringify(page.viewportSize())+' '+JSON.stringify(data))
}
async function activePixels(selector){
  return $(selector).evaluate(canvas=>{
    const {width:w,height:h}=canvas
    const a=canvas.getContext('2d').getImageData(0,0,w,h).data
    let n=0,m=0,grey=0,s=0
    for(let i=0;i<w*h;i++){
      const r=a[i*4],g=a[i*4+1],b=a[i*4+2]
      if(a[i*4+3]>0&&r+g+b>54)n++
      if(r===g&&r===b)grey++
      s=(s+r*7+g*43+b*239)>>>0
      if(r+g+b>m)m=r+g+b
    }
    return {w,h,n,m,s,grey:grey===w*h}
  })
}
async function drawn(selector){
  const d=await activePixels(selector)
  assert.ok(d.n>15&&d.m>64&&d.w>60&&d.h>60,selector+' '+JSON.stringify(d))
  return d.s
}
async function pointAtSignal(){
  const p=await $(volume).evaluate(c=>{
    const {width:w,height:h}=c
    const r=c.getBoundingClientRect()
    const data=c.getContext('2d').getImageData(0,0,w,h).data
    let best=-1,x=0,y=0
    for(let j=3;j<h-3;j++)for(let i=3;i<w-3;i++){
      let sum=0
      for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
        const k=((j+dy)*w+i+dx)*4
        sum+=data[k]+data[k+1]+data[k+2]
      }
      if(sum>best){x=i;y=j;best=sum}
    }
    return {x:r.left+(x+.5)*r.width/w,y:r.top+(y+.5)*r.height/h,best}
  })
  assert.ok(p.best>800)
  await page.mouse.click(p.x,p.y)
  await scan()
  const visible=await $('.px-optical .px-marker').evaluate(m=>{
    const r=m.getBoundingClientRect(),b=m.parentElement.getBoundingClientRect()
    const x=r.left+r.width/2,y=r.top+r.height/2
    return x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom
  })
  assert.ok(visible,'linked marker')
}
async function copy(){
  await press('위치 복사')
  await wait('.px-notice')
  const result=await page.evaluate(()=>navigator.clipboard.readText())
  assert.ok(result.startsWith(base+'donor/view-'),result)
  return result
}
async function pinch(){
  const rect=await $('.px-optical').boundingBox()
  const cdp=await page.context().newCDPSession(page)
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2})
  const points=width=>[0,1].map(id=>({x:rect.x+rect.width/2+width*(id?1:-1),y:rect.y+rect.height/2,id}))
  for(const [type,touchPoints] of [['touchStart',points(30)],['touchMove',points(52)],['touchMove',points(70)],['touchEnd',[]]]){
    await cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  }
  await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:false})
  await cdp.detach()
  await page.waitForFunction(()=>parseInt(document.querySelector('.px-optical .px-magnify').textContent)>190)
}


try{
  await page.context().grantPermissions(['clipboard-read','clipboard-write'])
  await visit('donor/compare')
  await wait('.px-comparison-grid')
  await page.waitForFunction(()=>[...document.querySelectorAll('.px-box img')].every(i=>i.naturalWidth===450))
  assert.equal(await $('.px-box rect').count(),8)
  assert.equal(files.filter(v=>v.endsWith('.vol')||v.endsWith('.wasm')).length,0)
  await inspect('compare')
  await click('.px-comparison-grid button')
  await native(25)
  await fine()
  await inspect('donor')
  assert.ok(files.some(f=>f.endsWith('/donor.vol')))
  assert.ok(files.filter(f=>f.endsWith('.vol')).every(f=>/\/donor(-25)?\.vol$/.test(f)))
  const checksum=await drawn(optical)
  await drawn(volume)
  const stamp=await seq()
  const anchor=await $('.px-channel output').allTextContents()
  await label('Z 위치').press('ArrowUp')
  await wait(optical+'[data-slice="26"][data-source=grid]')
  await tool('이전 단면')
  await native(25)
  await press('XZ')
  await wait(optical+'[data-slice="73"][data-source=grid]')
  assert.equal(await label('Y 위치').inputValue(),'73')
  await drawn(optical)
  await press('YZ')
  assert.equal(await label('X 위치').inputValue(),'123')
  assert.deepEqual(await $('.px-channel output').allTextContents(),anchor)
  await press('XY')
  await native(25)
  assert.equal(await drawn(optical),checksum)
  assert.equal(await seq(),stamp,'unclipped moves only change the overlay')
  await select('투영 범위',5)
  await wait(optical+'[data-source=grid]')
  assert.match(await buttonText('.px-step output'),/21–31/)
  const box=await $('.px-optical').boundingBox()
  const side=Math.min(box.width,box.height)
  const place=(x,y)=>page.mouse.click(box.x+box.width/2+(x-87.5)*side/176,box.y+box.height/2+(y-87.5)*side/176)
  await press('거리')
  await native(25)
  await place(60,71)
  await place(100,71)
  assert.equal(await buttonText('.px-distance'),'63.0 μm')
  assert.equal(await $('.px-lines line').count(),1)
  await press('거리')
  await place(93,101)
  assert.notDeepEqual(await $('.px-channel output').allTextContents(),anchor)
  await press('XZ')
  assert.equal(await label('Y 위치').inputValue(),'101')
  await press('YZ')
  assert.equal(await label('X 위치').inputValue(),'93')
  console.log('Direct compare, calibrated XYZ, no extra rendering on scrub, exact measured distance')

  await press('초기화')
  await native(25)
  await press('표시 설정')
  await press('nNOS만')
  await press('흑백')
  await press('XY 잡음 완화')
  await label('표시 밝기').press('ArrowRight')
  assert.equal(await label('표시 밝기').inputValue(),'105')
  assert.ok((await activePixels(optical)).grey)
  await tool('설정 닫기')
  await press('nNOS')
  assert.equal(await $('.px-channel[aria-pressed=true]').count(),1)
  await press('모두 켜기')
  await native(25)
  assert.equal(await drawn(optical),checksum)
  await press('Z ≤ 26')
  await wait(volume+'[data-quality=fine][data-cut="2-25--1"]')
  await tool('다음 단면')
  await wait(volume+'[data-quality=fine][data-cut="2-26--1"]')
  await press('XZ')
  await press('Y ≥ 74')
  await wait(volume+'[data-quality=fine][data-cut="1-73-1"]')
  await press('전체')
  await press('XY')
  await wait(volume+'[data-quality=fine][data-cut=none]')
  for(const mode of ['volume','mip','surface']){
    const prev=await seq()
    await select('입체 표시 방식',mode)
    await latest(prev)
    await drawn(volume)
  }
  await label('표면 기준').press('ArrowRight')
  assert.equal(await label('표면 기준').inputValue(),'22')
  await tool('자동 회전 시작')
  await wait(volume+'[data-quality=motion]')
  const epoch=await seq()
  await page.waitForFunction(n=>+document.querySelector('.px-space canvas').dataset.seq>=n+3,epoch)
  await tool('자동 회전 정지')
  await fine()
  const before=await seq()
  const area=await $('.px-space').boundingBox()
  await page.mouse.move(area.x+area.width/2,area.y+area.height/2)
  await page.mouse.down()
  await page.mouse.move(area.x+area.width/2+37,area.y+area.height/2+53,{steps:10})
  await page.mouse.up()
  await latest(before)
  for(let i=0;i<7;i++)await tool('단면 확대')
  await pointAtSignal()
  const link=await copy()
  await page.goto('about:blank')
  await page.goto(link)
  await scan()
  await fine()
  assert.equal(await copy(),link)
  assert.equal(await label('표면 기준').inputValue(),'22')
  await press('네 시야 비교')
  await press('3D와 단면')
  await scan()
  assert.equal(await copy(),link)
  console.log('Channel, smoothing, clipping, three volume modes, pick, pose link and local return')


  await page.setViewportSize({width:390,height:844})
  await visit('donor')
  await native(25)
  await inspect('mobile')
  assert.ok(!files.some(f=>f.endsWith('.wasm')),'mobile 2D only')
  await pinch()
  await tool('단면 맞춤')
  await press('3D 회전')
  await fine()
  await drawn(volume)
  assert.ok(files.some(f=>f.endsWith('.wasm')))
  await select('단면을 기준으로 자르기',-1)
  await wait(volume+'[data-quality=fine][data-cut="2-25--1"]')
  await pointAtSignal()
  assert.ok(!(await $(volume).isVisible()))
  await tool('초기화')
  await native(25)
  const loaded=files.filter(f=>f.endsWith('.vol')).length
  await tool('연속 절단면 재생 시작')
  await page.waitForFunction(()=>+document.querySelector('.px-optical canvas').dataset.slice>=28)
  await tool('연속 절단면 재생 정지')
  assert.equal(files.filter(f=>f.endsWith('.vol')).length,loaded)
  for(const {id} of specimens){
    await select('공초점 표본 선택',id)
    await page.waitForFunction(id=>document.title.startsWith(id),specimens.find(s=>s.id===id).label)
    const n=fields[id].dims[2]
    for(const [i,{p,mask}] of observations[id].entries()){
      await $('.px-prompts button').nth(i).click()
      await native(p[2])
      await drawn(optical)
      assert.equal(await label('Z 위치').getAttribute('max'),String(n-1))
      assert.deepEqual(await $('.px-channel').evaluateAll(elements=>elements.map(b=>b.ariaPressed)),
        [1,2,4].map(v=>String(!!(mask&v))))
      await inspect(id+'-'+i)
    }
    await tool('초기화')
    await press('3D 회전')
    await fine()
    await drawn(volume)
    await press('단면')
    await native(observations[id][0].p[2])
  }
  console.log('On-demand 3D, pinch, touch controls, scrub and every native landmark')
  await visit('transition/wall')
  const photo='.px-photo canvas[data-quality=fine]'
  const panels=async pair=>{
    for(const [i,side] of pair.entries()){
      const selector=photo+'[data-panel="'+side.box.join(',')+'"]'
      await wait(selector)
      await drawn(selector)
      if((await $('.px-explain').count())===2)
        assert.equal(await $('.px-explain').nth(i).innerText(),side.note)
    }
  }
  for(const [tab,title] of [['wall','근육층 비교'],['biopsy','직장 생검']]){
    await press(title)
    for(const lesson of lessons[tab]){
      await press(lesson.title)
      await panels(lesson.photos)
      if(lesson.key==='wall-markers'){
        for(const [n,s] of stains.entries()){
          await press(s)
          await panels(channelPair(n))
        }
      }else{
        await press('관찰 표시')
        assert.equal(await $('.px-photo .px-roi').count(),2)
        await press('관찰 표시')
      }
      await inspect(lesson.key)
    }
  }
  await press('소견 가리기')
  assert.equal(await $('.px-explain').count(),0)
  assert.ok(!(await buttonText('.px-photos')).includes('히르슈스프룽병'))
  await press('소견 보기')
  await tool('이 사진 크게 보기')
  assert.equal(await $('.px-photo:visible').count(),1)
  await click('.px-lens')
  assert.equal(await buttonText('.px-photo .px-magnify'),'2.0배 확대')
  await tool('두 시야로 돌아가기')
  assert.equal(await $('.px-photo:visible').count(),2)
  assert.equal(files.filter(f=>f.endsWith('.vol')||f.endsWith('.wasm')).length,0)
  console.log('Nine comparisons, blinded biopsy, four stains, details, no volume requests for the images')

  for(const [width,height] of [[320,568],[360,667],[375,640],[750,390],[876,618],[990,740],[1024,800],[1190,720],[1280,800],[1728,976]]){
    await page.setViewportSize({width,height})
    await press('직장 생검')
    await wait(photo)
    await inspect('biopsy')
    await press('네 시야 비교')
    await inspect('compare')
    await press('3D와 단면')
    await scan()
    await inspect('scan')
    if(await $('.px-small-switch').isVisible())await press('3D 회전')
    await wait('.px-space')
    await inspect('3D')
  }
  console.log('Toolbar and image widths from 320 to 1,728 pixels')
  assert.deepEqual(errors,[])
  if(!live){
    const absent=route=>route.fulfill({status:503,body:'Temporary failure'})
    await page.route('**/plexus/margin.vol',absent)
    await visit('margin')
    await wait('.px-loading-error button')
    assert.equal(files.filter(f=>f.endsWith('/margin.vol')).length,2)
    assert.equal(await $('.px-image canvas').count(),0)
    await page.unroute('**/plexus/margin.vol',absent)
    await page.route('**/plexus/margin-18.vol',absent)
    await press('다시 시도')
    await scan()
    await wait('.px-refetch')
    assert.equal(await $(optical).getAttribute('data-source'),'grid')
    await drawn(optical)
    await page.unroute('**/plexus/margin-18.vol',absent)
    await press('정밀 단면 다시 받기')
    await native(18)
    await fine()
    await page.route('**/*.wasm',absent)
    await visit('distal')
    await native(2)
    await wait('.px-three .px-loading-error button')
    await page.unroute('**/*.wasm',absent)
    await press('다시 시도')
    await fine()
    assert.ok(errors.length===5&&errors.every(e=>e[1]===503),JSON.stringify(errors))
    console.log('Failed grid, native patch and renderer have independent retries')
  }
}finally{await close()}
