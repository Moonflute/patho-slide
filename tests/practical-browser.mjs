import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {localSite} from './localSite.mjs'
import {stains} from '../src/gallery.ts'
import {companions,scans} from '../src/wsi.ts'
const live=process.env.VERIFY_PAGES
async function hosted(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader'],
    proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined})
  const page=await browser.newPage({reducedMotion:'reduce',viewport:{width:1440,height:900}})
  return {page,url:'https://moonflute.github.io/patho-slide/',close:()=>browser.close()}
}
const {page,url,close}=await (live?hosted():localSite(process.argv[2]))
const errors=[]
page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
const button=(name,root=page)=>root.getByRole('button',{name,exact:true})
const click=(name,root)=>button(name,root).click()
const capture=async name=>{
  if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'/'+name+'.jpg',quality:86,fullPage:true})
}
const select=async (id)=>{await page.goto(url+'#'+id);await page.waitForURL(url+'#'+id)}
const fine=selector=>page.locator(selector+'[data-quality=fine]').first().waitFor({timeout:60000})
try{
  await select('C-06')
  if(live)assert.ok(readFileSync('dist/index.html','utf8').includes(await page.locator('script[type=module]').getAttribute('src')))
  await click('입체 관찰')
  await fine('.practice-volume canvas')
  await fine('.photo-field>canvas')
  await capture('volume')
  const signature=()=>page.locator('.photo-field>canvas').evaluate(c=>c.toDataURL().slice(-50000))
  const before=await signature()
  await page.getByLabel('입체 절단 방향').press('End')
  await page.waitForFunction(s=>document.querySelector('.photo-field>canvas').getAttribute('aria-label').includes(s),'90°')
  assert.notEqual(await signature(),before)
  await click('능선')
  await click('분리 관찰')
  await click('절단면 열기')
  await click('입체 확대')
  await capture('volume-cut')
  await click('밀어서 비교')
  await page.getByLabel('비교 경계').press('Home')
  await click('단일')
  await fine('.photo-field>canvas')
  await click('회전과 색상')
  await click('오른쪽으로 90도 회전')
  await page.getByLabel('채도',{exact:true}).press('Home')
  await page.waitForFunction(()=>document.querySelector('.photo-field>canvas').style.filter.includes('saturate(0%)'))
  await click('회전과 색상')
  await click('필기 및 이미지 저장')
  await click('세포 수동 계수')
  const area=page.locator('.ink-layer canvas')
  const b=await area.boundingBox()
  await page.mouse.click(b.x+b.width*.38,b.y+b.height*.46)
  assert.equal(await page.locator('output').textContent(),'계수 1')
  const file=page.waitForEvent('download')
  await click('PNG 저장')
  const png=readFileSync(await (await file).path())
  assert.ok(png.readUInt32BE(16)>png.readUInt32BE(20),'rotated export fits the landscape viewport')
  await click('필기 도구 닫기')
  await click('슬라이드 탭');await click('즐겨찾기 추가')
  await page.keyboard.press('Escape')
  await page.reload();await fine('.photo-field>canvas')
  assert.equal(await page.locator('output').textContent(),'계수 1')
  const check=await area.evaluate(c=>{
    const x=Math.round(c.width*.46),y=Math.round(c.height*.62)
    return c.getContext('2d').getImageData(x-8,y-8,16,16).data.some(x=>x)
  })
  assert.ok(check)
  await capture('restored')
  console.log('3D, computed sections, wipe, rotation and ink restoration OK')
  await select('H-03')
  await click('실제 사진')
  for(let i=0;i<stains.length;i++){
    await page.getByLabel('염색 사진 선택').selectOption(String(i))
    await page.locator('.photo-field').last().locator('canvas[data-quality=fine]').waitFor()
  }
  await capture('stain')
  await click('슬라이드 탭')
  assert.equal(await button('즐겨찾기 해제').count(),1)
  await capture('tabs');await page.keyboard.press('Escape')
  await select('cases/GI-01')
  await click('4분할')
  const pane=page.locator('.work-pane').nth(2)
  await click('관찰 위치',pane)
  await page.locator('.guide-ring').waitFor()
  await capture('guide-photo')
  await click('다른 시야',pane)
  await fine('.work-pane:nth-child(3) .photo-field>canvas')
  console.log('Microscopy photos, favorites and guided fields OK')
  // Reproduce an old delayed save firing between hash updates. This
  // document was reloaded earlier. New navigation must use the new code.
  if(!live)await page.evaluate(()=>{
    const key='patho-slide:tabs:v1:last'
    const old=JSON.parse(localStorage.getItem(key))
    localStorage.setItem(key,JSON.stringify({...old,hash:'#wsi/coad'}))
  })
  const scan=page.locator('.reference')
  for(const [key,other] of Object.entries(companions)){
    await select('wsi/'+other)
    await scan.getByText(scans[other].name,{exact:false}).first().waitFor()
    await fine('.reference .viewport>canvas')
    await click('관찰점 2')
    await page.locator('.scan-note').waitFor()
    await page.waitForTimeout(175)
    await fine('.reference .viewport>canvas')
    if(key==='colon'){
      await capture('tumor')
      await click('기준 표본');await fine('.reference .viewport>canvas')
      await click('종양 표본');await fine('.reference .viewport>canvas')
    }
    console.log('Second scan',other)
  }
  for(const width of [320,390,768,1024]){
    await page.setViewportSize({width,height:844})
    await page.waitForTimeout(175)
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    if(width===390)await capture('phone-scan')
  }
  await select('M-02');await click('입체 관찰');await fine('.practice-volume canvas')
  await page.setViewportSize({width:390,height:844});await capture('phone-volume')
  assert.deepEqual(errors,[])
  console.log('Verified',url)
}finally{await close()}
