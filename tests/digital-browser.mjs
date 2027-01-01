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
  await $('.dp-catalog').waitFor()
  assert.equal(await $('.dp-group').count(),4)
  assert.equal(await $('.dp-row').count(),16)
  assert.equal(await $('.dp-row a').count(),32)
  assert.ok(!files.some(f=>/DigitalBasics-|Workbench-|Reader-/.test(f)))
  await $('.dp-overview').click()
  await cutoff.waitFor()
  await page.evaluate(()=>document.fonts.ready)
  assert.equal(await $('.dp-art').count(),6)
  assert.equal(await $('.dp-scores td').count(),10)
  assert.equal(await $('canvas,.ps-pane,.ct-desk,.dp-intro img').count(),0)
  assert.deepEqual(files.filter(file=>/\/(?:specimens|lesions|wsi)\/|\.(vol|wasm)$|\/assets\/(Studio|Desk|HumanAtlas)-/.test(file)),[])
  const before=files.length
  assert.equal(await $('.dm-jumps button').count(),7)
  const snapshot=async name=>{
    if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+'/'+name+'.png'})
  }
  await snapshot('digital')
  await jump('스캔·초점')
  const z=page.getByRole('slider',{name:'초점 높이'})
  await z.press('End')
  assert.match(await $('#dm-focus [role=status]').textContent(),/A입니다/)
  await page.getByRole('button',{name:'초점 지도 적용'}).click()
  assert.ok(await z.isDisabled())
  await jump('타일 요청')
  await page.getByRole('slider',{name:'타일 시야 이동'}).press('Home')
  assert.match(await $('#dm-tiles svg').textContent(),/새 요청 0/)
  await $('#dm-tiles .dm-choice button').last().click()
  assert.match(await $('#dm-tiles svg').textContent(),/768 µm/)
  await jump('합성곱')
  await $('.dm-map button').nth(0).click()
  assert.equal(await $('.dm-input [data-window=true]').count(),9)
  assert.equal(await $('#dm-filter output b').textContent(),'11')
  await $('.dm-map button').nth(2).click()
  assert.equal(await $('#dm-filter output b').textContent(),'0')
  await page.getByRole('button',{name:'중심 강조'}).click()
  await snapshot('cnn')
  await jump('슬라이드 집계')
  const weighted=await $('#dm-pool .dm-formula b').textContent()
  await $('#dm-pool .dm-choice button').last().click()
  assert.ok(Number(await $('#dm-pool .dm-formula b').textContent())<Number(weighted))
  await jump('환자 단위 검증')
  assert.equal(await $('#dm-validation output b').textContent(),'15.4%')
  await $('#dm-validation .dm-choice button').last().click()
  assert.equal(await $('#dm-validation output b').textContent(),'94.7%')
  for(const entry of await $('.dm-notes summary').all())await entry.click()
  assert.equal(await $('.dm-notes details[open]').count(),7)
  console.log('Focus, tile reuse, CNN, attention, PPV and theory notes passed')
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
  assert.equal(page.url(),url+'#start/digital/basics')
  assert.deepEqual(files.slice(before),[],'Changing controls should not fetch any assets')
  console.log('3 fields, 10 scored patches, threshold controls and 14 layouts passed. No follow-up requests.',files.filter(p=>p.includes('/Digital-')))
  await $('.sh-computing').click()
  await $('.dp-catalog').waitFor()
  await $('.site-nav nav a[href="#start"]').click()
  await $('.sh-task').first().waitFor()
  await $('.sh-computing').click()
  await $('.dp-overview').click()
  await cutoff.waitFor()
  await expectScores(.5,4,1)
  assert.deepEqual(errors,[])
}finally{await close()}
