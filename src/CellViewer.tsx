import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Minus, Plus, Scan } from 'lucide-react'
import { cellGland, clamp, goblet, nuclearLevel, trait, type Specimen, type Stain } from './anatomy'

type Props = { ids:number[]; specimen:Specimen; stain:Stain; moving:boolean; pick:(id:number)=>void }
const home = { yaw: .22, pitch: .17, zoom: 1 }

function epithelium(id:number, specimen:Specimen, pas:boolean, active:boolean) {
  const group = new THREE.Group()
  const secretory = goblet(id, specimen)
  const adenoma = specimen === 'adenoma'
  const level = nuclearLevel(id, specimen)
  const height = 3.12 + trait(id, 4)*.32
  const rand = (i:number) => trait(id,i)
  const points = (secretory ?
    [[.03,0],[.28,.02],[.32,.08],[.26,.31],[.35,.45],[.47,.61],[.48,.76],[.38,.91],[.31,.98],[.1,1]] :
    [[.03,0],[.34,.01],[.44,.08],[.43,.41],[.46,.82],[.44,.97],[.39,.997],[.02,1]]
  ).map(([r,y])=>new THREE.Vector2(r,(y-.5)*height))
  const shell = new THREE.LatheGeometry(points,48)
  const skin = new THREE.MeshPhongMaterial({
    color:secretory ? 0xf9bdd9 : 0xf88f9e, shininess:30, specular:0x87627d,
    transparent:true, opacity:active ? .38 : .5, depthWrite:false, side:THREE.DoubleSide
  })
  // Emphasize the membrane near the silhouette without masking the nucleus.
  skin.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float rim = 1. - abs(dot(normalize(vViewPosition),normal));
      diffuseColor.a *= .65 + .94 * rim * rim;
      outgoingLight += vec3(.85,.55,.45)*pow(rim,3.);
      #include <opaque_fragment>`)
  }
  const membrane = new THREE.Mesh(shell,skin)
  membrane.renderOrder=2
  group.add(membrane)
  const sphere = new THREE.SphereGeometry(1,24,16)
  function ellipsoid(x:number,y:number,z:number, w:number,h:number,d:number,color:number) {
    const mesh = new THREE.Mesh(sphere,new THREE.MeshPhongMaterial({color,specular:0x341633,shininess:22}))
    mesh.position.set(x,y,z); mesh.scale.set(w,h,d)
    group.add(mesh)
    return mesh
  }
  const nucleusY = (.5-level)*height
  const ry = adenoma ? .6 : secretory ? .31 : .41
  const rx = secretory ? .206 : .284
  ellipsoid(0,nucleusY,0,rx,ry,rx,0x6a388e)
  ellipsoid(.035,nucleusY+.03,rx*.93,.08,.09,.07,0xb973ca)
  const beads = new THREE.SphereGeometry(1,7,5)
  function clusters(count:number, color:number, place:(i:number)=>number[]) {
    const batch = new THREE.InstancedMesh(beads,new THREE.MeshPhongMaterial({color}),count)
    const dot = new THREE.Object3D()
    for(let i=0;i<count;i++) {
      const [x,y,z,w,h] = place(i)
      dot.position.set(x,y,z); dot.scale.set(w,h,w); dot.updateMatrix()
      batch.setMatrixAt(i,dot.matrix)
    }
    group.add(batch)
  }
  clusters(32,0x492364,i=>{
    const angle = 2*Math.PI*rand(i+51), y = 2*rand(i+83)-1, r = rx*Math.sqrt(1-y*y)
    return [r*Math.sin(angle),nucleusY+y*ry,r*Math.cos(angle),.023,.032]
  })
  if (secretory) {
    ellipsoid(0,.59,0,.36,.87,.36,pas ? 0xe83e92 : 0xf8edf9)
    clusters(92,pas ? 0xff52ab : 0xfff7ed,i=>{
      const phi = i*2.4, y = i/46-1, r=.347*Math.sqrt(1-y*y)
      return [r*Math.sin(phi),.59+y*.86,r*Math.cos(phi),.062,.076]
    })
  } else {
    clusters(115,0xf77b85,i=>{
      const r=.4*Math.sqrt(i/115)
      return [r*Math.cos(i*2.4), height/2+.05, r*Math.sin(i*2.4), .028, .098+rand(i)*.04]
    })
    clusters(32,0xec868a,i=>[.31*Math.cos(i*2.4),-.83+rand(i+200)*2.2,.31*Math.sin(i*2.4),.044,.09])
  }
  if (active) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.48,.028,12,60),new THREE.MeshBasicMaterial({color:0x04abbe}))
    ring.position.y = -height/2-.015
    ring.rotation.x = Math.PI/2
    group.add(ring)
  }
  group.userData.id = id
  group.traverse(part=>{part.userData.id=id})
  return group
}

function makeScene(canvas:HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-4,4,3,-3,.1,60)
  const light = new THREE.DirectionalLight(0xfff6ff,2.12)
  light.position.set(-4,7,3)
  scene.add(light, new THREE.HemisphereLight(0xfffaff,0xffc3d2,1.9))
  let strip:THREE.Group[] = []
  function clearStrip() {
    scene.traverse(o=>{ if(o instanceof THREE.Mesh) {o.geometry.dispose();o.material.dispose()}
      if(o instanceof THREE.InstancedMesh) o.dispose() })
    scene.remove(...strip)
  }
  function update(ids:number[], specimen:Specimen, stain:Stain) {
    clearStrip()
    strip = ids.map((id,i)=>{
      const cell = epithelium(id,specimen,stain==='PAS',i===0)
      const col = Math.ceil(i/2) * (i%2 ? 1 : -1)
      cell.position.set(col*1.03,0,-.13*col**2)
      cell.rotation.z = col*.047
      scene.add(cell)
      return cell
    })
  }
  const ray = new THREE.Raycaster()
  return {
    update,
    draw({yaw,pitch,zoom}:typeof home, motion:number) {
      const w = canvas.clientWidth, h = canvas.clientHeight
      if(!w || !h) return
      if(canvas.width!==Math.floor(w*renderer.getPixelRatio()) || canvas.height!==Math.floor(h*renderer.getPixelRatio())) renderer.setSize(w,h,false)
      const half = Math.max(2.47,3.15*h/w)/zoom
      camera.left=-half*w/h; camera.right=-camera.left;camera.top=half;camera.bottom=-half
      camera.position.setFromSphericalCoords(10,Math.PI/2-pitch,yaw)
      camera.lookAt(0,0,0);camera.updateProjectionMatrix()
      strip.forEach((cell,i)=>{cell.scale.y=1+.009*Math.sin(motion+i)})
      renderer.render(scene,camera)
    },
    hit(x:number,y:number) {
      ray.setFromCamera(new THREE.Vector2(x*2-1,1-y*2),camera)
      return ray.intersectObjects(strip,true)[0]?.object.userData.id
    },
    dispose() {
      clearStrip()
      renderer.dispose()
    }
  }
}

export function CellViewer({ids,specimen,stain,moving,pick}:Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const engine = useRef<ReturnType<typeof makeScene> | null>(null)
  const phase = useRef(0)
  const [camera,set] = useState(home)
  const [fallback, setFallback] = useState(false)
  const signature = ids.join(',')
  useEffect(()=>{
    const el = ref.current!
    if(!el.getContext('webgl2',{alpha:true,antialias:true})) { setFallback(true); return }
    engine.current = makeScene(el)
    return ()=>engine.current?.dispose()
  },[])
  useEffect(()=>{
    engine.current?.update(ids,specimen,stain)
  },[signature,specimen,stain])
  useEffect(()=>{
    const draw = ()=>engine.current?.draw(camera,phase.current)
    const observer = new ResizeObserver(draw)
    observer.observe(ref.current!)
    draw()
    const timer = moving && window.setInterval(()=>{ if(!document.hidden){phase.current+=.11; draw()} },100)
    return ()=>{observer.disconnect(); if(timer) clearInterval(timer)}
  },[camera,signature,specimen,stain,moving])
  const zoom = (n:number)=>set({...camera,zoom:clamp(camera.zoom*n,.6,2.5)})
  const rotate = (x:number,y:number)=>set({...camera,yaw:camera.yaw-x*5,pitch:clamp(camera.pitch+y*4,-1.45,1.45)})
  return <div className="viewport model cells">
    <canvas ref={ref} tabIndex={0} aria-label="선택한 세포와 이웃 세포의 입체 모형" onPointerDown={e=>{
      const el=e.currentTarget, box=el.getBoundingClientRect()
      el.setPointerCapture(e.pointerId)
      let dragged=false
      el.onpointermove=ev=>{
        const x=ev.clientX-e.clientX,y=ev.clientY-e.clientY
        if(Math.hypot(x,y)>3) dragged=true
        if(dragged) rotate(x/box.width,y/box.width)
      }
      el.onpointerup=ev=>{
        const id=engine.current?.hit((ev.clientX-box.left)/box.width,(ev.clientY-box.top)/box.height)
        if(!dragged && id) pick(id)
      }
      el.onlostpointercapture=()=>{el.onpointermove=el.onpointerup=null}
    }} onKeyDown={e=>{
      if(e.key.startsWith('Arrow')) {
        e.preventDefault()
        rotate(e.key==='ArrowLeft' ? -.05 : e.key==='ArrowRight' ? .05 : 0,e.key==='ArrowUp' ? -.05 : e.key==='ArrowDown' ? .05 : 0)
      }
    }}/>
    {fallback && <div className="cell-fallback">{ids.map(id=><button key={id} onClick={()=>pick(id)}
      className={goblet(id,specimen)?'mucus':''} aria-pressed={ids[0]===id}>{id}</button>)}<p>세포 도식 · 3D 보기에는 WebGL 2가 필요합니다.</p></div>}
    {ids.length>0 ? <button className="cell-caption" onClick={()=>pick(ids[0])}>
      <span className="marker"/>{goblet(ids[0],specimen) ? '술잔세포' : specimen==='adenoma'?'선종 상피세포':'흡수상피세포'}
      <small>샘 {cellGland(ids[0])+1} · #{ids[0]}</small>
    </button> : <p className="no-cells">이 시야에는 샘 상피가 없습니다. 절단 위치를 조절하세요.</p>}
    {!fallback && <div className="view-tools">
      <button onClick={()=>zoom(.84)} aria-label="세포 축소"><Minus/></button>
      <button onClick={()=>zoom(1.2)} aria-label="세포 확대"><Plus/></button>
      <button onClick={()=>set(home)} aria-label="세포 시점 복원"><Scan/></button>
    </div>}
  </div>
}
