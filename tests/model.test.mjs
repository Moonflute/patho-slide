import assert from 'node:assert/strict'
import test from 'node:test'
import { D, H, glands, glandAt, intersection, section } from '../src/anatomy.ts'
import { renderSlide } from '../src/slide.ts'

globalThis.ImageData = class {
  constructor(width, height) {
    this.width = width
    this.height = height
    this.data = new Uint8ClampedArray(width * height * 4)
  }
}

const start = { w: 320, h: 200, u: 0, v: 0, zoom: 200, focus: 0, position: 50, angle: 0, stain: 'H&E' }
test('slice bounds are on the section plane and inside the tissue', () => {
  for (let angle = 0; angle <= 90; angle++) {
    for (let position = 0; position <= 100; position += 5) {
      const p = section({ angle, position })
      assert.ok(p.min < 0 && p.max > 0)
      for (const v of [p.min, 0, p.max]) {
        const y = p.y - p.sin*v, z = p.z + p.cos*v
        assert.ok(Math.abs(y) <= H + 1e-6 && Math.abs(z) <= D + 1e-6)
        assert.ok(Math.abs(y*p.cos + z*p.sin - p.offset) < 1e-6)
      }
    }
  }
})

test('a crypt goes from ring to tube and can be missed entirely', () => {
  for (const g of glands) {
    assert.equal(glandAt(g.x, g.z), g.id)
    assert.equal(intersection(g.id, { ...start, position: 0 }), null)
    if (Math.abs(g.z) > .4) continue
    const ring = intersection(g.id, start)
    const tube = intersection(g.id, { ...start, angle: 90 })
    assert.ok(ring.end - ring.start < 1)
    assert.ok(tube.end - tube.start > 2.5)
  }
})

test('changing stain or focus preserves the structures, and panning does not regenerate cells', () => {
  const { image, labels, cells } = renderSlide(start)
  assert.equal(labels.length, 4)
  for (const change of [{ stain: 'PAS' }, { focus: -90 }, { focus: 80 }]) {
    const result = renderSlide({ ...start, ...change })
    assert.deepEqual(labels, result.labels)
    assert.deepEqual(cells, result.cells)
    assert.notDeepEqual(image.data, result.image.data)
  }
  const panned = renderSlide({ ...start, u: 4.1 / 4 })
  assert.deepEqual(image.data.slice(80 * 4, 320 * 4), panned.image.data.slice(0, 240 * 4))
  const zoomed = renderSlide({ ...start, zoom: 400 })
  // Depth-dependent blur covers more screen pixels at higher magnification.
  // Compare the exact epithelial addresses before the optical pass.
  for (let dx = -80; dx < 80; dx++) {
    const center = (start.h/2 * start.w + start.w/2) * 4
    const i = center + dx*4, j = center + dx*8
    assert.equal(cells[i/4], zoomed.cells[j/4])
  }
})

import { readFileSync } from 'node:fs'
import { parsePlan } from '../src/catalog.ts'
import { lessons } from '../src/lessons.ts'
import { cellGland, goblet, profile, specimens } from '../src/anatomy.ts'
import { cellStrip, visibleCells } from '../src/cells.ts'

test('all 186 planned topics are unique and the lab presets resolve to entries',()=>{
  const topics = parsePlan(readFileSync(new URL('../PLAN.md',import.meta.url),'utf8'))
  const ids = new Set(topics.map(t=>t.id))
  assert.equal(topics.length, 186)
  assert.equal(ids.size, 186)
  assert.equal(lessons.length,13)
  for(const lesson of lessons) assert.ok(ids.has(lesson.id))
  for(const topic of topics) assert.ok(topic.group && topic.name && topic.task && topic.structures)
})

test('each 3D cell in the detail strip is present in the same 2D gland',()=>{
  for(const specimen of specimens) {
    for(const angle of [0,45,90]) {
      const frame=renderSlide({...start,w:156,h:112,specimen,angle})
      const sites=visibleCells(frame.cells,156,112)
      for(const kind of [true,false]) {
        const ids=cellStrip(sites,0,specimen,kind)
        assert.ok(ids.length>1)
        assert.equal(goblet(ids[0],specimen),kind)
        for(const id of ids) {
          assert.equal(cellGland(id),cellGland(ids[0]))
          assert.ok(frame.cells.includes(id))
          assert.equal(cellStrip(sites,id,specimen)[0],id)
        }
      }
    }
  }
})

test('serration depth, basal shape and nuclear pattern differentiate the cases',()=>{
  assert.equal(profile('hp',-1).folds,0)
  assert.ok(profile('hp',1).folds>0)
  assert.ok(profile('ssl',-1).shift>.2)
  assert.ok(profile('ssl',-1).folds>0)
  assert.ok(profile('adenoma',0).width>1)
  const images=specimens.map(specimen=>renderSlide({...start,w:140,h:98,specimen}).image.data)
  for (let i=0;i<4;i++) for(let j=i+1;j<4;j++) assert.notDeepEqual(images[i],images[j])
})

import { prepareLayer, finishLayer, fieldWidth } from '../src/slide.ts'

test('reused strips preserve the pixels, labels and cell IDs of a fresh section',()=>{
  const original = {...start,w:240,h:130,zoom:400,angle:37,specimen:'ssl'}
  const step = fieldWidth(original.zoom)/original.w
  let previous
  for (const [x,y,change] of [[0,0,{}],[0,0,{stain:'PAS',focus:43}],[23,-14,{}],
    [-30,8,{focus:83}],[218,115,{stain:'PAS'}],[0,0,{angle:90}],[0,0,{specimen:'hp'}]]) {
    const view = {...original,u:x*step,v:y*step,...change}
    const job = prepareLayer(view,previous)
    for (let j=0;j<view.h;j+=12) job.rows(j,Math.min(view.h,j+12))
    if (change.focus===43) assert.equal(job.layer.data,previous.data)
    const cached = finishLayer(job.layer,view.focus), fresh = renderSlide(view)
    assert.deepEqual(cached.cells,fresh.cells)
    assert.deepEqual(cached.labels,fresh.labels)
    assert.ok(cached.image.data.every((v,i)=>v===fresh.image.data[i]))
    previous = job.layer
  }
})

import { W, cryptAxis, sectorCount, cellSector } from '../src/anatomy.ts'
import { surfaceLayer } from '../src/surface.ts'

test('crypt mouths, depth and 3D picks follow the same axes across specimens',()=>{
  for (const specimen of specimens) {
    const top=surfaceLayer(specimen,H)
    const middle=surfaceLayer(specimen,0)
    for (const g of glands) {
      const opening=cryptAxis(g,H,specimen)
      const axis=cryptAxis(g,0,specimen)
      assert.equal(glandAt(opening.x,opening.z,H,specimen),g.id)
      assert.equal(glandAt(axis.x,axis.z,0,specimen),g.id)
      assert.ok(top(opening.x,opening.z).distance<0)
      assert.ok(middle(axis.x,axis.z).recess>0)
      assert.ok(Number.isFinite(top(g.x,g.z).height))
    }
  }
})

test('each wall is oriented like its 3D face and keeps epithelial IDs on stain changes',()=>{
  const edges=[g=>g.z===D,g=>g.x===W,g=>g.z===-D,g=>g.x===-W]
  for (const specimen of specimens) {
    for (const [face,onEdge] of edges.entries()) {
      const width=face%2 ? 2*D : 2*W
      const view={...start,face,specimen,w:width*25,h:82,zoom:820/width}
      const {cells}=renderSlide(view)
      const pas=renderSlide({...view,stain:'PAS'})
      assert.deepEqual(pas.cells,cells)
      const locations=new Map()
      for (let k=0;k<cells.length;k++) {
        const id=cells[k]
        if (!id) continue
        const g=glands[cellGland(id)]
        assert.ok(cellSector(id)<sectorCount(specimen))
        if (!onEdge(g)) continue
        const samples=locations.get(g.id) ?? []
        samples.push(k%view.w)
        locations.set(g.id,samples)
      }
      for (const g of glands.filter(onEdge)) {
        const samples=locations.get(g.id)
        assert.ok(samples?.length)
        const u=[g.x,-g.z,-g.x,g.z][face]
        const expected=(u+width/2)*25
        const actual=samples.reduce((total,x)=>total+x,0)/samples.length
        assert.ok(Math.abs(actual-expected)<13)
      }
    }
  }
})
