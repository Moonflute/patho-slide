// Model coordinates in 100 µm units. Y points toward the mucosal surface.
export const W = 2.5, D = 2, H = 1.65
export const base = -0.93
export const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(x, hi))
export type Cut = { angle: number; position: number }
export type Stain = 'H&E' | 'PAS'
export const home = { yaw: .54, pitch: .46, zoom: .94 }
export type Camera = typeof home
export type View = { zoom: number; u: number; v: number }
export const startView: View = { zoom: 200, u: 0, v: 0 }

export function section({ angle, position }: Cut) {
  const a = angle * Math.PI / 180
  const sin = Math.sin(a), cos = Math.cos(a)
  const offset = (position / 50 - 1) * Math.min((H - .04) / cos, (D - .02) / sin)
  const y = offset * cos, z = offset * sin
  const min = Math.max((y - H) / sin, (-D - z) / cos)
  const max = Math.min((y + H) / sin, (D - z) / cos)
  return { sin, cos, y, z, min, max, offset }
}

export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
const rand = random(231)
export const glands = Array.from({ length: 30 }, (_, id) => {
  const col = id % 6, row = Math.floor(id / 6)
  const edge = col === 0 || col === 5 || row === 0 || row === 4
  return {
    id, x: col - W + (edge ? 0 : (rand() - .5) * .23),
    z: row - D + (edge ? 0 : (rand() - .5) * .24),
    radius: edge ? .411 : .349 + rand() * .087,
    bottom: base + (rand() - .5) * .18, phase: rand() * 6.28,
  }
})

export function glandAt(x: number, z: number) {
  let near = glands[0], best = Infinity
  for (const gland of glands) {
    const d = (x - gland.x) ** 2 + (z - gland.z) ** 2
    if (d < best) { best = d; near = gland }
  }
  return best < .49 ** 2 ? near.id : null
}

// Bounds of a crypt intersected by the section, including its rounded blind end.
export function intersection(id: number, cut: Cut, specimen: Specimen = 'normal') {
  const { sin, cos, y, z, min, max } = section(cut)
  const g = glands[id]
  let start = Infinity, end = -Infinity
  for (let v = min; v <= max; v += .005) {
    const d2 = (z + v * cos - g.z) ** 2 + Math.max(0, g.bottom - y + v * sin) ** 2
    if (d2 < (g.radius * profile(specimen, y - v * sin).width) ** 2) { start = Math.min(start, v); end = v }
  }
  return end < start ? null : { u: g.x + profile(specimen, y - (start+end)*sin/2).shift, v: (start + end) / 2, start, end }
}

export type Specimen = 'normal' | 'hp' | 'ssl' | 'adenoma'
export const specimens: Specimen[] = ['normal', 'hp', 'ssl', 'adenoma']

// Transverse displacement of the blind end along the muscularis mucosae.
export function profile(specimen: Specimen, y: number) {
  const foot = specimen === 'ssl' ? clamp((-y - .44) / .52) ** 2 : 0
  const folds = specimen === 'hp' ? clamp((y + .34) * 1.36) : specimen === 'ssl' ? .86 + .14 * clamp(-y*2) : 0
  return {
    shift: foot * .29,
    width: specimen === 'adenoma' ? 1.15 : 1 + foot * .14,
    dilation: foot * .19,
    folds,
  }
}

export function lumenRadius(y: number, theta: number, phase: number, folds: number, dilation: number, natural: number) {
  if (!folds) return clamp(natural + dilation, .11, .79)
  const wave = Math.cos(9 * theta + phase) * .72 + .55 * Math.sin(y * 22 + phase)
  const tooth = 2 * Math.abs(wave / 1.27) ** 1.4 - 1
  return clamp(natural + dilation + folds * (.155 + .235 * tooth), .11, .79)
}

// Each epithelial cell has a unique row/sector address in one crypt. Zero is
// reserved for non-epithelial pixels. The ID fits in the worker's Uint16 buffer.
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
  return trait(id, 9) < (specimen === 'adenoma' ? .13 : specimen === 'normal' ? .61 : .69)
}
export function nuclearLevel(id: number, specimen: Specimen) {
  return specimen === 'adenoma' ? .39 + trait(id, 6) * .45 : .718 + trait(id, 6) * .15
}
