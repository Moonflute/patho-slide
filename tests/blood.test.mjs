import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {families,directory,poster} from '../src/blood/directory.ts'
import {all,cell,id,imagePath,partner,readRoute,review,round,step,toRoute,update,validate} from '../src/blood/study.ts'
import {home,move,screen} from '../src/blood/field.ts'
import {spline,traces} from '../src/blood/traces.ts'
import {assemble,profiles} from '../src/blood/geometry.ts'
import {renderer} from '../src/blood/raster.ts'
import {onPlane,project,aligned,facing,front} from '../src/blood/plane.ts'

const module=new WebAssembly.Module(readFileSync('src/blood/cell.wasm'))
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const unique=a=>new Set(a).size===a.length
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol,a+' vs '+b)

test('each of the 320 source photographs matches the PBC manifest and source link',()=>{
  const sources=JSON.parse(readFileSync('scripts/blood/samples.json','utf8'))
  const credits=readFileSync('public/specimens/blood.html','utf8')
  assert.match(credits,/10\.17632\/snkd93bnjr\.1/)
  assert.match(credits,/creativecommons\.org\/licenses\/by\/4\.0/)
  assert.deepEqual(Object.keys(sources),families)
  assert.equal(all.length,320)
  assert.ok(unique(all.map(id)))
  for(const k of families){
    assert.equal(sources[k].length,40)
    assert.ok(statSync('public/'+poster(k)).size<60000)
    assert.ok(directory[k].ko&&directory[k].en)
    for(let i=0;i<40;i++){
      const v=cell(k,i),path=imagePath(v),[name,hash]=sources[k][i]
      const b=readFileSync('public/'+path)
      assert.equal(sha(b),hash)
      assert.equal(id(v),hash.slice(0,8))
      const start=b.indexOf(Buffer.from([255,192]))
      assert.ok(start>0)
      assert.equal(b.readUInt16BE(start+5),363)
      assert.equal(b.readUInt16BE(start+7),360)
      assert.ok(!b.includes(Buffer.from('Exif\x00\x00')))
      assert.ok(credits.includes('href="pbc-'+id(v)+'.jpg">'+name+'</a>'))
      assert.ok(credits.includes('../#blood/'+k+'/'+(i+1)+'"'))
    }
  }
})

test('paired, model, grid and section routes and rotated focus behave consistently',()=>{
  for(const k of families){
    const orig=cell(k),b=partner(orig)
    assert.notEqual(k,b.kind)
    assert.equal(step(orig,-1).i,39)
    for(const suffix of ['1','40','grid','model','section/x/-100/80','section/y/100/-62','section/z/0/25','3/vs/'+b.kind+'/9/b']){
      const path='blood/'+k+'/'+suffix
      assert.equal(toRoute(readRoute(path)),path)
    }
  }
  assert.equal(toRoute(readRoute('blood/practice')),'blood/practice')
  assert.equal(toRoute(readRoute('blood/__proto__/section/a/-105/90')),'blood/neutrophil/section/z/0/0')
  assert.equal(toRoute(readRoute('blood/monocyte/41')),'blood/monocyte/1')
  for(const degrees of [0,24,90,180,274,350]){
    const p={...home,degrees,zoom:2}
    const a=screen(p,147,141),b={x:86,y:53}
    const v=move(p,a,b,4,degrees+60)
    const f=screen(v,147,141)
    close(f.x,b.x);close(f.y,b.y)
  }
})

test('regular practice visits every photo before repeating and skips malformed local records',()=>{
  let log={}
  const seen=new Set()
  for(let i=0;i<20;i++){
    const items=round(log,'mixed',()=>.17)
    assert.equal(items.length,16)
    for(const k of families)assert.equal(items.filter(t=>t.sample.kind===k).length,2)
    for(const {sample:s} of items){
      assert.ok(!seen.has(id(s)))
      seen.add(id(s))
      log=update(log,s,i!==3,i+1)
    }
  }
  assert.equal(seen.size,320)
  assert.equal(review(log,'retry').length,16)
  const retry=round(log,'retry')
  assert.equal(retry.length,16)
  for(const {sample:s} of retry)log=update(log,s,true,34)
  assert.equal(review(log,'retry').length,0)
  log=update(log,cell('basophil'))
  assert.equal(round(log,'star').length,1)
  assert.deepEqual(validate(JSON.parse(JSON.stringify(log))),log)
  assert.deepEqual(validate({__proto__:null,pbc:{},[id(all[0])]:{correct:5,attempts:3,last:4}}),{})
  assert.deepEqual(validate(null),{})
})

test('eight paired traces, 24 teaching marks, no self-crossing photo silhouettes',()=>{
  for(const [kind,t] of Object.entries(traces)){
    assert.equal(t.points.length,3)
    for(const [x,y,title,note] of t.points)assert.ok(x>0&&x<360&&y>0&&y<363&&title&&note)
    assert.equal(!t.nucleus.length,kind==='platelet')
    for(const part of ['outline','nucleus']){
      const p=spline(t[part]),n=p.length
      for(let i=0;i<n;i+=2){
        const test=(a,b)=>Math.sign((p[(a+2)%n]-p[a])*(p[b+1]-p[a+1])-(p[(a+3)%n]-p[a+1])*(p[b]-p[a]))
        for(let j=i+4;j<n;j+=2)if(test(i,j)*test(i,(j+2)%n)<0&&test(j,i)*test(j,(i+2)%n)<0)
          assert.fail(kind+' '+part+' crossed')
      }
    }
  }
})

// Fingerprints from the original double-precision reference builder. The
// fast mesh must preserve the seed positions of the high-detail object.
const expected=[
  ['d0e19c1955744c2188434f23','da6984215e3883f2c0f0399f'],
  ['f07684bfa0a562f85151fd0e','fe52fced2c31ce4ad2a7ff8a'],
  ['f99874420264d815f594c7cb','d3fbc1a009eaff5d8833f2f2'],
  ['78004d0410c9b4126ed638f2','87bb579fde5a41018e7e4295'],
  ['f8f585c64c78c2457fc692e4','ca4f74a32f3b698005a1b6b3'],
  ['1e400d2d4d58f705aee4a133','4d8f7f49cbbe9d26d23b7cde'],
  ['da30f04c2dea303fe0618fc0','7178557940b04e29cd94c2ca'],
  ['33515db4e390a0b593ab700e','6e140cd601643e1f2f681072']
]
function closed(buf,start,num,faces){
  const v=new Float32Array(buf,start,num*6)
  assert.ok(v.every(Number.isFinite))
  const indices=new Uint32Array(buf,start+num*24,faces)
  const edge=new Map()
  for(let i=0;i<faces;i++){
    const a=indices[i],b=indices[i%3===2?i-2:i+1]
    if(a===b||a>=num||b>=num)assert.fail('Invalid triangle index')
    const key=Math.min(a,b)*num+Math.max(a,b)
    edge.set(key,(edge.get(key)??0)+(a<b?1:3))
  }
  assert.equal(edge.size,faces/2)
  assert.ok([...edge.values()].every(x=>x===4))
  return start+v.byteLength+indices.byteLength
}
test('both levels compile to closed shells and nuclei with the same internal granules',()=>{
  const lib=new WebAssembly.Instance(module).exports
  for(const [i,k] of families.entries()){
    let seeds
    for(const n of [193,65]){
      const m=assemble(lib,k,n,lib.start()+80,seeds),buf=lib.memory.buffer
      const read=new Uint8Array(buf,m.ptr,m.end-m.ptr)
      assert.equal(sha(read).slice(0,24),expected[i][n===193?0:1])
      const [,r,g,b,t,count,n1,s1,n2,s2]=new Uint32Array(buf,m.ptr,10)
      assert.deepEqual([r,g,b,t],profiles[k].tint)
      assert.equal(count,profiles[k].count)
      assert.equal(n2===0,k==='platelet')
      const h=new Float32Array(buf,m.ptr+40,n*n*4)
      for(let j=0;j<h.length;j+=4)if(h[j+2]>h[j+3]&&(h[j+2]>h[j]||h[j+3]<h[j+1]))assert.fail('Nuclear height outside cell')
      const particles=new Float32Array(buf,m.particles,count*6)
      if(seeds)assert.deepEqual(particles,seeds)
      else seeds=particles.slice()
      const second=closed(buf,m.particles+particles.byteLength,n1,s1)
      assert.equal(closed(buf,second,n2,s2),m.end)
    }
  }
})

test('every exposed section marker identifies the same structure within a pixel of the paired section',()=>{
 const frame=(w,props)=>({w,h:w,cx:w/2,cy:w/2,scale:w*.445,matrix:front(),cut:null,
   planeOnly:false,opacity:.16,mask:15,fine:true,...props})
 let total=0,paired=0,matching=0,err=0,tests=0
 for(const k of families){
  const draw=renderer(new WebAssembly.Instance(module),k),n=210
  for(const axis of ['X','Y','Z']){
  const plane={axis,tilt:23,depth:12},basis=aligned(plane),normal=basis.slice(6)
  const entries=[false,true].map(s=>{const f=frame(n,{matrix:s?basis:facing(plane),normal,planeOnly:s,cut:plane.depth*.01});return {f,b:new Uint8Array(draw(f),4*n*n)}})
  const [{f,b},{f:g,b:q}]=entries
  tests++
  for(let y=0;y<n;y+=3)for(let x=0;x<n;x+=3){
   let a=b[y*n+x]
   if(!(a&128))continue
   const p=onPlane(f.matrix,plane,(x-f.cx)/f.scale,(f.cy-y)/f.scale)
   const [u,v,dep]=project(g.matrix,p);
   total++;err=Math.max(err,Math.abs(dep-plane.depth*.01))
   const ix=Math.round(g.cx+u*g.scale),iy=Math.round(g.cy-v*g.scale)
   if(q[iy*n+ix]&128)paired++
   if([-n-1,-n,1-n,-1,0,1,n-1,n,n+1].some(d=>q[iy*n+ix+d]===a))matching++
  }
  }
 }
 assert.equal(tests,24)
 assert.equal(total,39651)
 assert.ok(paired/total>.99)
 assert.equal(matching,total)
 assert.ok(err<1e-12)
})
