// Alternate identical high power or full-slide pyramid views in the same local browser. Wait for
// the active slide to change AND the new set of tiles to settle. Measure from
// the route change, with no remote traffic or headers identifying a reader.
import {resolve} from 'node:path'
import {localSite} from './localSite.mjs'
import {scans} from '../src/wsi.ts'
import {begin,poseHash} from '../src/studio/optics.ts'
import assert from 'node:assert/strict'
if(process.env.VERIFY_PAGES)throw Error('Local comparison only')
const archive=process.env.TILE_REFERENCE,baseline=process.env.COMPARE_ROOT
const modes=process.env.MODES??(baseline?'rbbr':archive?'wbbw':'ibbi')
assert.match(modes,/^[irbwW]+$/)
if(/[wW]/.test(modes))assert.ok(archive,'Set TILE_REFERENCE to the archive root')
if(modes.includes('r'))assert.ok(baseline,'Set COMPARE_ROOT to the reference build')
const base=process.env.TILE_LEVEL==='base'
let original=false,reference=false
const root=()=>reference?baseline:(process.env.TEST_ROOT||'dist')
const {page,url,close}=await localSite(root,f=>
  original&&(base!==f.includes('/detail/'))?resolve(archive,f):undefined)
const width=+(process.env.WIDTH||1440),height=width<=800?844:900
const ids=['adenoma','esca','brca','gbm','melanoma','cortex','thyroid','ovca','prostate','pancreas','bph','spleen']
const problems=[]
try{
  page.on('pageerror',e=>problems.push(e.message))
  page.on('response',r=>{if(!r.ok()&&r.status()!==304)problems.push([r.status(),r.url()])})
  await page.setViewportSize({width,height})
  const cdp=await page.context().newCDPSession(page)
  const start=()=>page.waitForSelector('.ps-pane[data-slide=mucosa] .ps-plate[data-quality=fine]')
  if(process.env.NETWORK){
    const [latency,rate]=process.env.NETWORK.split(',').map(Number)
    await cdp.send('Network.enable')
    await cdp.send('Network.emulateNetworkConditions',{offline:false,latency,downloadThroughput:rate,uploadThroughput:rate})
  }
  for(const [n,mode] of [...modes].entries()){
    await page.goto('about:blank')
    original=mode.toLowerCase()==='w'
    reference=mode==='r'
    await cdp.send('Network.clearBrowserCache')
    await page.goto(url+'#slide/mucosa')
    await start()
    await page.evaluate(mode=>{
      performance.setResourceTimingBufferSize(2048)
      if(mode==='i'||mode==='w')Object.defineProperty(window,'createImageBitmap',{value:undefined})
    },mode)
    const samples=[]
    for(const key of ids){
      const k=base?scans[key].mpp*1.14:width>800?.29:.61
      const hash='slide/'+poseHash({...begin(key,Math.floor(n/2)%2),k})
      const target=base?String(scans[key].maxLevel):'detail'
      const result=await page.evaluate(async({key,hash,original,target})=>{
        const next=()=>new Promise(ok=>requestAnimationFrame(ok))
        const begin=performance.now()
        location.hash=hash
        let first=0
        for(;;){
          await next()
          const plate=document.querySelector('.ps-pane[data-slide='+key+'] .ps-plate')
          const time=performance.now()-begin
          if(plate){
            const {quality,tiles,level}=plate.dataset
            if(tiles&&!first)first=Math.round(time)
            if(quality==='fine'&&time>25){
              const downloads=performance.getEntriesByType('resource')
                .filter(f=>f.startTime>=begin&&f.name.includes('/'+key+'/'+target+'/'))
              if(downloads.length||time>2000){
                const start=Math.min(...downloads.map(f=>f.startTime))
                const end=Math.max(...downloads.map(f=>f.responseEnd))
                return {key,first,ms:Math.round(time),level,count:+tiles,files:downloads.length,
                  launch:Math.round(start-begin),transfer:Math.round(end-start),paint:Math.round(begin+time-end),
                  avif:original?0:downloads.filter(f=>f.name.endsWith('.avif')).length,
                  bytes:downloads.reduce((total,f)=>total+f.encodedBodySize,0)}
              }
            }
            if(quality==='error')throw Error('Tile load failed on '+key)
          }
          if(time>15000)throw Error(JSON.stringify({key,hash:location.hash,quality:plate?.dataset.quality,
            shown:document.querySelector('.ps-pane')?.dataset.slide,files:performance.getEntriesByType('resource').length}))
        }
      },{key,hash,original,target})
      samples.push(result)
    }
    console.log(mode,width,JSON.stringify(samples))
    const sum=k=>samples.reduce((a,s)=>a+s[k],0)
    const percentile=(k,p)=>samples.map(s=>s[k]).sort((a,b)=>a-b)[Math.floor(p*samples.length)]
    console.log(mode,{width,tiles:sum('count'),files:sum('files'),avif:sum('avif'),bytes:sum('bytes'),
      first:percentile('first',.5),launch:percentile('launch',.5),transfer:percentile('transfer',.5),paint:percentile('paint',.5),median:percentile('ms',.5),p90:percentile('ms',.90)})
    assert.ok(samples.every(r=>r.files&&r.level===(base?'base':'detail')))
  }
  assert.deepEqual(problems,[])
}finally{await close()}
