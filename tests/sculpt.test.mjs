import {tileFile} from '../src/tileFile.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {unpackMesh} from '../src/meshData.ts'
import {specimens} from '../src/sculptCatalog.ts'
import {scans} from '../src/wsi.ts'

for(const [id,spec] of Object.entries(specimens)){
  test(id+' has two valid meshes, consistent labels, a poster and a referenced field',()=>{
    const stem='public/specimens/'+id+'-sculpt'
    const counts=[]
    for(const variant of ['-draft','']){
      const packed=readFileSync(stem+variant+'.vol')
      const {vertices}=unpackMesh(Uint8Array.from(inflateSync(packed)).buffer)
      const data=Buffer.from(vertices.buffer)
      const n=data.readUInt32LE(),length=data.readUInt32LE(4)
      counts.push(length)
      assert.ok(n>1000&&length>10000&&length%3===0)
      assert.equal(data.length,8+n*12+length*4)
      const parts=new Set()
      for(let i=0;i<n;i++){
        const material=data[8+i*12+9]
        assert.ok(material<spec.materials.length&&material<16)
        const group=spec.materials[material][1]
        if(group)parts.add(group)
      }
      assert.deepEqual([...parts].sort(),spec.parts.map((_,i)=>i+1))
      const indices=new Uint32Array(data.buffer,data.byteOffset+8+n*12,length)
      for(const index of indices)if(index>=n)assert.fail('Invalid mesh index in '+id)
    }
    assert.ok(counts[0]<counts[1]*.4)
    assert.equal(readFileSync(stem+'.webp','ascii').slice(8,12),'WEBP')
    if(spec.smear)assert.ok(statSync('public/lesions/'+spec.smear+'.webp').size)
    if(spec.scan){
      const [u,v]=scans[spec.scan].points[0].map(x=>Math.round(x/128))
      for(let y=v-2;y<v+2;y++)for(let x=u-2;x<u+2;x++){
        assert.ok(statSync('public/wsi/'+spec.scan+'/'+tileFile(spec.scan,'detail/'+y+'/'+x)).size)
      }
    }
  })
}
