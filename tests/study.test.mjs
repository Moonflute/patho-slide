import assert from 'node:assert/strict'
import test from 'node:test'
import {tileFile} from '../src/tileFile.ts'
import {readFileSync} from 'node:fs'
import {cellGland, goblet, nuclearLevel, section, startView, worldPoint, inBlock} from '../src/anatomy.ts'
import {sameSection, renderSlide} from '../src/slide.ts'
import {epithelialMesh} from '../src/layers.ts'
import {interiorIndex} from '../src/interiorIndex.ts'
import {scan,scans,scanFor,landmark,nativeWidth,followModel,followScan,tilePlan} from '../src/wsi.ts'

globalThis.ImageData=class {
  constructor(width,height){this.width=width;this.height=height;this.data=new Uint8ClampedArray(width*height*4)}
}
const view={...startView,w:240,h:210,focus:0,position:50,angle:35,stain:'H&E',specimen:'normal'}
test('rotated planes, physical scale and section cache keys agree',()=>{
  for(const angle of [0,25,60,90])for(const azimuth of [0,37,90,133,180,243,302,359])for(const position of [0,50,100]){
    const p=section({angle,azimuth,position})
    const origin=worldPoint(p,0,0)
    assert.ok(inBlock(origin))
    for(const [u,v] of [[.3,-.2],[.2,.5],[-.33,.17]]) {
      const {x,y,z}=worldPoint(p,u,v)
      assert.ok(Math.abs(y*p.cos+(x*p.sa+z*p.ca)*p.sin-p.offset)<1e-6)
      assert.ok(Math.abs(Math.hypot(x-origin.x,y-origin.y,z-origin.z)-Math.hypot(u,v))<1e-6)
    }
  }
  const altered={...view,azimuth:63}
  assert.ok(!sameSection(view,altered))
  assert.ok(sameSection(view,{...view,azimuth:0}))
  const a=renderSlide(view),b=renderSlide(altered)
  assert.notDeepEqual(a.cells,b.cells)
  assert.deepEqual(b.cells,renderSlide({...altered,stain:'PAS'}).cells)
})
test('the inner epithelium carries cell-specific nuclear heights and mucin traits',()=>{
  for(const specimen of ['normal','adenoma']){
    const {positions,traits,ids,indices}=epithelialMesh(specimen)
    assert.ok(ids.length>20000)
    assert.ok(positions.every(Number.isFinite))
    assert.ok(indices.every(i=>i<positions.length/3))
    assert.equal(new Set(Array.from(ids,cellGland)).size,30)
    for(let i=0;i<ids.length;i+=211){
      assert.equal(traits[i*4],Math.round(255*nuclearLevel(ids[i],specimen)))
      assert.equal(!!traits[i*4+1],goblet(ids[i],specimen))
    }
  }
})
test('the internal mesh keeps silhouettes, crossing triangles and the section edge',()=>{
  const points=new Float32Array([
    3,0,0, 4,0,0, 3,1,0,        // outside x
    2.51,0,0, 3,0,0, 3,1,0,     // within four screen pixels
    -4,0,0, 4,0,0, 4,1,0,       // spans both sides
    0,-2,0, 1,-2,0, 1,-1,0      // below the cut until the layer is lifted
  ])
  const triangles=Uint16Array.from({length:12},(_,i)=>i)
  const view=interiorIndex(points,triangles)
  const front={x:0,y:0,z:1},side={x:1,y:0,z:0}
  const clip={normal:{x:0,y:1,z:0},constant:0}
  const shown=(...args)=>view.indices.slice(0,view.update(...args))
  assert.deepEqual(shown(front,.01,clip),triangles.slice(3,9))
  assert.equal(view.update(front,.01,clip),undefined,'unchanged pose should not re-upload indices')
  assert.deepEqual(shown(front,.01,clip,3),triangles.slice(3))
  assert.deepEqual(shown(front,.001),triangles.slice(6))
  assert.deepEqual(shown(side,.001),triangles)
  assert.deepEqual(shown(front,.01),triangles.slice(3))
})

test('all colon models retain their original triangle order when a cut closes',()=>{
  for(const specimen of ['normal','adenoma','hp','ssl']){
    const {positions,indices}=epithelialMesh(specimen)
    const original=indices.slice()
    const view=interiorIndex(positions,indices)
    const eye={x:.6,y:0,z:.8}
    const normal={x:0,y:-1,z:0}
    const closed=view.update(eye,.01)
    const visible=view.indices.slice(0,closed)
    const opened=view.update(eye,.01,{normal,constant:0})
    assert.ok(opened>0&&opened<closed&&closed<indices.length,specimen)
    assert.deepEqual(view.indices.slice(0,view.update(eye,.01)),visible)
    assert.deepEqual(indices,original)
  }
})
test('scan and simulation use the same physical field and reversible displacement',()=>{
  const initial=landmark(false),v={zoom:400,u:.7,v:-.25}
  const next=followModel(initial,startView,v)
  assert.ok(Math.abs((next.x-initial.x)*scan.mpp-70)<1e-5)
  assert.ok(Math.abs(nativeWidth(next.zoom)*scan.mpp-205)<1e-5)
  const linked=followScan(startView,initial,next,view)
  assert.ok(Math.abs(linked.u-v.u)<1e-5&&Math.abs(linked.v-v.v)<1e-5)
  for(const zoom of [0,12.5,25,50,100,200,400,800])for(const w of [320,768,1600]){
    const span=tilePlan({...initial,zoom},w,1100)
    assert.ok(span.tiles.length>0&&span.tiles.length<=64)
    assert.equal(new Set(span.tiles.map(t=>t.key)).size,span.tiles.length)
  }
})
test('every scan tile is present and has the correct size, with no EXIF, XMP or DICOM headers',()=>{
  let total=0
  for(const key of Object.keys(scans)){
    const scan=scanFor(key)
    for(let z=0;z<=scan.maxLevel;z++){
      const factor=2**(scan.maxLevel-z)
      const w=Math.ceil(scan.width/factor),h=Math.ceil(scan.height/factor)
      for(let y=0;y<h;y+=scan.side)for(let x=0;x<w;x+=scan.side){
        const path='../public/wsi/'+key+'/'+tileFile(key,z+'/'+(y/scan.side)+'/'+(x/scan.side))
        const b=readFileSync(new URL(path,import.meta.url))
        const width=Math.min(scan.side,w-x),height=Math.min(scan.side,h-y)
        if(path.endsWith('.avif')){
          assert.equal(z,scan.maxLevel)
          assert.equal(b.toString('ascii',4,12),'ftypavif')
          const pos=b.indexOf('ispe')
          assert.ok(pos>0)
          assert.equal(b.readUInt32BE(pos+8),width)
          assert.equal(b.readUInt32BE(pos+12),height)
          const head=b.subarray(0,b.indexOf('mdat'))
          assert.ok(head.length>0&&head.length<b.length)
          assert.ok(!['Exif','mime','DICM','xmp'].some(id=>head.includes(id)))
        }else{
          assert.equal(b.toString('ascii',8,16),'WEBPVP8 ')
          assert.equal(b.readUInt32LE(16)+20+(b.readUInt32LE(16)%2),b.length)
          assert.equal(b.readUInt16LE(26)&16383,width)
          assert.equal(b.readUInt16LE(28)&16383,height)
        }
        total++
      }
    }
  }
  assert.equal(Object.keys(scans).length,45)
  assert.equal(total,13596)
})
