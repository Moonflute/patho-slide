import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {unpackMesh} from '../src/meshData.ts'
import {gridFor,lookup,indexOf,modelFor,plane,pixelsFor,decodeField,pointFor} from '../src/human/em.ts'
import {cellFields} from '../src/human/cellLinks.ts'
import {grids} from '../src/human/emData.ts'
import {basis} from '../src/human/tomogram.ts'
const load=name=>new Uint8Array(inflateSync(readFileSync('public/specimens/'+name+'.vol'))).buffer

test('FIB-SEM fields preserve source landmarks and register each MPR at pixel centres',()=>{
  assert.equal(cellFields.length,6)
  assert.deepEqual(cellFields.map(([id])=>gridFor(id)),grids)
  for(const g of grids){
    const bytes=load(g.key)
    const image=decodeField(g,bytes)
    const table=lookup(g),model=modelFor(g)
    const mesh=unpackMesh(load('human-'+g.key))
    assert.equal(mesh.vertices.length,g.verts*12)
    assert.equal(mesh.indices.length,g.tri*3)
    assert.ok(g.tri<=170000&&g.bytes<5000000)
    assert.equal(model.parts.length,g.units.length)
    assert.equal(model.parts.length,g.targets.length)
    const seen=new Set()
    for(let i=9;i<mesh.vertices.length;i+=12)seen.add(mesh.vertices[i]+1)
    assert.deepEqual(seen,new Set(model.parts.map(p=>p.index)))
    for(let i=1;i<=g.units.length;i++){
      const point=pointFor(g,i)
      assert.equal(table[image.ids[indexOf(g,point)]],i)
    }
    for(const point of [...g.targets,[0,0,0],g.axes.map(n=>n-1),pointFor(g,0)]){
      const world=[...point].reverse().map((p,i)=>(p*g.step[2-i]*(i===1?-1:1)-g.center[i])/g.nm)
      for(const axis of [0,1,2]){
        const cut=plane(g,axis,point)
        const {u,v,n}=basis(axis,0)
        assert.deepEqual(cut.voxel(cut.u,cut.v),point)
        assert.equal(indexOf(g,point),cut.origin+cut.u*cut.stepU+cut.v*cut.stepV)
        for(let i=0;i<3;i++){
          const px=cut.left+(cut.u+.5)*cut.du/g.nm,py=cut.top+(cut.v+.5)*cut.dv/g.nm
          assert.ok(Math.abs(world[i]-(cut.depth*n[i]+px*u[i]+py*v[i]))<1e-8)
        }
      }
    }
    for(const axis of [0,1,2]){
      const cut=plane(g,axis,pointFor(g,1))
      const pixels=pixelsFor(image,cut,table,[],{level:127.5,width:255},0,0)
      for(let y=0;y<cut.h;y+=9)for(let x=0;x<cut.w;x+=9){
        const p=indexOf(g,cut.voxel(x,y))
        assert.equal(pixels[4*(y*cut.w+x)],image.em[p])
        assert.equal(pixels[4*(y*cut.w+x)+3],255)
      }
    }
  }
  assert.throws(()=>decodeField(grids[0],new ArrayBuffer(2)))
})
