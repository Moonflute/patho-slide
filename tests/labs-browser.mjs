import assert from 'node:assert/strict'
import {localSite} from './localSite.mjs'
import {labs} from '../src/digital/guide.ts'
const {page:p,url,close}=await localSite()
p.setDefaultTimeout(process.env.VERIFY_PAGES?50000:18000)
const files=[],errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('response',res=>{
  files.push(res.url())
  if(res.status()>=400)errors.push(res.status()+' '+res.url())
})
const $=s=>p.locator(s),click=name=>$('.dx-desk').getByRole('button',{name,exact:true}).click()
const output=()=>$('.dx-desk .dx-result').innerText()
const check=name=>$('.dx-desk').getByRole('checkbox',{name,exact:true}).check()
async function layout(id,width){
  await p.setViewportSize({width,height:width>800?900:810})
  await p.evaluate(()=>document.fonts.ready)
  const problems=await p.evaluate(()=>{
    const sel='.sh-scroll,.dp-intro,.dp-current,.dx-panel,.dx-panel :is(figure,div,table,button,p,label,th,td),.dx-footer'
    return [...document.querySelectorAll(sel)].filter(el=>el.clientWidth&&el.scrollWidth>el.clientWidth+2).map(el=>[el.tagName,el.className,el.clientWidth,el.scrollWidth])
  })
  assert.deepEqual(problems,[],id+' '+width+'px '+JSON.stringify(problems))
}
try{
  await p.goto(url+'#start/digital',{waitUntil:'networkidle'})
  assert.ok(!files.some(x=>/Workbench-|\.vol$|\/wsi\//.test(x)))
  await $('.dp-row a[href="#start/digital/identity"]').click()
  for(const [i,[id]] of labs.entries()){
    const el=$('[data-lab='+id+'] .dx-panel')
    await el.waitFor()
    assert.equal(p.url(),url+'#start/digital/'+id)
    if(id==='tiles')await p.waitForFunction(()=>document.querySelector('.dx-result strong')?.textContent.includes('KiB'))
    if(i===8)await p.getByRole('button',{name:'다크 모드'}).click()
    for(const width of [320,390,821,1366]){
      await layout(id,width)
      if(process.env.CAPTURE&&[390,1366].includes(width))await p.screenshot({path:process.env.CAPTURE+'/'+id+width+'.png'})
    }
    switch(id){
      case 'identity':await click('재스캔');assert.match(await output(),/적절한/);break
      case 'focus':await click('전체 측정');assert.match(await output(),/0\/7/);break
      case 'scale':await click('1/8');assert.match(await output(),/2.0 px/);break
      case 'tiles':await click('오른쪽');await click('원위치');assert.match(await output(),/재사용 4/);await click('확대');break
      case 'color':await click('유리');await check('가상 펜 자국 추가');await click('마스크');assert.match(await output(),/선택점 포함/);assert.match(await $('.dx-stage small').innerText(),/36, 70, 149/);break
      case 'segment':assert.match(await output(),/6개/);await click('이진화');assert.match(await output(),/3개/);await click('실제 H&E');assert.match(await output(),/기준 주석/);break
      case 'coords':await check('화면 90° 회전');assert.match(await output(),/오차 0.00/);await check('다른 절편에서 10 µm 이동 가정');assert.match(await output(),/10.00/);break
      case 'ihc':{const text=await output();await check('림프구를 잘못 포함');assert.notEqual(text,await output());break}
      case 'conv':await click('Stride 2');await check('2 × 2 최대 풀링');assert.match(await output(),/수용영역 5 × 5/);break
      case 'train':await click('10회 학습');assert.match(await output(),/10회 학습/);break
      case 'embed':await check('위치 좌표 추가');await check('전체 어텐션 행렬');assert.equal(await $('.dx-stage rect').count(),257);break
      case 'mil':await check('12번 접힘 제외');assert.match(await output(),/가중치 합 1.000/);break
      case 'errors':await click('5 FN');assert.match(await output(),/작은 병소/);break
      case 'metrics':await click('PR');await click('기관 B');assert.match(await output(),/FP|AUROC/);break
      case 'split':await click('패치 분리');assert.match(await output(),/중복 60명/);break
      case 'drift':await check('교체 후 독립 재판독 결과 공개');assert.match(await output(),/4%/);break
    }
    console.log('OK',id)
    if(i<labs.length-1)await $('.dx-footer button').last().click()
  }
  assert.deepEqual(errors,[])
  assert.equal(files.filter(x=>x.includes('donor.vol')).length,1)
  console.log('16 digital labs, 64 layouts, selective loading and computations passed')
}finally{
  if(errors.length)console.log(errors.slice(-6))
  await close()
}
