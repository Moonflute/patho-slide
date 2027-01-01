import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {frames} from '../scripts/assays/frames.mjs'
import {lessons,openPair,platePath,replacePlate} from '../src/clinical/studies.ts'
import {studies,stainPath,photoURL} from '../src/clinical/directory.ts'
import {credits,sizes} from '../src/clinical/plates.ts'
import {fit,frame,locate,midpoint,nextView,start} from '../src/clinical/photoView.ts'
import {readings} from '../src/reading.ts'
import {stains} from '../src/gallery.ts'

const json=name=>JSON.parse(readFileSync('scripts/assays/'+name+'.json','utf8'))
const articles=json('articles'),assets=json('assets')
const folder='public/specimens/'
const credit=readFileSync(folder+'assays.html','utf8')
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)

test('84 native panel sizes and web derivatives are traceable to CC BY figures in 12 publications',()=>{
  const books=new Set()
  const seen=[]
  assert.equal(Object.keys(articles).length,14)
  for(const [source,item] of Object.entries(articles)){
    const version=source==='cle'?'2.5':'4.0'
    assert.equal(item.license,'https://creativecommons.org/licenses/by/'+version+'/')
    assert.equal(credits[source],'CC BY '+version)
    assert.ok(credit.split('id="'+source+'"')[1].split('</article>')[0].includes(item.license+'">'+credits[source]))
    assert.ok(credit.includes(item.doi)&&credit.includes(item.pmc+'/#'+item.anchor))
    assert.ok(credit.includes('id="'+source+'"')&&credit.includes(item.authors.join(', ')))
    assert.match(item.sha256,/^[a-f0-9]{64}$/)
    assert.match(item.imageSHA256,/^[a-f0-9]{64}$/)
    books.add(item.doi)
    for(const [p,[x,y,r,b]] of Object.entries(frames[source])){
      const id=source+'-'+p
      assert.ok(credit.includes('#atlas/stain/'+item.lesson+'/'+id+'"'))
      assert.ok(lessons[item.lesson].photos.some(row=>row[0]===id))
      assert.ok(x>=0&&y>=0&&r>x&&b>y)
      const data=readFileSync('public/'+photoURL(id))
      const [w,h,n,digest]=assets[id]
      assert.equal(data.length,n)
      assert.equal(createHash('sha256').update(data).digest('hex'),digest)
      assert.deepEqual(sizes[id],[r-x,b-y])
      assert.deepEqual([w,h],sizes[id])
      assert.equal(data.toString('ascii',8,16),'WEBPVP8 ')
      assert.deepEqual([data.readUInt16LE(26)&16383,data.readUInt16LE(28)&16383],[w,h])
      assert.ok(n<740000)
      seen.push(id)
    }
  }
  assert.equal(books.size,12)
  assert.equal(seen.length,84)
  assert.deepEqual(seen.sort(),Object.keys(sizes).sort())
  assert.equal(photoURL('cle-C'),'./lesions/alc.webp')
  assert.deepEqual(seen.filter(id=>id!=='cle-C').map(id=>'ih-'+id+'.webp'),readdirSync(folder).filter(k=>/^ih-/.test(k)).sort())
  assert.ok(!sizes['spike-F']&&!sizes['mucin-L'])
})

test('guided pairs, single-field routes, notes, review questions and independent WSI links are total',()=>{
  const all=[]
  assert.equal(studies.length,10)
  assert.deepEqual(studies.filter(s=>s.reading===null).map(s=>s.id),['membrane','crescent','liver','barrett'])
  assert.deepEqual([...new Set(studies.flatMap(s=>s.reading?[s.reading]:[]))].sort(),['brca','coad','luad'])
  for(const row of studies){
    const lesson=lessons[row.id]
    const {photos,pairs,check}=lesson
    assert.ok(lesson.context&&lesson.interpret&&lesson.control)
    assert.equal(stains.some(([key])=>key===row.id),false)
    const entry=readings.find(r=>r.key===row.reading)
    if(row.reading===null)assert.equal(entry,undefined)
    else {
      assert.equal(entry.topic,row.topic)
      assert.ok(stainPath(entry).startsWith('stain/'))
    }
    assert.ok(readFileSync(folder+'assay-'+row.id+'.webp').length<52000)
    assert.ok(check[0]&&check[1][check[2]]&&check[3].length>20)
    assert.equal(new Set(check[1]).size,3)
    const home=pairs[0].slice(0,2)
    for(const bad of ['','x','../../..',home[0]+'~'+home[0],home.join('~')+'~a','a'.repeat(1000)])assert.deepEqual(openPair(lesson,bad),home)
    for(const [a,b,description] of pairs){
      const pair=[a,b]
      assert.ok(description&&a!==b&&pair.every(id=>photos.some(row=>row[0]===id)))
      assert.deepEqual(openPair(lesson,platePath(lesson,pair)),pair)
      assert.deepEqual(replacePlate(pair,0,b),[b,a])
      assert.deepEqual(replacePlate(pair,1,a),[b,a])
    }
    for(const [id,label,note] of photos){
      all.push(id)
      assert.ok(sizes[id]&&label&&note.length>22,id)
      assert.deepEqual(openPair(lesson,platePath(lesson,[id])),[id])
      for(const [b] of photos)if(b!==id)assert.deepEqual(openPair(lesson,id+'~'+b),[id,b])
    }
  }
  assert.deepEqual(all.sort(),Object.keys(sizes).sort())
  assert.equal(stainPath(),'stain')
})

test('rotated panel transforms, pinch, anchor and visible bounds for every image',()=>{
  const sizesOfPane=[{w:286,h:188},{w:520,h:324},{w:803,h:590}]
  for(const [w,h] of Object.values(sizes))for(const size of sizesOfPane)for(const turn of [0,1,2,3]){
    const view={...start,turn}
    const first=frame(view,size,w,h)
    assert.ok((turn%2?first.width<=size.h+1e-5:first.width<=size.w+1e-5))
    const p={x:size.w*.53,y:size.h*.55}
    const a=locate(view,size,w,h,p)
    const opened=nextView(view,size,w,h,p,p,7)
    const b=locate(opened,size,w,h,p)
    close(a.x,b.x);close(a.y,b.y)
    const zoomed=fit({...opened,x:-20,y:9,zoom:20},size,w,h)
    assert.ok(zoomed.x>0&&zoomed.y<1&&zoomed.zoom===10)
    assert.deepEqual(fit({...zoomed,zoom:0},size,w,h),view)
  }
  assert.deepEqual(midpoint(new Map([[0,{x:4,y:8}],[2,{x:7,y:12}]])),{x:5.5,y:10,d:5})
})
