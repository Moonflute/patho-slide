import {localSite} from './localSite.mjs'
import assert from 'node:assert/strict'
import {series} from '../src/sections/directory.ts'
import {readings} from '../src/sections/learning.ts'
import {planeNames} from '../src/barrier/study.ts'
const {page,url,close}=await localSite()
const live=!!process.env.VERIFY_PAGES
const errors=[],files=[]
page.setDefaultTimeout(live?55000:14000)
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{
  if(r.status()>=400)errors.push([r.status(),r.url()])
  files.push(new URL(r.url()).pathname.split('/').pop())
})
const get=s=>page.locator(s)
const wait=s=>get(s).first().waitFor()
const btn=name=>page.getByRole('button',{name,exact:true})
const title=name=>get('[title="'+name+'"]')
const jump=path=>page.goto(url+'#'+path,{waitUntil:'domcontentloaded'})
const point=async s=>page.waitForFunction(s=>document.querySelector('.td-work')?.dataset.location===s,s)
const plane=get('.gb-plane'),solid=get('.gb-solid canvas')
const ticket=()=>get('.td-work').getAttribute('data-location')
const route=p=>page.waitForFunction(p=>location.hash==='#'+p,p)
const vols=()=>files.filter(f=>/tissue-.*\.vol$/.test(f))
const sizes=[[1920,1080],[1440,900],[1280,720],[1160,703],[981,840],[980,632],[850,647],[776,1024],[706,600],[705,810],[640,910],[568,320],[414,896],[390,844],[360,640],[320,568]]
const size=async (width,height)=>{await page.setViewportSize({width,height});await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))}
const settle=async (id,prev=0)=>page.waitForFunction(({id,prev})=>{
  const c=document.querySelector('.td-work[data-level='+id+'] .gb-solid canvas')
  return c?.dataset.quality==='fine'&&+c.dataset.serial>prev
},{id,prev})
async function shift(id,act){
  const last=+await solid.getAttribute('data-serial')
  await act()
  await settle(id,last)
}
async function layout(){
  const report=await page.evaluate(()=>{
    const sel='body,.ha-top,.ha-source,.ha-atlas,.ha-shelf,.ha-grid,.ha-catalog-head,.ha-specimens,.gb-head,.gb-work,.gb-slices,.gb-volume,.gb-sub,.gb-guide,.gb-foot,.gb-controls,.gb-views,.gb-head nav,.gb-foot article,.gb-tabs,.td-pane,.td-focus,.td-context'
    return [...document.querySelectorAll(sel)].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.clientWidth,e.scrollWidth])
  })
  assert.deepEqual(report,[],page.url()+' '+JSON.stringify(page.viewportSize())+' '+JSON.stringify(report))
}

async function shelves(){
  for(const [path,n] of [['list',48],['units',30]]){
    await jump('anatomy/'+path)
    await wait('.ha-grid button:nth-child('+n+')')
    for(const [w,h] of sizes){
      await size(w,h)
      await layout()
      // This regressed when the grid shrank its rows to the viewport and
      // hid every caption. Check the content box of every card.
      const problem=await get('.ha-grid button').evaluateAll(nodes=>nodes.flatMap(e=>{
        const title=e.querySelector('b').getBoundingClientRect()
        const end=e.lastElementChild.getBoundingClientRect()
        const photo=e.querySelector('img').getBoundingClientRect()
        return e.scrollHeight>e.clientHeight+2||e.scrollWidth>e.clientWidth+2||photo.height<106||
          title.top+1<photo.bottom||end.bottom>e.getBoundingClientRect().bottom+1?[e.innerText]:[]
      }))
      assert.deepEqual(problem,[],w+' × '+h+' '+problem.join(', '))
    }
    await get('.ha-grid button').last().scrollIntoViewIfNeeded()
    assert.ok(await get('.ha-grid').evaluate(e=>e.scrollTop>0))
  }
  await size(1366,768)
  await jump('anatomy/list')
  await wait('.ha-specimens')
  const query=page.getByLabel('장기와 구조 검색')
  await query.fill('콩팥')
  await get('.ha-grid b').filter({hasText:'신장'}).first().waitFor()
  await query.clear()
  assert.deepEqual(vols(),[])
  console.log('All 78 models and diagrams show uncropped previews and names at 16 viewports')
}

try{
  await shelves()
  await get('.ha-specimens button').filter({hasText:'유방'}).click()
  await settle('lobule')
  await point('2-115-162-56')
  assert.deepEqual(vols(),['tissue-lobule.vol'])
  await shift('lobule',()=>get('.td-isolate').click())
  await wait('.td-contour')
  await shift('lobule',()=>btn('최대강도').click())
  assert.equal(await get('.td-contour').count(),0)
  assert.equal(await page.getByLabel('표면 밝기 기준').isDisabled(),true)
  await shift('lobule',()=>title('원자료 블록 표시').click())
  assert.equal(await btn('최대강도').getAttribute('aria-pressed'),'false')
  await shift('lobule',()=>title('원자료 블록 표시').click())
  for(const {id,short} of series){
    if(id!=='lobule')await get('.gb-head nav button').filter({hasText:short}).click()
    await settle(id)
    assert.ok((await get('.ha-source a').getAttribute('href')).endsWith('tissue.html#'+id))
    assert.equal(await get('.td-strip canvas').count(),3)
    const initial=id==='lobule'?readings[id].sites[0].at:readings[id].at
    assert.equal(await ticket(),[2,...initial].join('-'))
    await title('XZ 단면 크게 보기').click()
    await point([1,...initial].join('-'))
    if(id==='tubule'){
      assert.equal(await btn('거리').isDisabled(),true)
      assert.equal(await get('.gb-solid .gb-scale').count(),0)
      assert.match(await get('.ha-source').innerText(),/깊이 간격 미확정/)
    }
    const chooser=page.getByLabel(short+' 조직 관찰 지점')
    for(const [i,s] of readings[id].sites.entries()){
      await chooser.selectOption(String(i))
      await point([s.axis,...s.at].join('-'))
      assert.match(await get('.gb-plane').getAttribute('aria-label'),/인체 조직/)
      assert.equal(await get('.gb-foot article p').innerText(),s.read)
      assert.equal(await btn('거리').isDisabled(),id==='tubule'&&s.axis!==2)
      assert.equal(await btn(planeNames[s.axis]).getAttribute('aria-pressed'),'true')
    }
    await btn('가리기').click()
    assert.equal(await get('.gb-foot article p').innerText(),readings[id].sites.at(-1).question)
    assert.doesNotMatch(await chooser.innerText(),new RegExp(readings[id].sites.at(-1).label))
    await title('다음 관찰 지점').click()
    await btn('해설').click()
    await btn('XY').click()
    await btn('거리').click()
    const box=await plane.boundingBox()
    await page.mouse.move(box.x+box.width*.4,box.y+box.height*.5)
    await page.mouse.down()
    await page.mouse.move(box.x+box.width*.65,box.y+box.height*.42,{steps:4})
    await page.mouse.up()
    await wait('.gb-ruler')
    assert.match(await get('.gb-plane .gb-float').innerText(),/µm/)
    await btn('거리').click()
    await plane.click({position:{x:Math.round(box.width*.46),y:Math.round(box.height*.52)}})
    const pos=await ticket()
    await title('연속 재생').click()
    await page.waitForFunction(p=>document.querySelector('.td-work')?.dataset.location!==p,pos)
    await title('연속 재생 정지').click()
    await settle(id)
    await shift(id,()=>title('절단면 정면 보기').click())
    await wait('.gb-cut')
    await shift(id,()=>btn('반대편').click())
    await shift(id,()=>btn('절단').click())
    const selected=await ticket()
    await shift(id,()=>get('.gb-solid').press('ArrowLeft'))
    assert.equal(await ticket(),selected)
    await get('.gb-solid').click()
    await layout()
    console.log('Passed',id)
  }
  assert.deepEqual(vols(),['tissue-lobule.vol','tissue-tubule.vol','tissue-acinus.vol'])
  await get('.gb-head nav button').first().click()
  await settle('lobule')
  assert.equal(vols().length,3,'switching back uses a decoded volume')
  await jump('anatomy/tissue/acinus/2-84-117-62')
  await point('2-84-117-62')
  await settle('acinus')
  for(const [w,h] of sizes){
    await size(w,h)
    await layout()
    if(await get('.gb-tabs').isVisible()){
      await btn('3D 재구성').click()
      await layout()
      await btn('2D 단면').click()
    }
  }
  await size(1440,900)
  const coreFiles=()=>files.filter(f=>/tissue-(he|insulin|ki67)\.webp$/.test(f))
  assert.deepEqual(coreFiles(),[])
  await btn('같은 코어 염색').click()
  await wait('.td-pane[data-stain=he] .td-field[data-state=ready]')
  await wait('.td-pane[data-stain=insulin] .td-field[data-state=ready]')
  assert.deepEqual(coreFiles().sort(),['tissue-he.webp','tissue-insulin.webp'])
  const ensureVisible=async()=>{
    const seen=await get('.td-field').evaluateAll(nodes=>nodes.filter(e=>e.offsetWidth).map(e=>{
      const a=e.getBoundingClientRect(),b=e.querySelector('img').getBoundingClientRect()
      return Math.min(a.right,b.right)-Math.max(a.left,b.left)>70&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>70
    }))
    assert.ok(seen.length&&seen.every(Boolean))
  }
  await ensureVisible()
  for(const key of ['A','B'])await title(key+'창 관찰점으로 이동').click()
  await ensureVisible()
  await title('A창 오른쪽으로 회전').click()
  await ensureVisible()
  await title('A창만 크게 보기').click()
  await ensureVisible()
  assert.equal(await get('.td-field:visible').count(),1)
  await title('두 창으로 복귀').click()
  await page.getByLabel('B창 염색 선택').selectOption('ki67')
  await route('anatomy/tissue/acinus/stains-he-ki67')
  await wait('.td-pane[data-stain=ki67] .td-field[data-state=ready]')
  await title('B창 관찰점으로 이동').click()
  await btn('해설 가리기').click()
  assert.match(await get('.td-pane[data-stain=ki67] p').innerText(),/양성/)
  await btn('해설 보기').click()
  for(const [w,h] of sizes){
    await size(w,h)
    await layout()
    await ensureVisible()
  }
  await btn('미세 CT').click()
  await route('anatomy/tissue/acinus/2-84-117-62')
  await point('2-84-117-62')
  await size(390,844)
  await page.getByLabel('단면 영상 선택').selectOption('tissue/lobule')
  await wait('.td-work[data-level=lobule] .gb-plane .gb-scale')
  await btn('3D 재구성').click()
  await settle('lobule')
  await shift('lobule',()=>btn('절단').click())
  await wait('.gb-mobile-depth')
  await layout()
  await page.getByLabel('3D 절단 방향').selectOption('1')
  await point('1-115-162-56')
  await btn('표본 비교').click()
  await btn('유방 생검').click()
  await route('atlas/cases/sampling')
  await wait('.dx-pane')
  await jump('start')
  await wait('.sh-home')
  await get('.ix-system [data-key=kidney]').click()
  await get('[data-path="anatomy/tissue/tubule"]').first().click()
  await route('anatomy/tissue/tubule')
  await wait('.td-work[data-level=tubule] .gb-plane .gb-scale')
  await page.keyboard.press('Escape')
  await wait('.su-page')
  assert.ok(await get('[data-path="anatomy/tissue/tubule"]').first().isVisible())
  assert.deepEqual(errors,[])
  console.log('Same-core sections, mobile controls and home entry passed',page.url())
}finally{await close()}
