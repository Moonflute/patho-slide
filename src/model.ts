import * as THREE from 'three'
import { clamp, D, glands, H, section, W, profile, lumenRadius, type Specimen, type Cut } from './anatomy'
import { topTexture, wallTexture } from './tissue'

export const home = { yaw: .54, pitch: .46, zoom: .94 }
export type Camera = typeof home
export type ModelState = Cut & Camera & { selected: number | null; motion: number }
const Y = new THREE.Vector3(0, 1, 0)

function texture(canvas: HTMLCanvasElement) {
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function surfaceHeight(r: number, x: number, z: number) {
  const t = clamp((r - .116) / .208)
  const lip = .054 * Math.exp(-((r - .29) ** 2) * 43)
  const cells = .011 * Math.sin(x * 62) * Math.sin(z * 66) + .015 * Math.sin(x * 9 + z * 7)
  return H - .032 + lip + cells - .39 * (1 - Math.sqrt(t * (2 - t)))
}

function mucosa() {
  const geo = new THREE.PlaneGeometry(2 * W, 2 * D, 210, 168)
  geo.rotateX(-Math.PI / 2)
  const points = geo.attributes.position
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i), z = points.getZ(i)
    const g = glands[Math.round(x + W) + Math.round(z + D) * 6]
    points.setY(i, surfaceHeight(Math.hypot(x - g.x, z - g.z), x, z))
  }
  geo.computeVertexNormals()
  return geo
}

function wall(width: number, edge: number, specimen: Specimen) {
  const geo = new THREE.PlaneGeometry(width, H * 2, width * 48, 90)
  const points = geo.attributes.position
  for (let i = 0; i < points.count; i++) {
    const u = points.getX(i) + width / 2, y = points.getY(i)
    const shape = profile(specimen, y)
    const center = u - shape.shift * [1,0,-1,0][edge]
    const col = clamp(Math.round(center), 0, width)
    const g = glands[[24 + col, 29 - col * 6, 5 - col, col * 6][edge]]
    const d = Math.hypot(center - col, Math.max(0, g.bottom - y))
    const r = Math.abs(u - col)
    const radius = .411*lumenRadius(y, 0, g.phase, shape.folds, shape.dilation, specimen === 'adenoma' ? .30 : .36)
    const recess = Math.sqrt(Math.max(0, radius**2 - d**2))
    const undulation = Math.sin(y * 64 + u * 3) * .008 - Math.cos(d * 13) * .014
    const wallDepth = (edge % 2 === 0 ? D : W) - (recess - undulation) * clamp((width / 2 - Math.abs(u - width / 2)) * 6)
    points.setZ(i, wallDepth)
    if (y > H - .54) {
      const top = surfaceHeight(r, g.x, g.z)
      points.setY(i, y + (top - H - .008) * clamp((y - H + .54) / .54))
    }
  }
  geo.rotateY(edge * Math.PI / 2)
  geo.computeVertexNormals()
  return geo
}

export function createModel(canvas: HTMLCanvasElement, specimen: Specimen) {
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1))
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
  function face(geo: THREE.BufferGeometry, map: THREE.CanvasTexture) {
    const material = new THREE.MeshPhongMaterial({ map, shininess: 34, specular: 0x332227, side: THREE.DoubleSide })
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
  face(mucosa(), texture(topTexture(specimen)))
  for (let edge = 0; edge < 4; edge++) {
    const width = edge % 2 ? D * 2 : W * 2
    face(wall(width, edge, specimen), texture(wallTexture(width, edge, specimen)))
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

  let width = 0, height = 0
  function render(state: ModelState) {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (w < 1 || h < 1) return
    if (width !== w || height !== h) {
      renderer.setSize(w, h, false)
      width = w; height = h
    }
    const size = Math.max(3.25, 4.35 * h / w) / state.zoom
    camera.top = size; camera.bottom = -size
    camera.right = size * w / h; camera.left = -camera.right
    camera.updateProjectionMatrix()
    camera.position.setFromSphericalCoords(16, Math.PI / 2 - state.pitch, state.yaw)
    camera.lookAt(0, 0, 0)
    light.position.copy(camera.position).applyAxisAngle(Y,-.66)
    light.position.y += 9
    const { sin, cos, offset, y, z, min, max } = section(state)
    const center = (min + max) / 2
    const half = Math.max(1.96, (max - min) / 2 + .43)
    const wide = W + .48
    glass.position.set(0,y - center * sin,z + center * cos)
    glass.rotation.x = state.angle * Math.PI / 180
    sheet.scale.set(2 * wide, 2 * half, 1)
    const corners = [-wide, wide, wide, -wide].map((x, i) => new THREE.Vector3(x, 0, i < 2 ? -half : half))
    corners.forEach((v,i) => {
      const next = corners[(i+1)%4]
      bars[i].position.lerpVectors(v,next,.5)
      bars[i].scale.y = v.distanceTo(next)
      bars[i].quaternion.setFromUnitVectors(Y, next.clone().sub(v).normalize())
      points[i].position.copy(v)
    })
    block.scale.y = 1 + state.motion
    plane.set(0, cos * block.scale.y, sin, -offset)
    indicator.visible = state.selected !== null
    if (state.selected !== null) {
      const g = glands[state.selected]
      indicator.position.set(g.x, (H + .065) * block.scale.y, g.z)
    }
    renderer.render(scene, camera)
  }
  const ray = new THREE.Raycaster()
  return {
    render,
    pick(x: number, y: number) {
      ray.setFromCamera(new THREE.Vector2(x * 2 - 1, 1 - y * 2), camera)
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
