import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {structures,alignment,ablAlignment} from '../src/molecular/structures.ts'
import {colors,diff,identify,localScene,measure,mid,position,ribbonPoint,sceneTargets} from '../src/molecular/model.ts'
import {comparison} from '../src/molecular/comparison.ts'
import {caption,pockets} from '../src/molecular/pockets.ts'
import {framing,identity,lens,project,rotate,window3D,zoomTo} from '../src/molecular/camera.ts'
import {raster} from '../src/molecular/raster.ts'
import {intersects,labels} from '../src/molecular/annotations.ts'
import {lengthStep} from '../src/molecular/marks.ts'
import {molecules} from '../src/molecules.ts'

const files=Object.fromEntries(Object.keys(structures).map(id=>[id,readFileSync('public/specimens/atoms-'+id+'.vol')]))
const models=Object.values(files).map(b=>JSON.parse(inflateSync(b)))
const byID=new Map(models.map(m=>[m.code,m]))
const n=(v)=>Math.hypot(...v)
const close=(a,b,e=1e-5)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
test('the coordinate files are bounded, unique and in the frame of the ribbon models',()=>{
  assert.deepEqual(Object.keys(files).sort(),molecules.map(m=>m.pdb).sort())
  assert.deepEqual(Object.keys(pockets).sort(),Object.keys(files).sort())
  assert.ok(Object.values(files).reduce((n,b)=>n+b.length,0)<960000)
  let count=0
  for(const m of models){
    const {code,atoms,pairs,residues,bonds}=m,meta=structures[code]
    assert.equal(m.version,1)
    assert.equal(meta.count,atoms.length)
    assert.equal(meta.residues,residues.length)
    assert.equal(meta.size,files[code].length)
    assert.ok(files[code].length<210000)
    const ids=new Set(),names=new Set(),alt=new Map(),bonded=new Set(bonds.flat())
    for(const [i,a] of atoms.entries()){
      assert.ok(a[8]>0&&a[8]<=100)
      assert.ok(a.slice(4,7).every(Number.isInteger))
      assert.ok(colors[a[2]])
      assert.ok(residues[a[1]])
      if(a[9]){assert.ok(!alt.has(a[1])||alt.get(a[1])===a[9]);alt.set(a[1],a[9])}
      // REMARK 470 omits OH/O1P/O2P/O3P at PTR 393 in 2GQG chain A.
      // Never infer a direct P–C link in place of the missing oxygen.
      const isolated=code==='2GQG'&&a[0]===1381
      assert.equal(bonded.has(i),!isolated&&!['MG','CA','NA','ZN'].includes(a[2]),code+' '+i)
      ids.add(a[0])
      names.add([a[1],a[3]].join('-'))
    }
    assert.equal(ids.size,atoms.length)
    assert.equal(names.size,atoms.length)
    assert.equal(new Set(bonds.map(p=>p.join('-'))).size,bonds.length)
    for(const [i,j] of bonds){
      assert.ok(i<j&&j<atoms.length)
      const d=measure(m,[i,j])
      // One long deposited SSBOND in 1N8Z (entry 27) is explicitly recorded.
      if(d>=2.3){
        assert.equal(code,'1N8Z')
        assert.deepEqual([atoms[i][0],atoms[j][0]],[7631,7734])
        close(d,2.89624)
      }else assert.ok(d>.9)
    }
    assert.equal(pairs.length,3)
    for(const [k,[i,j]] of pairs.entries()){
      const [x,y,z,d]=meta.targets[k]
      close(measure(m,[i,j]),d,.005001)
      const [a,b]=[i,j].map(t=>ribbonPoint(m,t))
      close(n(diff(a,b))/meta.scale,measure(m,[i,j]))
      close(n(diff(mid(a,b),[x,y,z])),0,.000002)
      assert.deepEqual([i,j].map(t=>identify(m,t)),meta.labels[k].map(caption))
      assert.ok(pockets[code].notes[k].length>20)
    }
    count+=atoms.length
  }
  assert.equal(count,46860)
  assert.equal(structures['1M17'].omitted,37)
})

test('KRAS co-registration reproduces the published local fit from the saved atom positions',()=>{
  const tables=['4OBE','6GOD'].map((id,i)=>{
    const m=byID.get(id)
    return new Map(m.atoms.filter(p=>p[3]==='CA'&&p[2]==='C').map(p=>[m.residues[p[1]][1],position(p,i>0?alignment:undefined)]))
  })
  const [reference,target]=tables
  const core=[...reference.keys()].filter(j=>target.has(j)&&j<=166&&!(j>=30&&j<=38||j>=59&&j<=76))
  assert.equal(core.length,alignment.core)
  assert.equal(core.length,139)
  close(Math.sqrt(core.reduce((v,id)=>v+n(diff(reference.get(id),target.get(id)))**2,0)/core.length),alignment.rmse,.000051)
  assert.deepEqual(['4OBE','6GOD'].map(id=>structures[id].targets[1][3]),[8.43,2.04])
})

test('every guided atom pair stays in view on desktop and mobile, also when registered',()=>{
  const groups=models.map(m=>[m]).concat(['4OBE','2HYY'].map(code=>comparison(code).codes.map(s=>byID.get(s))))
  for(const group of groups)for(let i=0;i<3;i++){
    const scenes=group.map((m,j)=>localScene(m,i,'near','ball',j?comparison(m.code).fit:undefined))
    for(const [w,h] of [[750,421],[428,485],[350,328],[296,215]]){
      const pose=framing(scenes,w/h),cam=window3D(pose,w,h)
      for(const scene of scenes){
        assert.ok(scene.balls.length<100)
        const {model:m,pair}=scene
        const targets=sceneTargets(scene)
        const [a,b]=targets.map(t=>project(cam,t))
        close(n(diff(a,b))/cam.scale,measure(m,pair))
        assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])>18)
        const positions=[a,b].map(([x,y],j)=>({x,y,r:Math.min(24,cam.scale*.68+3),label:identify(m,pair[j])}))
        const tags=labels(w,h,positions,'3.80 Å',true,s=>s.length*7)
        assert.equal(tags.length,3)
        for(const [j,tag] of tags.entries()){
          assert.ok(tags.slice(0,j).every(t=>!intersects(t,tag)))
          assert.ok(tag.cx>=tag.rx&&tag.cx+tag.rx<=w&&tag.cy>=tag.ry&&tag.cy+tag.ry<=h)
        }
        for(const p of scene.balls){
          if(!pair.some(k=>m.atoms[k][1]===m.atoms[p.id][1]))continue
          const [x,y]=project(cam,p.xyz),r=p.r*cam.scale
          assert.ok(x>r&&x<w-r&&y>r&&y<h-r,m.code+' '+i+' '+p.id)
        }
      }
    }
    for(const m of group){
      const q=localScene(m,i,'pair','stick'),s=localScene(m,i,'shell','space')
      assert.ok(s.balls.length>q.balls.length)
      assert.equal(s.rods.length,0)
      assert.ok(q.rods.length)
    }
  }
})

test('projection, hit geometry and physical scale have consistent units and depth',()=>{
  const scene=localScene(byID.get('1M17'),1,'near','ball')
  const pose=framing([scene])
  const a=window3D(pose,412,305)
  const stepped=lengthStep(a.scale,a.w)
  assert.ok(stepped*a.scale<=92&&stepped*a.scale>28)
  const b=window3D({...pose,view:zoomTo(pose.view,2)},412,305)
  close(b.scale,2*a.scale)
  const rasterize=raster()
  const coverage=src=>new Uint32Array(src).reduce((c,p)=>c+Number(p>0),0)
  assert.ok(coverage(rasterize(scene,a,false))>1000)
  const atom={id:0,xyz:[0,0,0],r:1,color:0x0000ff,shade:1}
  const nearer={...atom,id:1,color:0xff0000,xyz:[0,0,.5]}
  const image=window3D({center:[0,0,0],span:4,view:lens()},80,80)
  for(const balls of [[nearer,atom],[atom,nearer]]){
    const c=new Uint8Array(rasterize({balls,rods:[]},image,true))
    const i=(40*80+40)*4
    assert.ok(c[i+2]<c[i])
  }
  let matrix=identity()
  for(let i=0;i<5000;i++)matrix=rotate(matrix,.37,.2,-.02)
  for(let i=0;i<3;i++)close(n(matrix.slice(3*i,3*i+3)),1)
})

test('bundled renderer matches the portable renderer through repeated resizes',async()=>{
  const {accelerated}=await import('../src/molecular/wasm.ts')
  const render=accelerated(new WebAssembly.Module(readFileSync('src/molecular/spheres.wasm')))
  const fallback=raster()
  for(const m of models)for(let i=0;i<3;i++){
    for(const style of ['space','ball','stick']){
      const scene=localScene(m,i,'near',style)
      const cam=window3D(framing([scene]),205-23*i,157)
      const bytes=new Uint8Array(render(scene,cam,true))
      const portable=new Uint8Array(fallback(scene,cam,true))
      const first=bytes.findIndex((b,j)=>b!==portable[j])
      assert.equal(first,-1,m.code+' '+i+' '+style+' byte '+first)
    }
  }
})

test('both ABL1 states use a common 232-site frame with deposited, incomplete PTR retained',()=>{
  const pairs=comparison('2HYY')
  assert.equal(comparison('2GQG'),pairs)
  const [left,right]=pairs.codes.map((code,i)=>{
    const m=byID.get(code)
    return new Map(m.atoms.filter(p=>p[3]==='CA'&&p[2]==='C')
      .map(a=>[m.residues[a[1]][1],position(a,i?ablAlignment:undefined)]))
  })
  const ids=[...left.keys()].filter(j=>right.has(j)&&j>=229&&j<=500&&!(j>=248&&j<=256||j>=381&&j<=402))
  assert.equal(ids.length,232)
  assert.equal(ids.length,ablAlignment.core)
  close(Math.sqrt(ids.reduce((sum,i)=>sum+n(diff(left.get(i),right.get(i)))**2,0)/ids.length),ablAlignment.rmse,.000051)
  assert.deepEqual(pairs.codes.map(id=>structures[id].targets[1][3]),[13.97,8.78])
  assert.equal(byID.get('2GQG').residues.some(r=>r[1]===393&&r[2]==='PTR'),true)
})
