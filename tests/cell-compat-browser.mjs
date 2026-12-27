// Run after npm run build. FULL_CELLS=1 includes every 3D practical.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {localSite} from './localSite.mjs'
import {studies} from '../src/foundations.ts'
import {hasVolume} from '../src/practical.ts'

const {page,url,close}=await localSite()
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})
page.setDefaultTimeout(30000)
const goto=id=>page.goto(url+'#'+id,{waitUntil:'domcontentloaded'})
const click=name=>page.getByRole('button',{name,exact:true}).click()
const cell='.cells canvas',solid='.practice-volume canvas'
const fine=selector=>page.locator(selector+'[data-quality=fine]').first().waitFor()
const label=()=>page.locator('.cell-caption').textContent()
async function pixels(selector,engine='canvas-worker'){
  await fine(selector)
  return page.locator(selector).first().evaluate((el,engine)=>{
    if(el.dataset.backend!==engine)throw Error('Wrong backend '+el.dataset.backend)
    const bytes=el.getContext('2d').getImageData(0,0,el.width,el.height).data
    let hash=0,count=0
    for(let i=0;i<bytes.length;i+=28){
      if(bytes[i+3]>48)count++
      hash=(Math.imul(hash,31)+bytes[i]*3+bytes[i+1]*5+bytes[i+2]*7+bytes[i+3])>>>0
    }
    if(count<40)throw Error('No visible cell surface')
    return hash
  },engine)
}
async function openPractical(id){
  await goto('volume/'+id)
  if(id==='L-06')await click('절편 연동')
  await page.locator('.volumes .photo-field canvas[data-render][aria-label^="'+id+'"]').waitFor()
  await fine(solid)
}
async function loseContext(selector){
  await fine(selector)
  return page.locator(selector).evaluate(canvas=>{
    if(canvas.dataset.backend!=='webgl2')return false
    const ext=canvas.getContext('webgl2').getExtension('WEBGL_lose_context')
    ext?.loseContext()
    return !!ext
  })
}
try{
  if(!process.env.VERIFY_PAGES){
    await goto('L-02')
    await page.locator('.cell-caption').waitFor()
    const choice=await label()
    if(await loseContext(cell)){
      await page.locator(cell+'[data-backend^=canvas]').waitFor()
      await pixels(cell)
      assert.equal(await label(),choice)
      await click('미토콘드리아')
      await click('절단면 열기')
      if(await loseContext(solid)){
        await page.locator(solid+'[data-backend^=canvas]').waitFor()
        await pixels(solid)
        assert.equal(await page.getByRole('button',{name:'절단면 열기'}).getAttribute('aria-pressed'),'true')
        console.log('Selection and cut settings survive loss of the WebGL context.')
      }
    }
    await page.goto('about:blank')
  }
  await page.addInitScript(()=>{
    const standard=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      if(type.startsWith('webgl')){
        if(window.brokenGL)throw new DOMException('WebGL is blocked','SecurityError')
        return null
      }
      return standard.call(this,type,...args)
    }
    const NativeWorker=window.Worker
    window.Worker=class extends NativeWorker{
      constructor(path,...args){
        if(window.blockRaster&&String(path).includes('cellRasterWorker'))throw new DOMException('Worker blocked','SecurityError')
        super(path,...args)
      }
    }
  })
  await page.setViewportSize({width:1200,height:820})
  await goto('L-02')
  await page.locator('.cell-caption').waitFor()
  if(process.env.VERIFY_PAGES)assert.ok(readFileSync('dist/index.html','utf8').includes(await page.locator('script[type=module]').getAttribute('src')))
  const before=await pixels(cell)
  await page.locator(cell).press('ArrowLeft')
  assert.notEqual(await pixels(cell),before)
  await click('세포 확대')
  assert.notEqual(await pixels(cell),before)
  await click('세포 시점 복원')
  assert.equal(await pixels(cell),before)
  const first=await label(),box=await page.locator(cell).boundingBox()
  await page.mouse.click(box.x+box.width*.5+box.height/4.94,box.y+box.height*.5)
  await page.waitForFunction(first=>document.querySelector('.cell-caption').textContent!==first,first)
  assert.ok((await page.locator('.chosen').textContent()).includes((await label()).split('#')[1]))
  await click('미토콘드리아')
  const uncut=await pixels(solid)
  await click('절단면 열기')
  assert.notEqual(await pixels(solid),uncut)
  const plane=page.getByLabel('입체 절단 위치')
  await plane.press('Home')
  assert.equal(await plane.inputValue(),'-1.2')
  await page.locator('.volumes .photo-field canvas[aria-label$="-1.2"]').waitFor()
  await click('능선')
  await click('분리 관찰')
  await pixels(solid)
  await click('선택한 세포로 돌아가기')
  await page.locator('.cell-caption').waitFor()
  await pixels(cell)
  console.log('Cell picking, linked organelle cuts and camera controls work without WebGL.')
  await openPractical('L-06')
  const neutrophil=await pixels(solid),rect=await page.locator(solid).boundingBox()
  await page.mouse.click(rect.x+rect.width*.51,rect.y+rect.height*.31)
  await page.locator('.volume-hint button').waitFor()
  await click('연속 절편 보기')
  await click('25%')
  assert.equal(await plane.inputValue(),'0.3')
  await click('호산구')
  const eosinophil=await pixels(solid)
  await click('호염기구')
  const basophil=await pixels(solid)
  assert.equal(new Set([neutrophil,eosinophil,basophil]).size,3)
  console.log('All three granulocyte models, 3D selection and serial sections work.')
  if(process.env.FULL_CELLS){
    let checked=0
    for(const id of Object.keys(studies).filter(hasVolume)){
      await openPractical(id)
      await pixels(solid)
      if(++checked%10===0)console.log(checked,id)
    }
    assert.equal(checked,63)
    console.log('All',checked,'practicals display a model and a section.')
  }
  await page.evaluate(()=>{window.blockRaster=window.brokenGL=true})
  await page.setViewportSize({width:390,height:844})
  await goto('L-01')
  await page.locator('.cell-caption').waitFor()
  const portrait=await pixels(cell,'canvas')
  const model=await page.locator(cell).boundingBox()
  assert.ok(model.y>=0&&model.y+model.height<=844,'Cell lesson opens with the model in view')
  await click('세포 확대')
  assert.notEqual(await pixels(cell,'canvas'),portrait)
  await openPractical('C-06')
  const mito=await pixels(solid,'canvas')
  await page.locator(solid).press('ArrowUp')
  assert.notEqual(await pixels(solid,'canvas'),mito)
  const width=await page.locator(solid).evaluate(el=>el.clientWidth)
  await page.setViewportSize({width:844,height:390})
  await page.waitForFunction(({selector,width})=>{
    const c=document.querySelector(selector)
    return c.clientWidth!==width&&c.clientHeight>200&&Math.abs(c.width/c.height-c.clientWidth/c.clientHeight)<.03
  },{selector:solid,width})
  await pixels(solid,'canvas')
  console.log('Direct Canvas rendering works at phone sizes with restricted WebGL and cell worker.')
  assert.deepEqual(errors,[])
}finally{await close()}
