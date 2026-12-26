import {tileFile} from '../src/tileFile.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {regionMap} from '../scripts/region-png.mjs'
import {parsePlan} from '../src/catalog.ts'
import {patterns,primary,organLabels,defaultAngle,regionChange} from '../src/atlasCatalog.ts'
import {prepareOrgan} from '../src/microanatomy.ts'
import {clip,contour,dot,rectangle,walls} from '../src/atlasGeometry.ts'
import {startView,H,W,D} from '../src/anatomy.ts'
import {sameSection,fieldWidth} from '../src/slide.ts'
import {nativeWidth,followScan,followModel,scanFor,landmark,tilePlan} from '../src/wsi.ts'

function draw(topic,extra={},previous){
  const {layer,rows}=prepareOrgan({...startView,w:142,h:122,focus:0,stain:'H&E',angle:defaultAngle(topic),
    zoom:182,position:50,topic,mask:0,altered:false,...extra},previous)
  rows(0,30)
  rows(30,layer.view.h)
  return layer
}
test('the organ catalogue matches the entire fifth part of PLAN, with four selectable regions per field',()=>{
  const topics=parsePlan(readFileSync(new URL('../PLAN.md',import.meta.url),'utf8'))
  const ids=topics.filter(t=>t.part===topics.at(-1).part).map(t=>t.id)
  assert.equal(ids.length,90)
  assert.deepEqual(new Set(ids),new Set(['GI-01','GI-02',...Object.keys(patterns)]))
  const shapes=new Set()
  for(const topic of Object.keys(patterns)){
    const a=draw(topic)
    assert.equal(new Set(organLabels(topic)).size,4)
    assert.deepEqual(new Set(a.cells.filter(x=>x)),new Set([1,2,3,4]),topic)
    assert.notDeepEqual(a.data,a.pas)
    shapes.add(Buffer.from(a.cells.filter((_,i)=>i%23===0)).toString('base64'))
    const b=draw(topic,{angle:44,position:60,azimuth:132},a)
    assert.ok(b.cells.some(x=>x))
    assert.notDeepEqual(b.data,a.data)
    if(regionChange(topic)){
      const c=draw(topic,{altered:true},a)
      assert.notDeepEqual(a.data,c.data,topic)
    }
  }
  assert.equal(shapes.size,88)
})
test('panning reuses only the part on the same section',()=>{
  const a=draw('GU-01'),step=fieldWidth(182)/a.view.w
  const move={u:step*19,v:-step*4}
  const prepared=draw('GU-01',move,a)
  assert.deepEqual(prepared.data,draw('GU-01',move).data)
  for(const patch of [{mask:1},{topic:'GU-03'},{altered:true},{azimuth:41},{stain:'PAS'}])
    assert.ok(!sameSection(a.view,{...a.view,...patch}))
})
test('two-sided clipping stays on the true section, including oblique corners',()=>{
  for(const angle of [0,21,45,78,90])for(const azimuth of [0,42,90,152,219,354])for(const position of [0,42,50,88,100]){
    const {points,normal,offset}=rectangle({angle,azimuth,position})
    const line=contour(points)
    assert.ok(line.length>=3)
    for(const p of line){
      assert.ok(Math.abs(dot(p,normal)-offset)<1e-6)
      assert.ok(Math.abs(p.x)<=W+1e-6&&Math.abs(p.y)<=H+1e-6&&Math.abs(p.z)<=D+1e-6)
    }
    for(const wall of walls){
      const face=rectangle(wall,true)
      const signed=p=>dot(p,normal)-offset
      assert.ok(clip(face.points,signed).every(p=>signed(p)<=1e-6))
    }
  }
})
test('each GTEx volume has two calibrated and navigable observation points',()=>{
  for(const [code,,key] of primary){
    assert.ok(patterns[code])
    const scan=scanFor(key)
    for(const second of [true,false]){
      const a=landmark(second,200,key)
      assert.ok(a.x>0&&a.y>0&&a.x<scan.width&&a.y<scan.height)
      assert.ok(Math.abs(nativeWidth(a.zoom,key)*scan.mpp-410)<1e-6)
      const b=followModel(a,startView,{u:.4,v:-.6,zoom:400})
      const m=followScan(startView,a,b,{angle:0,position:50})
      assert.ok(Math.abs(m.u-.4)<1e-6&&Math.abs(m.v+.6)<1e-6)
      assert.equal(m.zoom,400)
      for(const zoom of [0,12.5,100,200,400,800]){
        const {tiles}=tilePlan({...a,zoom},850,720)
        assert.ok(tiles.length&&tiles.length<=64)
      }
    }
  }
})
test('high-resolution windows are complete and meet the base level at every edge',async()=>{
  const {detailed,detailSpan,scans}=await import('../src/wsi.ts')
  let count=0
  for(const key of Object.keys(scans).filter(k=>k!=='colon')){
    const scan=scanFor(key)
    for(let y=0;y*detailSpan<scan.height;y++)for(let x=0;x*detailSpan<scan.width;x++){
      if(!detailed(key,x,y))continue
      const file='../public/wsi/'+key+'/'+tileFile(key,'detail/'+y+'/'+x)
      const b=readFileSync(new URL(file,import.meta.url))
      let w,h
      if(file.endsWith('.avif')){
        assert.equal(b.toString('ascii',4,12),'ftypavif')
        const pos=b.indexOf('ispe')
        assert.ok(pos>0)
        w=b.readUInt32BE(pos+8);h=b.readUInt32BE(pos+12)
      }else{
        assert.equal(b.toString('ascii',8,16),'WEBPVP8 ')
        assert.equal(b.readUInt32LE(16)+20+(b.readUInt32LE(16)%2),b.length)
        w=b.readUInt16LE(26)&16383;h=b.readUInt16LE(28)&16383
      }
      assert.ok(Math.abs(w-4*Math.min(detailSpan,scan.width-x*detailSpan))<=1)
      assert.ok(Math.abs(h-4*Math.min(detailSpan,scan.height-y*detailSpan))<=1)
      count++
    }
    for(const second of [true,false]){
      const r=landmark(second,200,key)
      for(const shift of [0,240,430,560,1240]){
        const {tiles,quality}=tilePlan({...r,x:r.x-shift},566,655)
        if(!shift)assert.equal(quality,'detail')
        assert.ok(tiles.length<=64)
        assert.equal(tiles.length,new Set(tiles.map(t=>t.key)).size)
        for(const {key:tile} of tiles)readFileSync(new URL('../public/wsi/'+key+'/'+tileFile(key,tile),import.meta.url))
      }
    }
  }
  assert.equal(count,4270) // Adjacent windows can share the same native tile.
})

test('all variants have a full resolution first section and a matching region map',()=>{
  for(const topic of Object.keys(patterns))for(const suffix of ['','-alt']){
    const code=topic+suffix
    const bytes=suffix=>readFileSync(new URL('../public/specimens/'+code+suffix,import.meta.url))
    const photo=bytes('-hd.avif')
    assert.equal(photo.toString('ascii',4,12),'ftypavif')
    const sizes=photo.indexOf('ispe')
    assert.ok(sizes>0)
    const ids=bytes('-ids.png')
    assert.equal(ids[24],4)
    assert.equal(ids[25],3)
    assert.equal(ids.toString('ascii',37,41),'PLTE')
    assert.ok(ids.subarray(41,59).every((v,i)=>v===Math.floor(i/3)*48))
    assert.deepEqual([photo.readUInt32BE(sizes+8),photo.readUInt32BE(sizes+12)],[ids.readUInt32BE(16),ids.readUInt32BE(20)])
  }
})

test('thyroid follicles contain acellular colloid and change calibre through serial cuts',()=>{
  const centre=draw('EN-01',{w:310,h:270})
  const deeper=draw('EN-01',{w:310,h:270,position:65})
  let lumen=0,dark=0
  for(const [i,region] of centre.cells.entries()){
    if(region===1){
      lumen++
      assert.ok(centre.data[4*i]>152,'nuclear stain inside colloid')
    }else if(region===2&&centre.data[4*i]<139)dark++
  }
  assert.ok(lumen>3000&&dark>300)
  assert.notDeepEqual(centre.cells,deeper.cells)
})

test('hit-map packing round trips odd and even widths and never aliases region IDs',()=>{
  for(const w of [1,7,38,1440]){
    const h=59
    const data=Uint8Array.from({length:w*h},(_,i)=>(i*5+Math.floor(i/17))%6)
    const png=regionMap(w,h,data)
    const i=png.indexOf('IDAT')
    const bytes=inflateSync(png.subarray(i+4,i+4+png.readUInt32BE(i-4)))
    const stride=1+Math.ceil(w/2)
    for(let j=0;j<data.length;j++){
      const x=j%w,y=Math.floor(j/w),v=bytes[stride*y+1+(x>>1)]
      assert.equal(x&1?v&15:v>>4,data[j])
    }
  }
  assert.throws(()=>regionMap(1,1,new Uint8Array([6])))
})
