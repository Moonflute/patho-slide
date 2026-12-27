import assert from 'node:assert/strict'
import {localSite} from './localSite.mjs'

const {page,url,close}=await localSite()
page.setDefaultTimeout(process.env.VERIFY_PAGES?45000:12000)
const errors=[],files=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{
  if(r.status()>=400)errors.push([r.status(),r.url()])
  files.push(new URL(r.url()).pathname)
})
const $=s=>page.locator(s)
const cutoff=page.getByRole('slider',{name:'양성 판정 기준'})
const jump=async name=>{
  await $('.sh-computing').click()
  await page.getByRole('button',{name,exact:true}).click()
}
async function expectScores(value,hits,falseAlarms){
  assert.equal(Number(await cutoff.inputValue()),value)
  assert.equal(await cutoff.getAttribute('aria-valuetext'),value.toFixed(2)+' 이상')
  assert.deepEqual(await $('.dp-scores tr').evaluateAll(rows=>rows.map(row=>row.querySelectorAll('[data-positive=true]').length)),[hits,falseAlarms])
  assert.deepEqual(await $('.dp-metric strong').allTextContents(),[hits*20+'%',(5-falseAlarms)*20+'%'])
  assert.deepEqual(await $('.dp-metric span:last-child').allTextContents(),['위음성 '+(5-hits)+'개','위양성 '+falseAlarms+'개'])
}
async function layout(width,height){
  await page.setViewportSize({width,height})
  for(const [name,selector] of [['시야 비교','.dp-levels [aria-pressed=true]'],['AI 판정 실습','#dp-cutoff']]){
    await jump(name)
    const problems=await page.evaluate(selector=>{
      const target=document.querySelector(selector)
      const errors=[]
      if(document.activeElement!==target)errors.push('focus')
      if(document.querySelector('.sh-header').getBoundingClientRect().top!==0||
         Math.abs(document.querySelector('.sh-foot').getBoundingClientRect().bottom-innerHeight)>1)errors.push('outer scroll')
      const box=target.closest('.dp-demo').getBoundingClientRect()
      const pane=document.querySelector('.sh-scroll').getBoundingClientRect()
      if(box.top<pane.top-1||box.bottom>pane.bottom+1&&box.height<=pane.height)errors.push([box.top,box.bottom,pane.top,pane.bottom])
      for(const el of document.querySelectorAll('.sh-scroll,.dp-intro,.dp-intro :is(div,table,th,td,button,p,h1,h2,h3)')){
        if(el.scrollWidth>el.clientWidth+2)errors.push([el.tagName,el.className,el.scrollWidth,el.clientWidth])
      }
      return errors
    },selector)
    assert.deepEqual(problems,[],name+' '+width+'×'+height+' '+JSON.stringify(problems))
  }
}

try{
  await page.goto(url+'#start/digital',{waitUntil:'networkidle'})
  await cutoff.waitFor()
  await page.evaluate(()=>document.fonts.ready)
  assert.equal(await $('.dp-art').count(),6)
  assert.equal(await $('.dp-scores td').count(),10)
  assert.equal(await $('canvas,.ps-pane,.ct-desk,.dp-intro img').count(),0)
  assert.deepEqual(files.filter(file=>/\/(?:specimens|lesions|wsi)\/|\.(vol|wasm)$|\/assets\/(Studio|Desk|HumanAtlas)-/.test(file)),[])
  const before=files.length
  await expectScores(.5,4,1)
  for(const [i,width] of [64,128,256].entries()){
    await $('.dp-levels button').nth(i).click()
    assert.equal(await $('.dp-levels [aria-pressed=true]').count(),1)
    assert.equal(await $('.dp-pixel .dp-result strong').textContent(),width+' µm')
    const offset=(320-width)/2
    assert.equal(await $('.dp-field svg').last().getAttribute('viewBox'),[offset,offset,width,width].join(' '))
  }
  await jump('AI 판정 실습')
  await page.keyboard.press('Home')
  await expectScores(0,5,5)
  await page.keyboard.press('End')
  await expectScores(1,0,0)
  await $('.dp-cuts button').last().click()
  await expectScores(.75,2,0)
  await cutoff.press('ArrowLeft')
  await expectScores(.70,2,1)
  await $('.dp-cuts button').first().click()
  await expectScores(.35,5,2)
  for(const [w,h] of [[1440,900],[1280,768],[1021,768],[841,720],[840,720],[768,1024],[720,480],[631,375],[630,480],[471,780],[390,844],[360,640],[320,568]])await layout(w,h)
  await page.getByRole('button',{name:'다크 모드'}).click()
  await layout(375,812)
  await expectScores(.35,5,2)
  assert.equal(page.url(),url+'#start/digital')
  assert.deepEqual(files.slice(before),[],'Changing controls should not fetch any assets')
  console.log('3 fields, 10 scored patches, threshold controls and 14 layouts passed. No follow-up requests.',files.filter(p=>p.includes('/Digital-')))
  await $('.sh-computing').click()
  await $('.dp-intro .sh-back').click()
  await $('.sh-task').first().waitFor()
  await $('.sh-computing').click()
  await cutoff.waitFor()
  await expectScores(.5,4,1)
  assert.deepEqual(errors,[])
}finally{await close()}
