import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {crypts,cryptPath,cryptFor,rotationTitle} from '../src/crypt/directory.ts'
import {turn,count,group,crop,pairMode,placement,subfield,wrap,parse,viewPath} from '../src/crypt/view.ts'
import {lessons} from '../src/crypt/observations.ts'
import {catalogue} from '../src/modelIndex.ts'
import {credits} from '../scripts/crypt/credits.mjs'
import {Sheets} from '../src/crypt/sheets.ts'

const root='public/specimens/crypt/'
const source=JSON.parse(readFileSync('scripts/crypt/source.json'))
const fields=JSON.parse(readFileSync('scripts/crypt/fields.json'))
const read=key=>readFileSync(root+key+'.webp')
function dims(key){
  const buf=read(key)
  assert.equal(buf.toString('ascii',8,12),'WEBP')
  const marker=buf.toString('ascii',12,16)
  assert.equal(marker,'VP8 ')
  return [buf.readUInt16LE(26)&16383,buf.readUInt16LE(28)&16383]
}

test('one credited article, four distinct rotations and 17 fields, no video or audio streams',()=>{
  const index=readFileSync('public/specimens/crypt.html','utf8')
  assert.equal(index,credits())
  assert.equal(source.pmc,'PMC9500441.1')
  assert.equal(source.license,'https://creativecommons.org/licenses/by/4.0/')
  assert.ok(source.authors.length===18&&source.authors.every(name=>index.includes(name)))
  const rows=catalogue([]).filter(o=>o.type===rotationTitle)
  assert.equal(rows.length,4)
  assert.equal(Object.keys(fields).length,17)
  assert.deepEqual(source.views.map(v=>v.id),crypts.map(c=>c.id))
  const all=[]
  for(const {id,supplement,crop:[x,y,w,h]} of source.views){
    assert.equal(source.sha256['mmc'+supplement+'.mp4'].length,64)
    assert.ok(index.includes('#mmc'+supplement+'"'))
    assert.ok(x+w<=1280&&y+h<=720)
    const model=rows.find(m=>m.path===cryptPath(id))
    assert.ok(model.poster.endsWith('/crypt/'+id+'-thumb.webp'))
    assert.equal(model.topic,id==='straight'?'GI-01':'GI-03')
    assert.deepEqual(dims(id+'-thumb'),[144,156])
    assert.deepEqual(dims(id+'-preview'),[4*w,3*h])
    assert.ok(read(id+'-preview').length<280000)
    all.push(id+'-thumb',id+'-preview')
    for(let n=0;n<count;n++){
      const key=id+'-'+n
      assert.deepEqual(dims(key),[4*w,2*h])
      all.push(key)
      assert.ok(read(key).length<210000)
    }
    assert.equal(lessons[id].options.length,3)
    assert.ok(lessons[id].options[lessons[id].correct])
    for(const field of lessons[id].fields){
      const key=id+'-'+field.key
      const [fig,,l,t,r,b]=fields[key]
      assert.equal(field.figure,fig)
      const [width,height]=dims(key)
      assert.deepEqual([width,height],[r-l,b-t])
      if(['he','pas'].includes(field.key))assert.match(field.relation,/인접 조직/)
      assert.ok(index.includes('id="'+key+'"'))
      all.push(key)
      assert.deepEqual(subfield(id,field.key,0,width,height),[0,0,width,height])
      for(let p=1;p<=(field.inspect?.length??0);p++){
        const [x,y,w,h]=subfield(id,field.key,p,width,height)
        assert.ok(w>130&&h>125&&x>=0&&y>=0&&x+w<=width&&y+h<=height,key+' '+p)
      }
    }
  }
  assert.deepEqual(readdirSync(root).sort(),all.map(n=>n+'.webp').sort())
  assert.ok(all.reduce((total,k)=>total+read(k).length,0)<7600000)
})

test('round trips retain the full view and the exact subpanel, including at a turn boundary',()=>{
  assert.equal(group*count,turn)
  assert.equal(wrap(-1),turn-1)
  assert.equal(wrap(turn),0)
  for(const {id} of crypts)for(const field of lessons[id].fields)for(let at=0;at<turn;at++){
    const [x,y,w,h]=crop(1600,1248,at)
    const [a,b,c,d]=crop(1600,1872,at,true)
    assert.deepEqual([w,h,c,d],[400,624,200,312])
    assert.equal((x/w+4*y/h),at%group)
    assert.equal(a/c+8*b/d,Math.floor(at/2))
    for(let i=0;i<=(field.inspect?.length??0);i++){
      const path=viewPath(id,field,at,i)
      assert.deepEqual(parse(id,path.split('/')[2]),{field,view:at,site:i})
    }
    for(const [width,height] of [[294,125],[536,541],[910,366]]){
      const [left,top,l,k]=placement([x,y,w,h],width,height,1,.5,.5)
      assert.ok(left>=0&&top>=0&&left+l<=width&&top+k<=height)
    }
  }
  assert.ok(pairMode('abscess','stains-31-2'))
  assert.ok(!pairMode('twist','stains-31-2'))
  assert.equal(parse('cryptitis','stains-31-2').site,2)
  assert.equal(parse('abscess','stains-31').field.key,'he')
  assert.equal(cryptFor('__proto__').id,'straight')
  assert.deepEqual(parse('abscess','nothing-98-8'),{field:lessons.abscess.fields[0],view:0,site:0})
  assert.equal(parse('straight','plane-1-999').site,0)
})

test('retire decoded neighbours, reuse compressed sheets, abort old loads and close late decodes',async()=>{
  const old=globalThis.fetch
  let pending=[],decoding=[],live=0,notifications=0
  let calls=0
  globalThis.fetch=async(path,{signal})=>{
    calls++
    const key=path.split('-').pop().replace('.webp','')
    await new Promise(res=>pending.push({key,res,signal}))
    return {ok:true,blob:async()=>({key})}
  }
  const prior=globalThis.createImageBitmap
  globalThis.createImageBitmap=async({key})=>{
    await new Promise(res=>decoding.push(res))
    live++
    return {key,close(){live--}}
  }
  const settle=async()=>new Promise(res=>setImmediate(res))
  const received=async()=>{pending.splice(0).forEach(e=>e.res());await settle()}
  const decode=async()=>{decoding.splice(0).forEach(res=>res());await settle()}
  const view=new Sheets('abscess',()=>notifications++)
  try{
    view.select(0,0)
    assert.deepEqual(pending.map(x=>x.key),['0','preview'])
    const oldRequest=pending[0]
    view.select(40,0)
    assert.ok(oldRequest.signal.aborted)
    await received();await decode()
    assert.equal(view.read(40).image.key,'5')
    assert.equal(view.read(0).image.key,'preview')
    for(let i=1;i<2*count+1;i++){
      view.select(i*group,1)
      await received();await decode()
      assert.ok(live<=4)
    }
    assert.equal(calls,count+2)
    view.select(49,1)
    const before=notifications
    await received()
    assert.ok(decoding.length)
    view.dispose()
    await decode()
    assert.equal(live,0)
    assert.equal(notifications,before)
  }finally{
    globalThis.fetch=old
    if(prior)globalThis.createImageBitmap=prior
    else delete globalThis.createImageBitmap
  }
})
