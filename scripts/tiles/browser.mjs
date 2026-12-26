// Offline cross-check against the same source pixels, via HTMLImageElement
// and an sRGB 2D canvas. The synthetic host is fully intercepted by Playwright.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,mkdirSync,readdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {chromium} from 'playwright'
import {prefer} from './metrics.mjs'
import {sourceTile} from './baseSource.mjs'

const [root,tiles,cache]=process.argv.slice(2,5).map(s=>resolve(s))
const base=join(cache,'objects'),results=join(cache,'browser')
const benchmark=process.argv.includes('--benchmark')
const pyramid=process.argv.includes('--base')
const files=[]
for(const file of readdirSync(base).filter(f=>f.endsWith('.json')).sort()){
  if(!benchmark&&existsSync(join(results,file)))continue
  const candidate=JSON.parse(readFileSync(join(base,file)))
  if(!candidate.chosen)continue
  if(benchmark){
    const reviewed=JSON.parse(readFileSync(join(results,file)))
    for(const name of ['name','raw','avif','webp'])assert.equal(reviewed[name],candidate[name])
    if(!reviewed.pass)continue
  }
  const {name,w,h,source}=candidate
  const [key,level,r,c]=name.split('/')
  assert.equal(level!=='detail',pyramid,'Wrong dataset for '+name)
  const current=join(tiles,name+'.webp')
  files.push({candidate,file,paths:{
    raw:pyramid?null:join(root,source,key,'detail',[r,c,w,h].join('-')+'.rgb'),
    webp:existsSync(current)?current:join(cache,'previous',name+'.webp'),
    avif:join(base,file.replace('.json','.avif'))
  }})
}
assert.ok(files.length,'No new AVIF candidates to inspect')
mkdirSync(results,{recursive:true})
const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
})
try{
  const page=await browser.newPage()
  const version=browser.version()
  await page.route('**/*',async route=>{
    const parts=/^https:\/\/tiles\.invalid\/([0-9]+)\/(raw|webp|avif)$/.exec(route.request().url())
    if(!parts||!files[+parts[1]])return route.abort()
    const {candidate,paths}=files[+parts[1]],key=parts[2]
    const body=key==='raw'&&pyramid?sourceTile(root,candidate.source,candidate.name):readFileSync(paths[key])
    assert.equal(createHash('sha256').update(body).digest('hex'),candidate[key])
    await route.fulfill({body,contentType:key==='raw'?'application/octet-stream':'image/'+key,
      headers:{'Access-Control-Allow-Origin':'*'}})
  })
  await page.addScriptTag({content:readFileSync(new URL('./metrics.mjs',import.meta.url),'utf8').replaceAll('export ','')})
  await page.addScriptTag({content:`
    async function pair(i){
      const root='https://tiles.invalid/'+i+'/'
      return Promise.all(['webp','avif'].map(k=>fetch(root+k).then(r=>r.blob())))
    }
    async function decode(blob,draw){
      const path=URL.createObjectURL(blob)
      try{
        const img=new Image()
        img.decoding='async'
        img.src=path
        await img.decode()
        if(!draw)return
        const {naturalWidth:w,naturalHeight:h}=img
        const canvas=new OffscreenCanvas(w,h)
        const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
        ctx.drawImage(img,0,0)
        const bytes=ctx.getImageData(0,0,w,h).data
        const bitmap=await createImageBitmap(blob)
        if(bitmap.width!==w||bitmap.height!==h)throw Error('Bitmap size mismatch')
        ctx.drawImage(bitmap,0,0)
        bitmap.close()
        const pixels=ctx.getImageData(0,0,w,h).data
        let identical=true
        for(let i=0;i<bytes.length;i++)if(pixels[i]!==bytes[i]){identical=false;break}
        const rgb=new Uint8Array(w*h*3)
        for(let a=0,b=0;a<bytes.length;a+=4){
          rgb[b++]=bytes[a];rgb[b++]=bytes[a+1];rgb[b++]=bytes[a+2]
        }
        return {rgb,w,h,identical}
      }finally{URL.revokeObjectURL(path)}
    }
  `})
  console.log('Chromium',version,'candidates',files.length)
  if(benchmark){
    // Paired order, discard warmup. Network and hashing occur before timing.
    const batch=Math.min(files.length,6),runs=32
    const ms=[[],[],[],[]]
    for(let t=-2;t<runs;t++){
      const start=Math.max(0,Math.floor((files.length-batch)*t/(runs-1)))
      const times=await page.evaluate(async({start,batch,flip})=>{
        const pairs=await Promise.all(Array.from({length:batch},(_,j)=>pair(start+j)))
        const result=[]
        for(const i of [flip,flip+1,flip+2,flip+3].map(j=>j&3)){
          const begin=performance.now()
          await Promise.all(pairs.map(async p=>{
            if(i<2)return decode(p[i],false)
            const image=await createImageBitmap(p[i&1])
            image.close()
          }))
          result[i]=performance.now()-begin
        }
        return result
      },{start,batch,flip:t&3})
      if(t>=0)times.forEach((v,i)=>ms[i].push(v))
    }
    for(const [k,values] of ms.entries()){
      values.sort((a,b)=>a-b)
      console.log(['webp','avif','webp-bitmap','avif-bitmap'][k],batch,'tiles decoded per batch',runs,'runs (ms)',
        [0,.5,.95].map(p=>+values[Math.floor(values.length*p)].toFixed(2)))
    }
  }else{
    let selected=0
    for(const [i,{candidate,file}] of files.entries()){
      const {w,h,name,raw,webp,avif}=candidate
      const [before,after]=await page.evaluate(async({i,w,h})=>{
        const [both,ref]=await Promise.all([pair(i),fetch('https://tiles.invalid/'+i+'/raw').then(r=>r.arrayBuffer())])
        const src=new Uint8Array(ref)
        const results=[]
        for(const blob of both){
          const tile=await decode(blob,true)
          if(w!==tile.w||h!==tile.h)throw Error('Unexpected decoded dimensions')
          results.push({...auditPixels(src,tile.rgb,w,h),identical:tile.identical})
        }
        return results
      },{i,w,h})
      const pass=before.identical&&after.identical&&prefer(before,after)
      if(pass)selected++
      writeFileSync(join(results,file),JSON.stringify({name,version,raw,webp,avif,before,after,pass}))
      if((i+1)%50===0||i+1===files.length)console.log(i+1,'checked',selected,'passed')
    }
  }
}finally{await browser.close()}
