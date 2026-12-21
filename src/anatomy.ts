// Model coordinates in 100 µm units. Y points toward the mucosal surface.
export const W = 2.5, D = 2, H = 1.65
export const base = -0.93
export const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(x, hi))
export type Cut = { angle: number; position: number }
export type Stain = 'H&E' | 'PAS'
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
export function intersection(id: number, cut: Cut) {
  const { sin, cos, y, z, min, max } = section(cut)
  const g = glands[id]
  let start = Infinity, end = -Infinity
  for (let v = min; v <= max; v += .005) {
    const d2 = (z + v * cos - g.z) ** 2 + Math.max(0, g.bottom - y + v * sin) ** 2
    if (d2 < g.radius ** 2) { start = Math.min(start, v); end = v }
  }
  return end < start ? null : { u: g.x, v: (start + end) / 2, start, end }
}
