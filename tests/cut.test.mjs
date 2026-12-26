import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync} from 'node:fs'
import {parsePlan} from '../src/catalog.ts'
import {section,W,D,H,worldPoint,specimens} from '../src/anatomy.ts'
import {contour,rectangle,dot} from '../src/atlasGeometry.ts'
import {patterns,regionChange} from '../src/atlasCatalog.ts'
import {field} from '../src/microanatomy.ts'
import {fieldWidth,fullColonPlane,prepareLayer} from '../src/slide.ts'
import {fit,bounded,project,cameraFor,fromCamera,outline,inside,onSlide,place,navigation,span} from '../src/cut/geometry.ts'
import {make,read,pathFor,valid,dyes,block} from '../src/cut/session.ts'

const near=(a,b,epsilon=1e-7)=>assert.ok(Math.abs(a-b)<epsilon,a+' vs '+b)
const equalUV=(a,b,epsilon)=>{near(a.u,b.u,epsilon);near(a.v,b.v,epsilon)}
const sizes=[{w:847,h:642},{w:390,h:253},{w:342,h:561}]
function* cuts(){
  for(const angle of [0,1,17,33,45,69,89,90])
    for(const azimuth of [0,17,45,90,127,163,180,245,270,328,359])
      for(const position of [0,12,50,79,100])yield {angle,azimuth,position}
}

test('the full plane and all visible UV coordinates agree with independent clipping in tissue space',()=>{
  for(const cut of cuts()){
    const plane=section(cut)
    const poly=outline(cut)
    assert.ok(poly.length>=3&&inside(poly,{u:0,v:0}))
    const {normal,offset,points}=rectangle(cut)
    const ref=contour(points)
    for(const p of poly){
      const obj=worldPoint(plane,p.u,p.v)
      near(dot(normal,obj),offset)
      for(const [axis,limit] of [['x',W],['y',H],['z',D]])assert.ok(Math.abs(obj[axis])<limit+1e-7)
      assert.ok(ref.some(q=>Math.hypot(q.x-obj.x,q.y-obj.y,q.z-obj.z)<1e-6))
    }
    for(const q of ref)assert.ok(inside(poly,{
      u:q.x*plane.ca-q.z*plane.sa,v:(q.x*plane.sa+q.z*plane.ca)*plane.cos-q.y*plane.sin
    }))
    for(const size of sizes){
      const view=fit(poly,size)
      assert.ok(inside(poly,view))
      for(const uv of poly){
        const p=place(size,view,uv)
        assert.ok(p.x>=0&&p.y>=0&&p.x<=size.w&&p.y<=size.h)
        equalUV(onSlide(size,view,p),uv)
      }
      for(const a of [-4,4])for(const b of [-5,5]){
        const p=bounded(poly,{u:a,v:b,zoom:430})
        assert.ok(inside(poly,p)&&p.zoom===430)
      }
    }
  }
})

test('projected volume picks match slide coordinates on either side and exclude background',()=>{
  const size={w:513,h:636}
  for(const cut of cuts()){
    const poly=outline(cut)
    for(const back of [false,true]){
      const camera=cameraFor(cut,true)
      if(back){camera.pitch=-camera.pitch;camera.yaw+=Math.PI}
      const {hit,screen,facing}=project({...cut,...camera,scale:27.32,w:184,h:227},size)
      near(facing,back?-1:1)
      for(const p of poly)equalUV(hit(screen(p)),p)
      const q={u:.007,v:.003}
      equalUV(hit(screen(q)),q)
      assert.equal(hit(screen({u:6,v:0})),null)
      const aligned=fromCamera(camera,cut)
      near(aligned.angle,cut.angle)
      assert.deepEqual(fromCamera(camera,aligned),aligned)
    }
  }
  const tangent=project({angle:0,azimuth:0,position:50,pitch:0,yaw:0,zoom:1,scale:85,...size},size)
  assert.equal(tangent.hit({x:256,y:318}),null)
})

test('field of view follows the same sampling grid during wheel, pan and pinch',()=>{
  for(const size of sizes)for(const zoom of [18,100,200,512,1200]){
    near(span(zoom),fieldWidth(zoom))
    const view={zoom,u:-.32,v:.81},start={x:.41*size.w,y:.762*size.h}
    for(const ratio of [.49,1,1.35]){
      const target={x:start.x-31,y:start.y+24}
      const next=navigation(size,view,target,ratio,-31,24)
      equalUV(onSlide(size,next,target),onSlide(size,view,start))
      assert.ok(next.zoom>=18&&next.zoom<=1200)
    }
  }
})

test('all 89 tissue menus, 180 conditions and six stain choices round-trip as a single reproducible field',()=>{
  const topics=parsePlan(readFileSync('PLAN.md','utf8')).map(t=>t.id).filter(valid)
  assert.equal(topics.length,89)
  assert.deepEqual(new Set(topics),new Set(['GI-01',...Object.keys(patterns)]))
  assert.equal(Object.keys(dyes).length,6)
  let n=0
  for(const id of topics){
    const colon=id==='GI-01'
    if(!colon)assert.ok(regionChange(id))
    for(let variant=0;variant<(colon?4:2);variant++){
      n++
      for(const stain of Object.keys(dyes)){
        const s=make(id,variant)
        s.view={u:.15276,v:-.32742,zoom:312.7946}
        s.cut={angle:68,azimuth:228,position:61}
        s.stain=stain
        s.camera={pitch:-.42852,yaw:-15.22218,zoom:1.18271}
        s.open=variant!==1;s.mark=!!variant
        const r=read(pathFor(s).slice(4))
        for(const key of ['topic','variant','cut','open','mark','stain'])assert.deepEqual(r[key],s[key])
        equalUV(r.view,s.view,.00006)
        near(r.view.zoom,s.view.zoom)
        near(Math.sin(r.camera.yaw),Math.sin(s.camera.yaw),.00006)
        near(r.camera.pitch,s.camera.pitch,.00006)
        near(r.camera.zoom,s.camera.zoom,.00006)
        assert.deepEqual(block(r.topic,r.variant),colon?{specimen:specimens[variant]}:{topic:id,altered:!!variant})
      }
    }
  }
  assert.equal(n,180)
  assert.deepEqual(read('GI-02'),make('GI-01',3))
  for(const broken of ['constructor','__proto__/1','GI-01/guide','GI-01/2.3.1,2,3','GI-01/'+'7,'.repeat(400)])
    assert.deepEqual(read(broken),make('GI-01'))
  const bad=read('GU-01/9,99,142,-44,1000,99999999,14,-40,-45,90,15,1,1')
  assert.equal(bad.variant,1)
  assert.equal(bad.stain,'H&E')
  assert.equal(bad.view.zoom,1200)
  assert.ok(inside(outline(bad.cut),bad.view))
})

test('renal and pulmonary models preserve region IDs while changing actual luminal and wall geometry',()=>{
  function counts(id,altered){
    const sample=field(id,altered),codes=new Uint32Array(1536)
    for(let i=0;i<152;i++)for(let j=0;j<124;j++)codes[sample((i-76)/31,0,(j-62)/31)]++
    return (part,material)=>codes[(part<<8)+material]
  }
  const kidney=counts('GU-01',false),sclerosis=counts('GU-01',true)
  assert.ok(kidney(1,5)>5*sclerosis(1,5)&&kidney(1,6)>sclerosis(1,6))
  assert.ok(kidney(2,0)>0&&kidney(2,11)>0&&kidney(3,1)>0&&kidney(4,8)>0)
  assert.ok(sclerosis(1,2)>1000)
  const lung=counts('TH-03',false),enlarged=counts('TH-03',true)
  assert.ok(lung(1,0)<enlarged(1,0)&&lung(2,2)>enlarged(2,2))
  assert.ok(lung(3,6)>0&&lung(3,5)>0&&lung(4,9)>0)
})

test('preparing the margins of the colon slide preserves pixel data and structural IDs after panning',()=>{
  const layer=(view,previous,extend=false)=>{
    const job=prepareLayer(view,previous,extend)
    for(let i=0;i<view.h;i+=8)job.rows(i,Math.min(i+8,view.h))
    return job
  }
  for(const [w,h] of [[156,117],[145,150]])for(const angle of [0,45,90]){
    const start={w,h,angle,azimuth:0,position:50,stain:'H&E',specimen:'normal',focus:0,zoom:200,u:0,v:0}
    const a=layer(start).layer
    const extended=fullColonPlane(start)
    assert.ok(extended.w>w&&extended.h>=h)
    const b=layer(extended,a,true).layer
    const step=fieldWidth(start.zoom)/w
    for(const [x,y] of [[-39,-19],[46,27],[0,0]]){
      const view={...start,u:x*step,v:y*step,stain:'PAS'}
      const q=layer(view,b,true)
      assert.equal(q.backing===b,true)
      const direct=layer(view).layer
      for(const key of ['data','pas','affinity','cells','kinds']){
        assert.equal(Buffer.compare(Buffer.from(q.layer[key].buffer),Buffer.from(direct[key].buffer)),0,
          key+' at '+[w,h,angle,x,y].join('/'))
      }
    }
    for(const patch of [{zoom:400},{position:64},{angle:12},{specimen:'ssl'},{azimuth:12}]){
      const q=prepareLayer({...start,...patch},b,true)
      assert.ok(q.backing!==b)
    }
    for(const patch of [{zoom:1200},{w:2000,h:1600},{wide:true},{topic:'GU-01'},{v:.4}])
      assert.equal(fullColonPlane({...start,...patch}),undefined)
  }
})
