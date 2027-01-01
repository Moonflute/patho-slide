import * as THREE from 'three'
import { clamp, D, glands, H, section, W, cryptAxis, type Specimen, type Cut, type Camera } from './anatomy'
import { createInterior } from './interior'
import type { Layers } from './layers'
import type { Stain } from './anatomy'
import { surfaceLayer } from './surface'

export type ModelState = Cut & Camera & { selected: number | null; motion: number; layers:Layers|null; stain:Stain }
const Y = new THREE.Vector3(0, 1, 0)

function texture(image: ImageBitmap) {
  const map = new THREE.Texture(image)
  map.needsUpdate = true
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 2
  return map
}

function mucosa(specimen:Specimen) {
  const geo = new THREE.PlaneGeometry(2 * W, 2 * D, 120, 96)
  geo.rotateX(-Math.PI / 2)
  const points = geo.attributes.position
  const surface = surfaceLayer(specimen,H)
  for (let i = 0; i < points.count; i++) {
    const {height}=surface(points.getX(i),points.getZ(i))
    points.setY(i,height)
  }
  geo.computeVertexNormals()
  return geo
}

function wall(width: number, edge: number, specimen: Specimen) {
  const columns=width*24
  const geo = new THREE.PlaneGeometry(width, H * 2, columns, 60)
  const points = geo.attributes.position
  const top=surfaceLayer(specimen,H)
  let sample=top
  const outer=edge%2 ? W : D
  for (let i = 0; i < points.count; i++) {
    const u=points.getX(i), y=points.getY(i)
    if (i % (columns+1)===0) sample=surfaceLayer(specimen,y)
    const x=edge===0 ? u : edge===1 ? W : edge===2 ? -u : -W
    const z=edge===0 ? D : edge===1 ? -u : edge===2 ? -D : u
    const {recess,rim}=sample(x,z)
    const wave=.006*Math.sin(y*41+u*6)+.012*rim
    const edgeFade=clamp((width/2-Math.abs(u))*5)*clamp((H-Math.abs(y))*5)
    points.setZ(i,outer+(wave-recess*.8)*edgeFade)
    if (y>H-.54) points.setY(i,y+(top(x,z).height-H)*clamp((y-H+.54)/.54))
  }
  geo.rotateY(edge * Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

export function contextOptions(ratio:number):WebGLContextAttributes{
  return {alpha:true,antialias:ratio<1.5,powerPreference:'low-power'}
}

export function createModel(canvas: OffscreenCanvas, specimen: Specimen, faces: ImageBitmap[], ratio: number) {
  const renderer = new THREE.WebGLRenderer({ canvas, ...contextOptions(ratio) })
  const dpr=Math.min(1.55,Math.max(1.2,ratio))
  renderer.setPixelRatio(dpr)
  const scene = new THREE.Scene()
  const camera = new THREE.OrthographicCamera(-4, 4, 3, -3, .1, 64)
  const light = new THREE.DirectionalLight(0xfff1ed, 1.67)
  scene.add(light, new THREE.HemisphereLight(0xfff9ff, 0xe9cedf, 1.55))
  const rim = new THREE.DirectionalLight(0xffd3dd, 1.12)
  rim.position.set(-1, 2, -2)
  scene.add(rim)

  const block = new THREE.Group()
  scene.add(block)
  const plane = new THREE.Vector4()
  // Emphasize the real intersection even where the glass plane is occluded.
  // The small sidebar projects many mesh vertices into the same pixels.
  // Reuse the positions, smooth normals and UVs with a coarser index buffer.
  const surfaces: {geo:THREE.PlaneGeometry, full:number, simple:number}[]=[]
  function face(geo: THREE.PlaneGeometry, map: THREE.Texture) {
    const {widthSegments:cols,heightSegments:rows}=geo.parameters
    const fine=geo.index!.array
    const steps:number[]=[]
    for (let row=0;row<rows;row+=2) {
      for (let col=0;col<cols;col+=2) {
        const a=row*(cols+1)+col, b=a+2*(cols+1)
        steps.push(a,b,a+2,b,b+2,a+2)
      }
    }
    const index=new Uint16Array(fine.length+steps.length)
    index.set(fine)
    index.set(steps,fine.length)
    geo.setIndex(new THREE.BufferAttribute(index,1))
    surfaces.push({geo, full:fine.length, simple:steps.length})
    const material = new THREE.MeshPhongMaterial({ map, shininess: 23, specular: 0x513039, side: THREE.DoubleSide })
    material.onBeforeCompile = shader => {
      shader.uniforms.cut = { value: plane }
      shader.vertexShader = 'varying vec3 point;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\npoint = position;')
      shader.fragmentShader = 'uniform vec4 cut; varying vec3 point;\n' + shader.fragmentShader.replace('#include <opaque_fragment>', `
        float d = abs(dot(vec4(point,1.),cut));
        outgoingLight = mix(outgoingLight,vec3(0.0,0.92,0.94),0.85*(1.-smoothstep(.008,.024,d)));
        #include <opaque_fragment>`)
    }
    block.add(new THREE.Mesh(geo, material))
  }
  face(mucosa(specimen), texture(faces[0]))
  for (let edge = 0; edge < 4; edge++) {
    const width = edge % 2 ? D * 2 : W * 2
    face(wall(width, edge, specimen), texture(faces[edge+1]))
  }
  const bottom = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, D * 2), new THREE.MeshBasicMaterial({color: 0xb34e77}))
  bottom.rotateX(Math.PI / 2)
  bottom.position.y = -H
  block.add(bottom)

  const glass = new THREE.Group()
  scene.add(glass)
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0x13e8ee, opacity: .24, transparent: true, side: THREE.DoubleSide, depthWrite: false }))
  sheet.rotation.x = -Math.PI / 2
  glass.add(sheet)
  const outline = new THREE.MeshBasicMaterial({color: 0x00cdde})
  const bars = Array.from({ length: 4 }, () => new THREE.Mesh(new THREE.CylinderGeometry(.016,.016,1,8), outline))
  const points = bars.map(() => new THREE.Mesh(new THREE.SphereGeometry(.041,12,10), new THREE.MeshBasicMaterial({ color: 0x92ffff })))
  glass.add(...bars, ...points)
  const indicator = new THREE.Mesh(new THREE.TorusGeometry(.335,.033,8,64),
    new THREE.MeshBasicMaterial({color: 0x6835f1, transparent: true, depthTest: false}))
  indicator.rotation.x = Math.PI / 2
  indicator.renderOrder = 10
  scene.add(indicator)

  let interior:ReturnType<typeof createInterior>|undefined
  let layers:Layers|null=null
  let width = 0, height = 0
  function render(state: ModelState, w: number, h: number) {
    if (w < 1 || h < 1) return
    const budget=state.motion?550000:state.layers?930000:1800000
    const target=Math.min(dpr,Math.sqrt(budget/(w*h)))
    if(renderer.getPixelRatio()!==target)renderer.setPixelRatio(target)
    if (width !== w || height !== h) {
      renderer.setSize(w, h, false)
      width = w; height = h
    }
    layers = state.layers
    const spread=(layers?.separation??0)/100
    const size = (Math.max(3.25, 4.35 * h / w)+spread*.84) / state.zoom
    camera.top = size; camera.bottom = -size
    camera.right = size * w / h; camera.left = -camera.right
    camera.updateProjectionMatrix()
    camera.position.setFromSphericalCoords(16, Math.PI / 2 - state.pitch, state.yaw)
    camera.lookAt(0, 0, 0)
    light.position.copy(camera.position).applyAxisAngle(Y,-.66)
    light.position.y += 9
    const { sin, cos, offset, y, z, min, max, ca, sa, heading, halfWidth } = section(state)
    const center = (min + max) / 2
    const half = Math.max(1.96, (max - min) / 2 + .43)
    const wide = halfWidth + .48
    const cross=z+center*cos
    glass.position.set(sa*cross,y-center*sin,ca*cross)
    glass.rotation.set(state.angle*Math.PI/180,heading,0,'YXZ')
    sheet.scale.set(2 * wide, 2 * half, 1)
    const corners = [-wide, wide, wide, -wide].map((x, i) => new THREE.Vector3(x, 0, i < 2 ? -half : half))
    corners.forEach((v,i) => {
      const next = corners[(i+1)%4]
      bars[i].position.lerpVectors(v,next,.5)
      bars[i].scale.y = v.distanceTo(next)
      bars[i].quaternion.setFromUnitVectors(Y, next.clone().sub(v).normalize())
      points[i].position.copy(v)
    })
    if(layers && !interior) {
      renderer.localClippingEnabled=true
      interior=createInterior(scene,specimen)
    }
    const opacity=layers ? (layers.opened || spread ? 0 : layers.opacity.shell/100) : 1
    block.visible=opacity>0
    for(const mesh of block.children) if(mesh instanceof THREE.Mesh) {
      mesh.material.opacity=opacity
      if(mesh.material.transparent!==(opacity<1)) mesh.material.needsUpdate=true
      mesh.material.transparent=opacity<1
      mesh.material.forceSinglePass=true
      mesh.material.depthWrite=opacity===1
    }
    sheet.material.opacity=layers?.opened ? .025 : layers ? .061 : .24
    interior?.render(state,layers,camera,state.stain,(camera.top-camera.bottom)/canvas.height)
    block.scale.y = 1 + state.motion
    plane.set(sa*sin, cos*block.scale.y, ca*sin, -offset)
    indicator.visible = state.selected !== null
    if (state.selected !== null) {
      const g = cryptAxis(glands[state.selected],H,specimen)
      indicator.position.set(g.x, (H + .065 + spread*.95) * block.scale.y, g.z)
    }
    const small=h/(2*size)<54
    for (const {geo,full,simple} of surfaces) geo.setDrawRange(small?full:0,small?simple:full)
    renderer.render(scene, camera)
  }
  const ray = new THREE.Raycaster()
  return {
    render,
    pick(x: number, y: number) {
      ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), camera)
      if (layers && interior) return interior.pick(ray)
      return ray.intersectObject(block)[0]?.point
    },
    dispose() {
      scene.traverse(mesh => {
        if (mesh instanceof THREE.Mesh) {
          mesh.material.map?.dispose()
          mesh.material.dispose()
          mesh.geometry.dispose()
        }
      })
      renderer.dispose()
    }
  }
}
