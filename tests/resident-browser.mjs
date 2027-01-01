import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {localSite} from './localSite.mjs'
import {scans} from '../src/wsi.ts'
import {molecules} from '../src/molecules.ts'

const live=!!process.env.VERIFY_PAGES
async function pages(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined})
  return {page:await browser.newPage({reducedMotion:'reduce'}),url:'https://moonflute.github.io/patho-slide/',close:()=>browser.close()}
}
const {page,url,close}=await (live?pages():localSite())
const errors=[],requests=[]
page.setDefaultTimeout(live?60000:22000)
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{
  if(r.status()>=400)errors.push([r.status(),r.url()])
  if(r.url().endsWith('.vol'))requests.push(r.url())
})
const get=s=>page.locator(s)
const wait=s=>get(s).first().waitFor()
const btn=name=>page.getByRole('button',{name,exact:true}).click()
const atlas=async()=>{
  await get('.site-nav a[href="#atlas"]').click()
  await wait('.ix-book')
  assert.equal(await get('dialog[open],.rb-index').count(),0)
}
const collection=name=>get('.ix-also button').filter({hasText:name}).click()
const fine=id=>wait('canvas[data-id="'+id+'"][data-quality=fine]')
const slide=()=>wait('.slide>canvas[data-quality=fine]')
async function layout(name){
  const issues=await page.evaluate(()=>{
    const sel='body,.topbar,.toolbar,.resident,.rb-path,.rb-article,.ix-book,.rb-motion,.rb-cards,.micro-head,.micro-tools,.micro-info'
    return Array.from(document.querySelectorAll(sel)).filter(e=>e.scrollWidth>e.clientWidth+3).map(e=>[e.className,e.clientWidth,e.scrollWidth])
  })
  assert.deepEqual(issues,[],name+' '+JSON.stringify(issues))
  if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'/'+name+'.jpg',quality:94})
}
async function tiles(){
  await wait('.rb-field')
  const n=await get('.rb-field img').evaluateAll(async list=>{await Promise.all(list.map(el=>el.decode()));return list.length})
  assert.ok(n>1)
}
try{
  if(process.env.SCULPT_GL){
    // Use the WebGL path on CI machines with software-only GL.
    await page.addInitScript(()=>{
      const get=HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext=function(kind,options){
        const ctx=get.call(this,kind,options?.failIfMajorPerformanceCaveat?{}:options)
        if(options?.failIfMajorPerformanceCaveat&&ctx){
          const ext=ctx.getExtension.bind(ctx)
          ctx.getExtension=name=>name==='WEBGL_debug_renderer_info'?null:ext(name)
        }
        return ctx
      }
    })
  }
  await page.setViewportSize({width:1360,height:868})
  await page.goto(url+'#GI-01',{waitUntil:'domcontentloaded'})
  if(live)assert.ok(readFileSync('dist/index.html','utf8').includes(await get('script[type=module]').getAttribute('src')))
  await slide()
  const el=await get('.slide>canvas').first().elementHandle()
  assert.ok(!requests.some(s=>s.includes('pdb-')))
  await layout('slide-workspace')
  await atlas()
  assert.ok(!await el.evaluate(c=>c.isConnected),'the previous renderer should be released')
  await collection('소견·증례 비교')
  await get('.cp-link[data-id=read-adenoma]').click()
  await tiles()
  await layout('comparison')
  await btn('시야 2')
  await btn('세포 200 µm')
  await tiles()
  await btn('해설 가리기')
  assert.equal(await get('.rb-notes').count(),0)
  await btn('해설 보기')
  await btn('저장')
  await page.keyboard.press('Escape')
  await wait('.cp-table')
  await get('.site-actions a[href="#start/saved"]').click()
  await get('.sh-select button').last().click()
  assert.equal(await get('.sh-list button').count(),1)
  await get('.sh-list button').click()
  await tiles()
  assert.equal(await get('.rb-article button[title*="소견 비교 저장"]').getAttribute('aria-pressed'),'true')
  await btn('저장')
  await get('.site-nav a[href="#anatomy/list"]').click()
  await btn('모델 전체')
  await wait('.sh-filters output')
  assert.match(await get('.sh-filters output').textContent(),/276/)
  await get('.sh-groups button').filter({hasText:'정밀 모형'}).click()
  assert.equal(await get('.sh-item').count(),7)
  await layout('catalogue')
  await get('[data-id=models-EN-01] .sh-open').click()
  for(const [id,variant] of [['EN-01','콜로이드성 확장'],['TH-03','중격 소실']]){
    if(id==='TH-03')await page.goto(url+'#model/TH-03')
    await fine(id)
    if(!await get('.mesh-cut').count())await btn('단면 대조')
    await wait('.mesh-cut canvas[data-plane="2/0"]')
    assert.ok(Number(await get('.mesh-cut canvas').getAttribute('data-paths'))>0)
    await btn('Y')
    await page.getByRole('slider',{name:'절단 깊이'}).fill('0.28')
    await wait('.mesh-cut canvas[data-plane="1/0.28"]')
    await btn('모형 확대')
    await wait('.micro-stage canvas[data-pose*="1.2500"][data-quality=fine]')
    const pose=await get('.micro-stage canvas').getAttribute('data-pose')
    await btn(variant)
    await fine(id+'-change')
    assert.equal(await get('.micro-stage canvas').getAttribute('data-pose'),pose)
    await wait('.mesh-cut canvas[data-plane="1/0.28"]')
    assert.ok(Number(await get('.mesh-cut canvas').getAttribute('data-paths'))>0)
    await layout('slice-'+id)
    if(id==='EN-01')await btn('단면 대조')
    console.log('Mesh section',id)
  }
  await page.goto(url+'#atlas/mol/1N8Z')
  await fine('1N8Z')
  assert.ok(!requests.some(s=>s.includes('pdb-4OBE')))
  if(process.env.SCULPT_GL)assert.equal(await get('.rb-stage canvas').getAttribute('data-engine'),'webgl2')
  await btn('분자 움직임 재생')
  await page.waitForFunction(()=>Number(document.querySelector('.rb-stage canvas').dataset.separation)>.1)
  await btn('분자 일시 정지')
  await page.getByRole('slider',{name:'분자 분리'}).fill('80')
  await wait('.rb-stage canvas[data-separation="0.800"][data-quality=fine]')
  await btn('분자 초기화')
  await wait('.rb-stage canvas[data-separation="0.000"][data-quality=fine]')
  await layout('molecule')
  for(const {pdb} of (live?molecules.slice(0,2):molecules)){
    await get('.rb-path select').selectOption(pdb)
    await fine(pdb)
    assert.equal(new URL(page.url()).hash,'#atlas/mol/'+pdb)
    assert.match(await page.title(),/분자병리/)
    await get('.rb-parts button').nth(2).click()
    await wait('.rb-stage canvas[data-group="2"][data-quality=fine]')
  }
  console.log('Molecules checked',new Set(requests.filter(x=>x.includes('pdb-')&&!x.includes('draft'))).size)
  await page.goto(url+'#atlas/stain/her')
  await wait('.rb-slide img')
  await get('.rb-slide img').evaluate(el=>el.decode())
  await btn('실제 사진 확대')
  assert.equal(await page.getByLabel('염색 사진 선택').inputValue(),'7')
  await page.goto(url+'#atlas/stain/alc')
  await get('.rb-buttons button').filter({hasText:'Mucicarmine'}).click()
  await slide()
  const dye=page.getByLabel('모의 특수염색')
  assert.equal(await dye.inputValue(),'MC')
  const outputs=new Set()
  for(const key of ['AB','AB-PAS','MT','MC','PAS','H&E']){
    await dye.selectOption(key)
    await slide()
    outputs.add(await get('.slide>canvas').first().evaluate(c=>c.toDataURL('image/webp',.7).length))
    if(key==='AB-PAS')await layout('ab-pas')
  }
  assert.equal(outputs.size,6)
  console.log('Stain changes',outputs.size)
  await dye.selectOption('AB-PAS')
  for(const width of [1250,1152,1100,1024,1000,970,960,840,760,720,670,435,390,360,320]){
    await page.setViewportSize({width,height:845})
    await page.waitForTimeout(110)
    await layout('home'+width)
  }
  await atlas()
  await layout('small-index')
  await collection('분자병리')
  await get('[data-id=mol-4OBE] .sh-open').click()
  await fine('4OBE')
  await layout('small-molecular')
  await btn('분자병리 목록')
  await wait('.sh-browse')
  await page.getByLabel('통합 검색',{exact:true}).fill('VHL')
  await get('[data-id=read-ccrcc] .sh-open').click()
  await tiles()
  await layout('small-reading')
  await btn('시야 2')
  await btn('병변 표본 전장 표본 열기')
  await wait('.ps-pane[data-slide=ccrcc] .ps-plate[data-quality=fine]')
  const [route,key,x,y,k]=new URL(page.url()).hash.split('/')
  assert.equal(route,'#slide')
  assert.equal(key,'ccrcc')
  assert.ok(Math.abs(+x-scans.ccrcc.points[1][0]*scans.ccrcc.mpp)<.01)
  assert.ok(Math.abs(+y-scans.ccrcc.points[1][1]*scans.ccrcc.mpp)<.01)
  const width=(await get('.ps-field').first().boundingBox()).width
  assert.ok(Math.abs(+k*width-800)<2)
  assert.deepEqual(errors,[])
  console.log('Pathology dictionary passed',url)
}finally{
  if(errors.length)console.error(errors.slice(0,6))
  await close()
}
