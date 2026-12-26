import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {gross} from '../src/human/atlas.ts'
import {unpackMesh} from '../src/meshData.ts'
import {contours} from '../src/meshSlice.ts'
import {regions,contains} from '../src/human/loops.ts'
import {raster} from '../src/human/cutPreview.ts'
import {reading,registered,windowAt} from '../src/human/tomogram.ts'
const style={revision:'1',colors:['c95731','776655'],original:['c95731','776655'],choice:0,hidden:[],focus:false}
const square=(r,extra={})=>({material:0,closed:true,path:[-r,-r,r,-r,r,r,-r,r],...extra})
const pixel=({rgba,size,span},x=0,y=0)=>rgba[Math.floor((y/span+.5)*size)*size+Math.floor((x/span+.5)*size)]

test('motion raster preserves holes, independent labels, shared boundaries and open ends',()=>{
  const hollow=[square(1,{inward:false}),square(.5,{inward:true})]
  assert.equal(pixel(raster(hollow,style)),0)
  assert.equal(pixel(raster(hollow,style),.65,0),0xff3157c9)
  assert.equal(pixel(raster(hollow,{...style,hidden:[1]}),.65),0)
  assert.equal(pixel(raster(hollow,{...style,choice:2,focus:true}),.65),0)
  assert.equal(pixel(raster([square(.8,{closed:false})],style)),0)
  assert.equal(pixel(raster([square(.6,{patches:[0,1]})],{...style,hidden:[2]})),0)
  assert.equal(pixel(raster([...hollow,square(.18,{material:1})],style)),0xff556677)
})
const load=name=>new Uint8Array(inflateSync(readFileSync('public/specimens/'+name+'.vol'))).buffer
test('2D and 3D motion image uses the geometric interior and unaltered CT pixel centres',()=>{
  const chest=reading('chest',load('study-chest'))
  for(const id of ['lung-ct','brain','kidney','heart','eye','large-intestine']){
    const mesh=unpackMesh(load('human-'+id))
    const model=gross(id)
    const colors=model.parts.map(p=>p.color)
    const fill=colors.map(hex=>parseInt('ff'+hex.slice(4)+hex.slice(2,4)+hex.slice(0,2),16))
    let covered=0,matched=0
    for(const [axis,angle,depth] of [[2,0,0],[1,24,.15],[0,-31,-.05]]){
      const paths=contours(mesh,axis,depth,angle)
      const layers=regions(paths,()=>true)
      const ct=id==='lung-ct'?registered(chest,axis,angle,depth,model.mm,windowAt('chest',1)):undefined
      const image=raster(paths,{...style,colors,original:colors},ct,false)
      const {size,span,rgba}=image
      if(ct)assert.deepEqual([size,span],[ct.size,ct.span])
      assert.ok(rgba.some(x=>x))
      // Test the fill before any open structures or coloured strokes are
      // superimposed. Open lines may legitimately pass across other labels.
      const at=p=>((p+.5)/size-.5)*span
      for(let y=3;y<size;y+=7)for(let x=4;x<size;x+=7){
        const i=y*size+x,v=rgba[i]
        const inside=layers.filter(l=>l.closed&&l.arcs.filter(a=>contains(a.path,at(x),at(y))).length%2)
        const expected=inside.length?(ct?ct.rgba[i]:fill[inside.at(-1).id-1]):0
        if(expected)covered++
        if(v)matched++
        assert.equal(v,expected,[id,x,y,axis].join('/'))
      }
    }
    assert.ok(covered>50,id)
    assert.equal(matched,covered,id)
  }
})
