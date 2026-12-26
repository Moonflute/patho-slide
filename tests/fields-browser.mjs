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
    const sel='body,.study-lab,.lab-controls'
    return [...document.querySelectorAll(sel)].filter(e=>e.clientWidth&&e.scrollWidth>e.clientWidth+2).map(e=>[e.className,e.clientWidth,e.scrollWidth])
  })
  assert.deepEqual(issues,[])
}
async function dims(node){
  const b=await node.boundingBox()
  return {x:b.x+b.width/2,y:b.y+b.height/2,w:b.width,h:b.height}
}

import {choices,studies} from '../src/foundations.ts'
import {field} from '../src/studyFormats.ts'
import {patterns} from '../src/atlasCatalog.ts'
const sections=Object.keys(patterns).flatMap(id=>['','-alt'].map(s=>'./specimens/'+id+s+'-hd.avif'))
const all=Object.keys(studies).flatMap(id=>choices(id).map((_,i)=>field(id,i)))
const ready=(n=1,render='image')=>page.waitForFunction(([n,render])=>
  document.querySelectorAll('.photo-field>canvas[data-render='+render+'][data-quality=fine]').length===n,[n,render])
const model=get('.photo-field>canvas').first()
const requests=()=>files.filter(f=>f.includes('/field-'))
try{
  await page.addInitScript(()=>{
    localStorage.setItem('patho-slide:ink:v2:./specimens/field-C-04-0.webp:display',
      JSON.stringify({brightness:100,contrast:100,saturate:100,turn:1}))
  })
  await jump('C-04')
  await wait('.em-lesson .em-raster canvas')
  assert.equal(requests().length,0)
  await btn('단일')
  await ready()
  assert.equal(requests().length,1)
  assert.ok(requests().at(-1).endsWith('field-C-04-0.avif'))
  assert.equal(await get('.photo-field').getAttribute('data-turn'),'1','annotations retain the existing plate key')
  const option=get('.work-pane .plate-choices button').nth(1)
  await option.hover()
  await page.waitForFunction(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/field-C-04-1.avif')))
  await option.click()
  await ready()
  assert.equal(requests().length,2)
  await get('.work-pane .plate-choices button').nth(0).click()
  await ready()
  assert.equal(requests().length,2)
  await btn('밀어서 비교')
  await ready()
  assert.equal(requests().length,2)
  await btn('나란히')
  await ready(2)
  assert.equal(requests().length,2)
  assert.equal(files.filter(f=>f.includes('teachingField')).length,0)
  await page.getByLabel('B 도식 선택').selectOption('2')
  await ready(2)
  assert.ok(requests().at(-1).endsWith('field-C-04-2.webp'))
  await btn('단일')
  await ready()
  await page.getByLabel('A 도식 선택').selectOption('2')
  await ready()
  assert.equal(requests().length,3)
  assert.deepEqual(errors,[])
  if(!live){
    await page.route('**/field-C-05-0.avif',r=>r.fulfill({status:200,body:'unknown format',contentType:'image/avif'}))
    await jump('C-05')
    await wait('.study-lab')
    await btn('단일')
    await ready(1,'canvas')
    assert.ok(files.some(f=>f.includes('teachingField')))
    const range=await model.evaluate(c=>{
      const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
      let hi=0,lo=255
      for(let i=0;i<pixels.length;i+=24){hi=Math.max(hi,pixels[i]);lo=Math.min(lo,pixels[i])}
      return hi-lo
    })
    assert.ok(range>70)
    await page.unroute('**/field-C-05-0.avif')
    await page.route('**/lesions/neutrophil.webp',r=>r.fulfill({status:200,body:'bad photograph',contentType:'image/webp'}))
    await jump('L-06')
    await page.getByLabel('기초 실습 선택').waitFor()
    await btn('단일')
    await page.getByText('사진을 열지 못했습니다.',{exact:false}).waitFor()
    assert.equal(await get('.photo-field>canvas[data-render]').count(),0,'do not substitute a diagram for clinical media')
    await page.unroute('**/lesions/neutrophil.webp')
    const summary=await page.evaluate(async urls=>{
      const queue=urls.slice()
      const failed=[],totals={}
      async function run(){
        while(queue.length){
          const url=queue.shift()
          const img=new Image()
          img.src=url
          try{
            await img.decode()
            if(url.endsWith('-hd.avif')){
              if(![1440,1600].includes(img.naturalWidth)||img.naturalHeight<800)throw Error()
            }else if(img.naturalWidth!==1320||img.naturalHeight!==990)throw Error()
            const key=url.endsWith('-hd.avif')?'central':url.split('.').at(-1)
            totals[key]=(totals[key]??0)+1
          }catch{failed.push(url)}
        }
      }
      await Promise.all([run(),run(),run()])
      return {failed,totals}
    },[...all,...sections])
    assert.deepEqual(summary.failed,[])
    assert.equal(summary.totals.central,176)
    assert.equal(summary.totals.avif+summary.totals.webp,325)
    console.log('Native Chromium decoders',summary.totals)
  }
  assert.deepEqual(errors,[])
  console.log('Comparison reuse · annotation continuity · fallback isolated to teaching fields')
}finally{if(errors.length)console.log(errors.slice(-3));await close()}
