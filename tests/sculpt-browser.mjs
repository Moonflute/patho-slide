import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright'
import {localSite} from './localSite.mjs'
import {specimens} from '../src/sculptCatalog.ts'

async function deployed(){
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/chromium',
    proxy:process.env.HTTPS_PROXY?{server:process.env.HTTPS_PROXY}:undefined})
  return {page:await browser.newPage({reducedMotion:'reduce'}),url:'https://moonflute.github.io/patho-slide/',close:()=>browser.close()}
}
const live=process.env.VERIFY_PAGES
const {page,url,close}=await (live?deployed():localSite())
const errors=[],files=[]
page.setDefaultTimeout(60000)
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{
  if(r.status()>=400)errors.push(r.status()+' '+r.url())
  if(r.url().endsWith('.vol'))files.push(r.url().split('/').at(-1))
})
const click=name=>page.getByRole('button',{name,exact:true}).click()
const scene=page.locator('.micro-stage canvas')
const fine=async(id,selector='')=>{
  await page.locator('.micro-stage canvas[data-id="'+id+'"][data-quality=fine]'+selector).waitFor()
  assert.ok(await scene.evaluate(c=>c.width>160&&c.height>120))
}
async function layout(name){
  await page.waitForFunction(()=>{
    const c=document.querySelector('.micro-stage canvas')
    return c?.dataset.quality==='fine'&&Math.abs(c.width/c.height-c.clientWidth/c.clientHeight)<.015
  })
  const issues=await page.evaluate(()=>Array.from(document.querySelectorAll('body,.micro,.micro-tools,.micro-head,.micro-foot,.micro-photo,.micro-camera,.organ-bar')).filter(
    el=>el.scrollWidth>el.clientWidth+2).map(el=>[el.className,el.clientWidth,el.scrollWidth]))
  assert.deepEqual(issues,[],name+' '+JSON.stringify(issues))
  if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'/check-'+name+'.jpg',quality:94})
}
async function compare(spec,tag){
  await click('표본 대조')
  await page.locator('.micro-photo img').first().waitFor()
  const count=await page.locator('.micro-photo').evaluate(async el=>{
    const frames=Array.from(el.querySelectorAll('img'))
    await Promise.all(frames.map(img=>img.decode()))
    return frames.length
  })
  assert.equal(count,spec.smear?1:16)
  await layout(tag+'-pair')
  await click('표본 대조')
}
async function gesture(id){
  const pose=await scene.getAttribute('data-pose')
  await scene.press('ArrowRight')
  await fine(id,':not([data-pose="'+pose+'"])')
  await click('모형 확대')
  await fine(id,'[data-pose*="1.2500"]')
  await click('절단')
  await fine(id,'[data-cut="0"]')
  await click('Y')
  await page.getByRole('slider',{name:'절단 깊이'}).fill('0.28')
  await fine(id,'[data-cut="0.28"]')
  await layout(id+'-cut')
  await click('모형 초기화')
  await fine(id,'[data-cut="null"]')
  assert.equal(await scene.getAttribute('data-pose'),pose)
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
  await page.setViewportSize({width:1240,height:838})
  await page.goto(url+'#model/GU-01',{waitUntil:'domcontentloaded'})
  await fine('GU-01')
  if(live)assert.ok(readFileSync('dist/index.html','utf8').includes(await page.locator('script[type=module]').getAttribute('src')))
  const engine=await scene.getAttribute('data-engine')
  if(process.env.SCULPT_GL)assert.equal(engine,'webgl2')
  console.log('Renderer',engine)
  assert.ok(files.includes('GU-01-sculpt.vol'))
  assert.ok(!files.some(name=>name.includes('-sculpt')&&!name.startsWith('GU-01')))
  const order=process.env.SCULPT_GL?['GU-01']:['GU-01','GI-08','HPB-01','CNS-02','EN-01','TH-03','L-06-0','L-06-1','L-06-2']
  for(const id of order){
    const spec=specimens[id]
    if(id==='L-06-0')await page.getByLabel('다른 정밀 모델 선택').selectOption('volume/L-06')
    else if(spec.smear)await page.locator('.micro-types button').nth(+id.at(-1)).click()
    else if(id!=='GU-01')await page.getByLabel('다른 정밀 모델 선택').selectOption('model/'+id)
    await fine(id)
    await page.locator('.micro-leader button').last().waitFor()
    await page.waitForFunction(n=>document.querySelectorAll('.micro-leader button').length===n,spec.parts.length)
    await layout(id)
    const part=1
    const tip=page.locator('.micro-leader').filter({hasText:spec.parts[part]}).locator('i').first()
    const p=await tip.boundingBox()
    await page.mouse.click(p.x+p.width/2,p.y+p.height/2)
    await fine(id,'[data-group="2"]')
    await page.locator('.micro-parts button').first().click()
    await fine(id,'[data-group="0"]')
    if(id==='GU-01'||id==='L-06-0')await gesture(id)
    if(!process.env.SCULPT_GL)await compare(spec,id)
    console.log('Checked',id,spec.parts.length,'structures')
  }
  if(!process.env.SCULPT_GL){
    await page.setViewportSize({width:390,height:844})
    await layout('cell-mobile')
    await compare(specimens['L-06-2'],'cell-mobile')
    await page.goto(url+'#model/GI-08')
    await fine('GI-08')
    await layout('mobile')
    await gesture('GI-08')
    await compare(specimens['GI-08'],'mobile')
    await page.keyboard.press('Escape')
    await page.waitForURL(url+'#GI-08')
    await click('정밀 해부')
    await fine('GI-08')
    await click('절편 연동')
    await page.locator('.model canvas[data-backend="volume-still"]').waitFor()
    await page.locator('.model canvas').press('ArrowRight')
    await page.locator('.model canvas[data-backend="volume"]').waitFor()
    await page.setViewportSize({width:1360,height:840})
    await page.keyboard.press('Escape')
    await page.getByLabel('장기별 조직 선택').selectOption('CNS-02')
    await click('정밀 해부')
    await fine('CNS-02')
    await page.getByRole('link',{name:'교육용 재구성 · 출처'}).waitFor()
  }
  assert.deepEqual(errors,[])
  console.log('Verified detailed anatomy controls and on-demand loading')
}finally{await close()}
