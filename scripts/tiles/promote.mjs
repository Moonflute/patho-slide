// Validate every input before changing a public filename. Retain a complete
// WebP backup of the replaced tiles outside the document root.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {copyFileSync,existsSync,mkdirSync,readFileSync,readdirSync,statSync,unlinkSync,writeFileSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {prefer} from './metrics.mjs'
import {region,sourceTile} from './baseSource.mjs'
import {avifList,indexCode} from './index.mjs'
import {scans,detailed} from '../../src/wsi.ts'
const hash=b=>createHash('sha256').update(b).digest('hex')
const digest=(rows,key)=>hash(rows.map(r=>r.name+' '+r[key]+'\n').join(''))
const read=f=>JSON.parse(readFileSync(f))
const [root,location]=process.argv.slice(2,4).map(s=>resolve(s))
const write=process.argv.includes('--write')
const base=process.argv.includes('--base')
const folder=join(location,'objects'),archive=join(location,'previous')
assert.ok(!location.startsWith(resolve('public')))
const files=readdirSync(folder).filter(f=>f.endsWith('.json')).sort()
const records=[],browser=[],selected=[],versions=new Set()
for(const file of files){
  const sample=read(join(folder,file))
  const {name,source,w,h,chosen}=sample
  const [key,level,row,col]=name.split('/')
  assert.equal(name.replaceAll('/','_')+'.json',file)
  assert.ok(Object.hasOwn(scans,key))
  assert.ok(source==='lab17'||source==='lab21')
  if(base){
    const bounds=region(name)
    assert.deepEqual([w,h],[bounds.w,bounds.h])
    assert.ok(sample.bytes>=24000)
    assert.equal(sample.raw,hash(sourceTile(root,source,name)))
  }else{
    assert.equal(level,'detail')
    assert.ok(detailed(key,+col,+row))
    // Existing DICOM window extraction rounds both edges on the native grid.
    assert.ok([512,513].includes(w)&&[512,513].includes(h))
    const original=join(root,source,key,'detail',[row,col,w,h].join('-')+'.rgb')
    assert.equal(statSync(original).size,w*h*3)
    assert.equal(sample.raw,hash(readFileSync(original)))
  }
  const webp=join('public/wsi',name+'.webp'),avif=join('public/wsi',name+'.avif')
  if(existsSync(webp)){
    assert.equal(hash(readFileSync(webp)),sample.webp)
    assert.equal(statSync(webp).size,sample.bytes)
  }else{
    assert.equal(hash(readFileSync(avif)),sample.avif)
    assert.equal(hash(readFileSync(join(archive,name+'.webp'))),sample.webp)
  }
  records.push(sample)
  if(!chosen)continue
  if(base){
    assert.ok(Math.abs(chosen-(source==='lab21'?66:68))<=1)
    assert.ok(sample.attempts.some(([q,size,pass])=>pass&&q===chosen&&size===sample.next))
  }else assert.equal(chosen,source==='lab21'?70:75)
  const candidate=join(folder,file.replace('.json','.avif'))
  assert.equal(hash(readFileSync(candidate)),sample.avif)
  assert.equal(statSync(candidate).size,sample.next)
  assert.ok(prefer(sample.before,sample.after)&&sample.next<=.94*sample.bytes)
  const review=read(join(location,'browser',file))
  for(const id of ['name','avif','raw','webp'])assert.equal(review[id],sample[id])
  versions.add(review.version)
  assert.equal(review.pass,review.before.identical&&review.after.identical&&prefer(review.before,review.after))
  if(!review.pass){assert.ok(existsSync(webp));continue}
  selected.push(sample)
  browser.push(review)
}
assert.equal(records.length,base?1675:3391)
assert.equal(versions.size,1)
const byName=(a,b)=>a.name<b.name?-1:a.name>b.name?1:0
records.sort(byName)
selected.sort(byName)
const total=(data,key)=>data.reduce((sum,x)=>sum+x[key],0)
function gains(items){
  return Object.fromEntries(['rgb','dark','edge','luma','ssim'].map(key=>{
    const values=items.filter(r=>r.before[key]!=null).map(s=>s.after[key]-s.before[key]).sort((a,b)=>a-b)
    const [a,b]=[values[0],values[values.length>>1]]
    return [key,{min:+a.toFixed(8),median:+b.toFixed(8),count:values.length}]
  }))
}
function summary(rows){
  return {count:rows.length,webp:total(rows,'bytes'),avif:total(rows,'next'),
    sourceHash:digest(rows,'raw'),beforeHash:digest(rows,'webp'),afterHash:digest(rows,'avif')}
}
const stats={
  reference:base?'315e0e447cf8cf83c66144c21c88373594281c3e':'970fa3e3e55fc575b8775e3920541e0e6e947aee',
  examined:records.length,availableHash:digest(records,'raw'),
  checked:records.filter(r=>r.chosen).length,chromium:[...versions][0],
  ...summary(selected),sharpGains:gains(selected),browserGains:gains(browser),
  groups:Object.fromEntries(Object.entries(Object.groupBy(selected,r=>r.name.split('/')[0])).map(([k,rows])=>[k,summary(rows)]))
}
console.log('Inspected',stats.examined,'candidates',stats.checked,'selected',stats.count,'saved',stats.webp-stats.avif)
console.log('Chromium',stats.chromium,'changes',stats.browserGains)
if(write){
  // Refuse edits to the set between the verification above and replacement.
  for(const {name,avif,webp} of selected){
    const original=join('public/wsi',name+'.webp'),backup=join(archive,name+'.webp')
    if(!existsSync(original))continue
    const published=join('public/wsi',name+'.avif')
    mkdirSync(dirname(backup),{recursive:true})
    if(!existsSync(backup))copyFileSync(original,backup)
    assert.equal(hash(readFileSync(backup)),webp)
    if(!existsSync(published))copyFileSync(join(folder,name.replaceAll('/','_')+'.avif'),published)
    assert.equal(hash(readFileSync(published)),avif)
    assert.equal(hash(readFileSync(original)),webp)
    unlinkSync(original)
  }
  assert.deepEqual(avifList(base).sort(),selected.map(s=>s.name).sort())
  writeFileSync(base?'scripts/tiles/baseSelection.json':'scripts/tiles/selection.json',JSON.stringify(stats,null,2)+'\n')
  writeFileSync(base?'src/pyramidFormats.ts':'src/detailFormats.ts',indexCode(base))
}
