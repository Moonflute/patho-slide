import assert from 'node:assert/strict'
import {localSite} from './localSite.mjs'
import {sets,sequence} from '../src/serial/library.ts'
const {page,url,close}=await localSite()
const errors=[],seen=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{
  if(!r.ok())errors.push(r.status()+' '+r.url())
  if(r.url().includes('/seq-'))seen.push(r.url().split('/').at(-1))
})
const native=()=>seen.filter(f=>/-\d+\.webp$/.test(f))
const btn=name=>page.getByRole('button',{name,exact:true})
const go=(id,n)=>page.goto(url+'#anatomy/series/'+id+(n?'/'+n:''))
const get=s=>page.locator(s)
const ready=async(n,power=40)=>{
  const attr='[data-frame="'+n+'"][data-quality=fine]'
  await get('.ss-left canvas'+attr+'[data-native="'+power+'"]').waitFor({timeout:6000})
  await get('.ss-right canvas'+attr).waitFor({timeout:6000})
  assert.equal(await get('.ss-film button[aria-current=true]').getAttribute('aria-label'),'원본 번호 '+n)
}
const pixels=()=>get('.ss-left canvas').evaluate(el=>{
  const {width:w,height:h}=el
  const data=el.getContext('2d').getImageData(0,0,w,h).data
  let sum=0
  for(let i=1;i<data.length;i+=136)sum+=data[i]
  return sum
})
try{
  await go('colon',19)
  await ready(19)
  await get('.ss-right canvas[data-serial="surface"][data-native="40"]').waitFor({timeout:3000})
  assert.deepEqual(native().sort(),['seq-c1-19.webp','seq-c4-19.webp'])
  assert.equal(seen.filter(f=>f.endsWith('-s.webp')).length,8)
  assert.equal(await get('.ss-film img').count(),8)
  const sum=await pixels()
  await btn('샘 D').click()
  await btn('선택만').click()
  assert.equal(await btn('선택만').getAttribute('aria-pressed'),'true')
  assert.notEqual(await pixels(),sum)
  await btn('절편 순서대로 재생').click()
  await get('.ss-left canvas[data-frame="22"][data-quality=preview]').waitFor({timeout:5000})
  assert.equal(native().length,2)
  assert.ok(seen.includes('seq-c4-22-s.webp'))
  await btn('절편 재생 멈춤').click()
  const n=Number((await get('.ss-film button[aria-current=true]').getAttribute('aria-label')).split(' ').pop())
  await ready(n)
  assert.equal(native().length,4)
  await btn('원본 방향').click();await ready(n,10)
  const base=await pixels()
  await btn('40× 촬영').click();await ready(n)
  assert.notEqual(await pixels(),base)
  assert.equal(native().length,4,'toggling optical magnification should use the small LRU')
  await btn('절편 배열').click()
  await page.keyboard.press('ArrowLeft')
  const i=sequence('colon').findIndex(f=>f.n===n)
  await ready(sequence('colon')[i-1].n)
  await get('.ss-right canvas').press('End')
  await ready(23)
  const widths=[1440,1245,1024,967,860,768,720,610,475,390,344,320]
  for(const width of widths){
    await page.setViewportSize({width,height:width<=390?657:785})
    const result=await page.evaluate(async()=>{
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))
      const el=s=>document.querySelector(s),box=s=>el(s).getBoundingClientRect()
      const full=['.ss-body','.ss-top','.ss-left','.ss-right','.ss-notes'].filter(s=>el(s).scrollWidth>el(s).clientWidth+1)
      return {overflow:full,overlaps:box('.ss-right').bottom>box('.ss-notes').top+1,
        clipped:box('.ss-film [aria-current="true"]').right>box('.ss-film').right+1,
        tiny:box('.ss-left canvas').height<153||box('.ss-right canvas').height<153}
    })
    assert.deepEqual(result,{overflow:[],overlaps:false,clipped:false,tiny:false},'layout at '+width+': '+JSON.stringify(result))
  }
  await page.setViewportSize({width:1024,height:780})
  for(const {id} of sets.slice(1)){
    await get('.ss-top select').selectOption(id)
    const list=sequence(id)
    await ready(list[Math.floor(list.length/2)].n,10)
    assert.equal(await get('.ss-film img').count(),list.length)
    await btn('원본 번호 '+list[0].n).click()
    await ready(list[0].n,10)
    assert.equal(await btn('40× 촬영').isDisabled(),!list[0].box)
    assert.ok((await get('a[href*="serial.html"]').getAttribute('href')).endsWith('#'+id))
  }
  await go('colon',16);await ready(16)
  await go('colon',14);await ready(14)
  await page.addInitScript(()=>{
    localStorage.setItem('ps:workstation:dark','true')
    const original=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      return kind.startsWith('webgl')?null:original.call(this,kind,...args)
    }
  })
  await page.reload()
  await ready(14)
  assert.equal(await btn('샘 표면').isDisabled(),true)
  assert.equal(await get('.app.dark canvas[aria-label="정렬된 절편의 입체 배열"]').count(),1)
  await btn('다음 절편').click()
  await ready(15)
  await page.goto(url+'specimens/serial.html#border')
  assert.equal(await get('.rows a').count(),36)
  assert.deepEqual(errors,[])
  console.log('Verified native photographs, deferred playback, linked GL caps, 6 series, 12 layouts and non-WebGL fallback.')
}finally{await close()}
