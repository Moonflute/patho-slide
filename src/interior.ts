import * as THREE from 'three'
import {D,H,W,cryptAxis,glands,random,section,type Specimen,type Cut,type Stain} from './anatomy'
import {epithelialMesh, type Layers, type Part} from './layers'
import {renderSlide} from './slide'

function epithelium(specimen:Specimen) {
  const cells=epithelialMesh(specimen)
  const geo=new THREE.BufferGeometry()
  geo.setIndex(new THREE.BufferAttribute(cells.indices,1))
  geo.setAttribute('position',new THREE.BufferAttribute(cells.positions,3))
  geo.setAttribute('localCell',new THREE.BufferAttribute(cells.coordinates,3))
  const atlas=new THREE.DataTexture(cells.traits,cells.width,cells.height)
  atlas.needsUpdate=true
  geo.computeVertexNormals()
  const material=new THREE.MeshLambertMaterial({side:THREE.DoubleSide})
  material.addEventListener('dispose',()=>atlas.dispose())
  material.onBeforeCompile=s=>{
    s.uniforms.atlas={value:atlas}
    s.uniforms.dimensions={value:new THREE.Vector2(cells.width,cells.height)}
    s.vertexShader='attribute vec3 localCell; varying vec3 cell;\n'+
      s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncell=localCell;')
    s.fragmentShader='varying vec3 cell; uniform sampler2D atlas; uniform vec2 dimensions;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      vec3 traits=texture2D(atlas,cell.xy/dimensions).rgb;
      vec2 q=(fract(cell.xy)-.5)*2.;
      q.x+=.17*sin(57.*traits.x+cell.y*2.);
      q.y+=.15*cos(62.*traits.x+cell.x);
      float radius=dot(q,q);
      float basal=cell.z;
      float nucleus=1.-smoothstep(.08,.54,radius+pow(abs(basal-traits.x)*1.22,2.));
      float theca=traits.y*(1.-smoothstep(.12,.94,radius+basal*basal*1.7));
      vec3 stain=mix(vec3(.98,.47,.54),vec3(.73,.234,.363),basal);
      stain=mix(stain,vec3(1.,.86,.83),theca);
      stain=mix(stain,vec3(.15,.026,.177),nucleus*(.69+.31*traits.z));
      diffuseColor.rgb=stain*(.93+.15*traits.z-.3*smoothstep(.6,1.22,radius));
    `)
  }
  const mesh=new THREE.Mesh(geo,material)
  return mesh
}

function vesselsAndFibers(specimen:Specimen) {
  const rand=random(713)
  const paths: THREE.Vector3[][]=[], strands:THREE.Vector3[][]=[], lymph:THREE.Vector3[]=[]
  // Run vessels and collagen through intercrypt spaces. Use one shared mesh
  // per layer, even for fine vessel branches and the scattered leukocytes.
  for(let row=0;row<4;row++)for(let col=0;col<5;col++){
    const adjacent=[0,1,6,7].map(i=>glands[row*6+col+i])
    const stem=[]
    for(let j=0;j<=14;j++){
      const y=-1.41+j*.2
      const axes=adjacent.map(g=>cryptAxis(g,y,specimen))
      const x=axes.reduce((n,a)=>n+a.x,0)/4
      const z=axes.reduce((n,a)=>n+a.z,0)/4
      const start=new THREE.Vector3(x+.069*Math.sin(j*.97+row),y,z+.07*Math.cos(j+col))
      stem.push(start)
      if(j%4===2){
        const sign=rand()<.5?-1:1
        const branch=start.clone().add(new THREE.Vector3(sign*(.19+.09*rand()),.12+.04*rand(),.03+.035*rand()))
        paths.push([start,branch,branch.clone().add(new THREE.Vector3(sign*.19,.21,.08))])
      }
      for(let i=0;i<2;i++){
        const a=rand()*Math.PI*2
        const radius=.1+rand()*.085,dx=Math.cos(a)*radius,dz=Math.sin(a)*radius
        const p=new THREE.Vector3(x+dx,y,z+dz)
        if(rand()>.22)lymph.push(p)
        const mid=p.clone().add(new THREE.Vector3(dx,.09,dz))
        const last=p.clone().add(new THREE.Vector3(dx*1.53,.14,dz*1.35))
        strands.push([p,mid,last])
        // A few close parallel fibrils share a curved trajectory and draw call.
        strands.push([p.clone().addScalar(.014),mid.clone().addScalar(.009),last.clone().addScalar(.017)])
      }
    }
    paths.push(stem)
  }
  function tubes(paths:THREE.Vector3[][],r:number,color:number) {
    const positions:number[]=[],indices:number[]=[]
    for(const path of paths){
      const geo=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path),path.length+1,r*(path.length>5?.95:.53+rand()*.26),5,false)
      const base=positions.length/3
      positions.push(...geo.attributes.position.array)
      for(const i of geo.index!.array)indices.push(base+i)
      geo.dispose()
    }
    const geometry=new THREE.BufferGeometry()
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    return new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({color}))
  }
  const immune=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshLambertMaterial({color:0x583173}),lymph.length)
  const transform=new THREE.Object3D()
  lymph.forEach((p,i)=>{
    transform.position.copy(p)
    transform.scale.setScalar(.025+.026*rand())
    transform.scale.y*=.7+.57*rand()
    transform.updateMatrix()
    immune.setMatrixAt(i,transform.matrix)
  })
  const lines=new THREE.BufferGeometry().setFromPoints(strands.flatMap(([a,b,c])=>[a,b,b,c]))
  const stroma=new THREE.LineSegments(lines,new THREE.LineBasicMaterial({color:0xdb9787}))
  return {immune,stroma,vessels:tubes(paths,.033,0xc52d46)}
}

export function createInterior(scene:THREE.Scene,specimen:Specimen){
  const group=new THREE.Group()
  const muscle=new THREE.Mesh(new THREE.BoxGeometry(2*W,.19,2*D),new THREE.MeshLambertMaterial({color:0xc86b82}))
  const parts={epithelium:epithelium(specimen),...vesselsAndFibers(specimen),muscle}
  const clip=new THREE.Plane()
  const bounds=[new THREE.Plane(new THREE.Vector3(1,0,0),W),new THREE.Plane(new THREE.Vector3(-1,0,0),W),
    new THREE.Plane(new THREE.Vector3(0,0,1),D),new THREE.Plane(new THREE.Vector3(0,0,-1),D)]
  for(const mesh of Object.values(parts)){
    mesh.material.clippingPlanes=[clip,...bounds]
    mesh.material.forceSinglePass=true
    group.add(mesh)
  }
  scene.add(group)
  const cross=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({alphaTest:.5,side:THREE.DoubleSide}))
  scene.add(cross)
  let previous=''
  function render(state:Cut,layers:Layers | null, camera:THREE.Camera, stain:Stain) {
    group.visible=!!layers
    cross.visible=false
    if(!layers) return
    const spread=layers.separation/100
    const shifts={epithelium:.95,vessels:-.2,stroma:-.7,immune:-.7,muscle:-1.04}
    for(const name of Object.keys(parts) as (Exclude<Part,'shell'>)[]){
      const mesh=parts[name],opacity=layers.opacity[name]/100
      mesh.position.y=shifts[name]*spread+(name==='muscle'? -H+.095:0)
      mesh.visible=opacity>0
      mesh.material.opacity=opacity
      if(mesh.material.transparent!==(opacity<1)) mesh.material.needsUpdate=true
      mesh.material.transparent=opacity<1
      mesh.material.depthWrite=opacity===1
    }
    const p=section(state)
    clip.normal.set(p.sa*p.sin,p.cos,p.ca*p.sin)
    clip.constant=-p.offset
    if(clip.distanceToPoint(camera.position)>0) clip.negate()
    if(!layers.opened){clip.constant=20;return}
    const mid=(p.min+p.max)/2
    // Cap the cut with the corresponding computed section. Never stretch
    // the cap over separated layers or show a layer that was hidden.
    if(spread || Object.keys(parts).some(k=>layers.opacity[k as Part]===0))return
    const key=[state.angle,state.position,state.azimuth,stain].join('/')
    if(key!==previous){
      const w=288,h=Math.round(w*(p.max-p.min)/(2*p.halfWidth))
      const {image}=renderSlide({...state,specimen,stain,focus:0,zoom:820/(2*p.halfWidth),u:0,v:mid,w,h})
      const texture=new THREE.DataTexture(new Uint8Array(image.data.buffer),w,h)
      texture.flipY=true
      texture.colorSpace=THREE.SRGBColorSpace
      texture.minFilter=texture.magFilter=THREE.LinearFilter
      texture.needsUpdate=true
      cross.material.map?.dispose()
      cross.material.map=texture
      previous=key
    }
    cross.visible=true
    cross.rotation.set(state.angle*Math.PI/180-Math.PI/2,p.heading,0,'YXZ')
    cross.scale.set(2*p.halfWidth,p.max-p.min,1)
    cross.position.set(p.sa*(p.z+mid*p.cos),p.y-mid*p.sin,p.ca*(p.z+mid*p.cos))
  }
  function pick(ray:THREE.Raycaster) {
    if(cross.visible) return ray.intersectObject(cross)[0]?.point
    if(!parts.epithelium.visible)return
    const hit=ray.intersectObject(parts.epithelium).find(({point})=>clip.distanceToPoint(point)>=0&&bounds.every(b=>b.distanceToPoint(point)>=0))
    if(hit)return parts.epithelium.worldToLocal(hit.point)
  }
  return {render,pick}
}
