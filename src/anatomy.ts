// Model coordinates in 100 µm units. Y points toward the mucosal surface.
export const W = 2.5, D = 2, H = 1.65
export const fieldWidth = (zoom: number) => 820 / zoom
export const base = -0.93
export const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(x, hi))
export type Cut = { angle: number; position: number; azimuth?: number }
export type Stain = 'H&E' | 'PAS' | 'AB' | 'AB-PAS' | 'MC' | 'MT'
export const home = { yaw: .54, pitch: .46, zoom: .94 }
export type Camera = typeof home
export type View = { zoom: number; u: number; v: number }
export const startView: View = { zoom: 200, u: 0, v: 0 }

// U runs across the glass, V runs down it. Rotate that entire coordinate
// system about the vertical axis before mapping back into the tissue block.
export function section({ angle, position, azimuth=0 }: Cut) {
  const a=angle*Math.PI/180, heading=azimuth*Math.PI/180
  const sin=Math.sin(a), cos=Math.cos(a)
  const ca=Math.cos(heading), sa=Math.sin(heading)
  const extent=W*Math.abs(sa)+D*Math.abs(ca)
  const halfWidth=W*Math.abs(ca)+D*Math.abs(sa)
  const offset=(position/50-1)*Math.min((H-.04)/cos,(D-.02)/Math.abs(sin*ca),(W-.02)/Math.abs(sin*sa))
  const y=offset*cos, z=offset*sin
  const min=Math.max((y-H)/sin,(-extent-z)/cos)
  const max=Math.min((y+H)/sin,(extent-z)/cos)
  return {sin,cos,y,z,min,max,offset,ca,sa,heading,halfWidth}
}

export function worldPoint(p:ReturnType<typeof section>,u:number,v:number) {
  const w=p.z+v*p.cos
  return {x:p.ca*u+p.sa*w,y:p.y-v*p.sin,z:p.ca*w-p.sa*u}
}

export function inBlock({x,y,z}:{x:number;y:number;z:number}) {
  return Math.abs(x)<=W && Math.abs(z)<=D && Math.abs(y)<=H
}

export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
// Keep IDs stable for saved observations. Adjacent rows are staggered and
// the peripheral crypts meet the four exposed faces of the tissue block.
const rand = random(231)
export const glands = Array.from({ length: 30 }, (_, id) => {
  const col = id % 6, row = Math.floor(id / 6)
  const edgeX = col===0 || col===5, edgeZ = row===0 || row===4
  const stagger = row%2 ? .253 : -.078
  const x = col - W + (edgeX || id===15 ? 0 : stagger + (rand()-.5)*.225)
  const z = row - D + (edgeZ || id===15 ? 0 : (rand()-.5)*.295)
  const radius = .435 + rand()*.062
  return {
    id, x, z, edgeX, edgeZ, radius, aspect:.89+rand()*.20,
    bottom:base+(rand()-.5)*.195, phase:rand()*Math.PI*2,
    bend:(rand()-.5)*.105, tilt:(rand()-.5)*.143, bore:.147+rand()*.11,
  }
})
type Gland = typeof glands[number]

export type Specimen = 'normal' | 'hp' | 'ssl' | 'adenoma'
export const specimens: Specimen[] = ['normal', 'hp', 'ssl', 'adenoma']

// The same curved centerline and elliptical cross section drive the 3D mesh,
// the stained sections, and the link between a picked crypt and its profile.
export function profile(specimen: Specimen, y: number) {
  const foot = specimen === 'ssl' ? clamp((-y - .29) / .71) ** 2 : 0
  const folds = specimen === 'hp' ? clamp((y + .06) * 1.24) : specimen === 'ssl' ? .93 - foot*.27 : 0
  return {
    shift: foot * .344,
    width: specimen === 'adenoma' ? 1.14 : 1 + foot * .223,
    dilation: foot * .25,
    folds,
  }
}

export function cryptAxis(g:Gland, y:number, specimen:Specimen, shape=profile(specimen,y)) {
  const dysplasia = specimen==='adenoma'
  const wave = Math.sin(y*2.3+g.phase)
  const curl = Math.cos(y*3.1-g.phase)
  const shift = shape.shift * (.84+.42*Math.sin(g.phase))
  const dx = (g.bend*y + wave*.043 + (dysplasia ? .105*curl : 0)) + shift
  const dz = g.tilt*y + (curl-Math.cos(g.phase))*.034 + (dysplasia ? .085*wave : 0)
  const r = g.radius*shape.width*(1+.046*curl+.04*wave + (dysplasia ? .068*Math.sin(6*y+g.phase) : 0))
  return {
    x:g.x + (g.edgeX ? 0 : dx), z:g.z + (g.edgeZ || g.id===15 && !dysplasia ? 0 : dz),
    rx:r*g.aspect + shift*.17, rz:Math.min(.496*shape.width,r/g.aspect), ry:r,
    shear:.15*Math.sin(g.phase+1.65*y) + (dysplasia ? .16*wave : 0),
    bore: g.bore + .034*wave + .015*curl + .176*clamp((y-H+.25)*4),
    folds: shape.folds, dilation:shape.dilation,
  }
}
export type Axis = ReturnType<typeof cryptAxis>

export function radialDistance(g:Gland, axis:Axis, x:number, y:number, z:number) {
  const dz = (z-axis.z)/axis.rz
  const dx = (x-axis.x)/axis.rx + axis.shear*dz
  return Math.hypot(dx,dz,Math.max(0,g.bottom-y)/axis.ry)
}

export function glandAt(x:number,z:number,y=H,specimen:Specimen='normal') {
  let near:number|null = null, best=1.04
  const shape = profile(specimen,y)
  for (const g of glands) {
    const d=radialDistance(g,cryptAxis(g,y,specimen,shape),x,y,z)
    if(d<best){best=d;near=g.id}
  }
  return near
}

export function intersection(id: number, cut: Cut, specimen: Specimen = 'normal') {
  const { sin, cos, y, z, min, max, ca, sa } = section(cut)
  const g = glands[id]
  let start = Infinity, end = -Infinity, left=Infinity, right=-Infinity
  for (let v = min; v <= max; v += .006) {
    const level = y-v*sin
    const axis = cryptAxis(g,level,specimen)
    // Solve the ray/ellipse intersection in the rotated coordinates.
    const w=z+v*cos, dy=Math.max(0,g.bottom-level)/axis.ry
    const dz=(ca*w-axis.z)/axis.rz, dzdu=-sa/axis.rz
    const dx=(sa*w-axis.x)/axis.rx+axis.shear*dz, dxdu=ca/axis.rx+axis.shear*dzdu
    const norm=dxdu*dxdu+dzdu*dzdu
    const x=-(dx*dxdu+dz*dzdu)/norm
    const radial=1-dy*dy-(dx+dxdu*x)**2-(dz+dzdu*x)**2
    if (radial<=0) continue
    const half=Math.sqrt(radial/norm)
    start=Math.min(start,v); end=v
    left=Math.min(left,x-half);right=Math.max(right,x+half)
  }
  return end < start ? null : {u:(left+right)/2,v:(start+end)/2,start,end,width:right-left}
}

// Irregular folds extend towards the surface in HP and persist deeper in SSL.
export function lumenRadius(y:number,theta:number,phase:number,folds:number,dilation:number,natural:number) {
  const uneven = natural + .042*Math.sin(3*theta+phase) + .026*Math.cos(5*theta-phase)
  if (!folds) return clamp(uneven+dilation,.079,.78)
  const ripple = Math.sin(y*9+phase+theta*2)
  const cusp = Math.cos(7*theta+phase+1.25*ripple) + .44*Math.sin(theta*4-phase)
  return clamp(uneven+dilation+folds*(.214+.088*ripple+.145*cusp),.093,.78)
}

// Each epithelial cell has a unique row/sector address in one crypt. Zero is
// reserved for non-epithelial pixels. The ID fits in the worker's Uint16 buffer.
export const cellsPerUnit=12.8
export function sectorCount(specimen:Specimen) {
  return specimen==='adenoma' ? 40 : 29
}
export function cellID(gland: number, row: number, sector: number) {
  return 1 + (gland * 48 + clamp(row + 26, 0, 47)) * 40 + sector
}
export const cellGland = (id: number) => Math.floor((id - 1) / 1920)
export const cellRow = (id: number) => Math.floor((id - 1) / 40) % 48
export const cellSector = (id: number) => (id - 1) % 40

export function trait(id: number, offset = 0) {
  let n = Math.imul(id + 19, 987643117) ^ Math.imul(offset + 3, 134775813)
  n = Math.imul(n ^ (n >>> 16), 2246822519)
  return ((n ^ (n >>> 13)) >>> 0) / 4294967296
}
export function goblet(id: number, specimen: Specimen) {
  return trait(id, 9) < (specimen === 'adenoma' ? .13 : specimen === 'normal' ? .82 : .59)
}
export function nuclearLevel(id: number, specimen: Specimen) {
  return specimen === 'adenoma' ? .405 + trait(id, 6) * .406 : .764 + trait(id, 6) * .118
}
