import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {sets,sequence,photo,apply,inverse,product,center,rect,stackPlanes,glandAt,glandCenter} from '../src/serial/series.ts'
import {traces} from '../src/serial/traces.ts'
import {buildGeometry} from '../src/serial/glands.ts'
import {validPolygon} from '../src/studio/marks.ts'

const manifest=JSON.parse(readFileSync('scripts/serial/manifest.json'))
const credits=readFileSync('public/specimens/serial.html','utf8')
const files=new Set(readdirSync('public/specimens').filter(f=>/^seq-[cp][14]-/.test(f)))
function webp(id,f,layer,w,h){
  const file=photo(id,f,layer)
  const b=readFileSync('public/'+file)
  assert.equal(files.delete(file.split('/').pop()),true,file)
  assert.equal(b.toString('ascii',8,16),'WEBPVP8 ')
  assert.equal(b.readUInt16LE(26)&16383,w,file)
  assert.equal(b.readUInt16LE(28)&16383,h,file)
  return b.length
}
const corners=[{x:0,y:0},{x:1280,y:0},{x:0,y:960},{x:1280,y:960}]
const inside=p=>p.x>=0&&p.x<=1280&&p.y>=0&&p.y<=960
test('registered optical sections use distinct sources at the stated magnifications',()=>{
  assert.equal(sets.length,6)
  assert.deepEqual(sets.map(s=>s.id),Object.keys(manifest))
  assert.match(credits,/10.17632\/fzskwpzs5j.1/)
  assert.match(credits,/CC BY 4.0/)
  const source=new Set()
  let paired=0,sections=0,total=0
  for(const {id} of sets){
    assert.ok(credits.includes('id="'+id+'"'))
    const list=sequence(id)
    for(const [i,f] of list.entries()){
      const m=manifest[id].frames[i]
      assert.equal(m.n,f.n)
      assert.ok(!i||m.n>list[i-1].n)
      assert.deepEqual(m.m,f.m)
      assert.deepEqual(m.box,f.box)
      assert.ok(!i||m.overlap>.48&&m.corr>.25)
      assert.ok(Math.abs(f.m[0]*f.m[3]-f.m[1]*f.m[2]-1)<1e-5)
      assert.ok(credits.includes('#anatomy/series/'+id+'/'+f.n+'"'))
      for(const p of [center,...corners]){
        const q=apply(inverse(f.m),apply(f.m,p))
        assert.ok(Math.hypot(p.x-q.x,p.y-q.y)<1e-6)
      }
      source.add(m.rgb);sections++
      total+=webp(id,f,'low',1280,960)+webp(id,f,'preview',384,288)
      if(!f.box)continue
      assert.ok(m.match>.85)
      const [x,y,w,h]=f.box
      assert.ok(inside({x,y})&&inside({x:x+w,y:y+h})&&inside(rect(f.box))&&w<=329&&w>=308)
      source.add(m.high);paired++
      total+=webp(id,f,'high',1280,960)+webp(id,f,'motion',544,408)
    }
  }
  assert.equal(sections,36);assert.equal(paired,18)
  assert.equal(files.size,0)
  assert.equal(source.size,54)
  assert.ok(total<21_000_000)
})

test('all aligned film corners fit the stack through rotation, device aspect and spacing',()=>{
  for(const {id} of sets){
    const list=sequence(id)
    for(const [w,h] of [[360,260],[912,511],[370,840]])for(const gap of [30,120,230])
      for(const tilt of [0,.96,1.54])for(const yaw of [0,-.43,1.5,3.1,4.8]){
        const planes=stackPlanes({tilt,yaw,zoom:1},list,gap,w,h)
        for(const [i,f] of list.entries())for(const p of corners){
          const pt=apply(product(planes[i],f.m),p)
          assert.ok(pt.x>=0&&pt.x<=w&&pt.y>=0&&pt.y<=h,id)
        }
      }
  }
})

test('32 traced perimeters are simple and give valid fan triangulations on actual source pixels',()=>{
  const list=sequence('colon')
  const {vertices,indices,sample,length,walls,edges,caps}=buildGeometry()
  assert.equal(sample,60)
  assert.equal(length,list.length)
  assert.equal(length,8)
  assert.equal(vertices.length,4*2*length*(sample+1)*9)
  assert.ok(vertices.every(Number.isFinite))
  assert.ok(indices.every(i=>i<vertices.length/9))
  assert.deepEqual(Object.keys(traces).map(Number),list.map(f=>f.n))
  for(const [s,f] of list.entries()){
    assert.equal(traces[f.n].length,4)
    for(const [g,points] of traces[f.n].entries()){
      const centre=glandCenter(f,g)
      assert.equal(glandAt(f,centre),g)
      assert.ok(validPolygon(points),f.n+' '+g)
      assert.equal(edges[g]-walls[g],sample*(length-1)*6)
      assert.equal(caps[g]-edges[g],sample*length)
      for(const [i,p] of points.entries()){
        const next=points[(i+1)%sample]
        assert.ok(inside(apply(inverse(f.m),p)))
        assert.ok((next.y-centre.y)*(p.x-centre.x)-(next.x-centre.x)*(p.y-centre.y)>0)
        const idx=indices[caps[g]+s*sample*3+i*3+1]*9
        assert.equal(vertices[idx],Math.fround(p.x))
        assert.equal(vertices[idx+1],Math.fround(p.y))
        assert.equal(vertices[idx+2],s)
        assert.equal(vertices[idx+6],g)
        assert.equal(vertices[idx+7],1)
      }
    }
  }
})
