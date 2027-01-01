import assert from 'node:assert/strict'
import {localSite} from './localSite.mjs'
import {internalAction} from './interior-action.mjs'

// Keep layout and camera identical between builds for pixel comparisons.
if(process.env.VERIFY_PAGES)throw Error('Use local builds for interior measurements')
const before=process.env.COMPARE_ROOT,after=process.env.TEST_ROOT||'dist'
const order=before?'abbabaab':'aa'
const check=process.env.CHECK_FRAMES==='1'
const actions=[
  ['내부'],['3D 조직 모델 전체 화면'],['절단 방위',43],['절단면 열기'],
  ['절단면 열기'],['층 분리',86],['혈관 표시'],['층 초기화']
]
const median=items=>{
  const a=items.toSorted((x,y)=>x-y)
  return (a[Math.floor(a.length/2)]+a[Math.floor((a.length-1)/2)])/2
}
let root=after
const {page,url,close}=await localSite(()=>root)
const errors=[],frames=[],runs={a:[],b:[]}
page.on('pageerror',error=>errors.push(error.message))
page.on('response',r=>{if(!r.ok())errors.push([r.status(),r.url()])})
try{
  await page.setViewportSize({width:1000,height:720})
  page.setDefaultTimeout(50000)
  console.log('Chromium',page.context().browser().version(),page.viewportSize())
  for(const build of order){
    root=build==='b'?before:after
    await page.goto('about:blank')
    await page.goto(url+'#GI-01')
    await page.locator('.model canvas[data-quality=fine]').waitFor()
    await page.locator('.slide > canvas[data-quality=fine]').first().waitFor()
    const sample=[]
    for(const [i,[name,n]] of actions.entries()){
      sample.push(await internalAction(page,name,n))
      if(check){
        const frame=await page.locator('.model canvas').evaluate(async c=>{
          const {data}=c.getContext('2d').getImageData(0,0,c.width,c.height)
          return [c.width,c.height,...new Uint8Array(await crypto.subtle.digest('SHA-256',data))]
        })
        frames[i]??=frame
        assert.deepEqual(frame,frames[i],name+' rendered different pixels')
      }
    }
    runs[build].push(sample)
    console.log(root,sample.map(r=>r.fine).join(' '))
  }
  for(const key of before?['b','a']:['a']){
    const trials=runs[key]
    const times=actions.map(([name],i)=>({
      name,first:median(trials.map(t=>t[i].first)),fine:median(trials.map(t=>t[i].fine))
    }))
    const total=median(trials.map(t=>t.reduce((sum,r)=>sum+r.fine,0)))
    console.log(JSON.stringify({root:key==='b'?before:after,times,total,framesChecked:frames.length}))
  }
  assert.deepEqual(errors,[])
}finally{await close()}
