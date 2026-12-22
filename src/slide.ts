import { cellID, goblet, nuclearLevel, profile, lumenRadius, trait, type Specimen, clamp, D, glands, H, random, section, W, type Cut, type Stain, type View } from './anatomy.ts'

export type Drawing = Cut & View & { specimen?: Specimen; w: number; h: number; stain: Stain; focus: number }
export const fieldWidth = (zoom: number) => 820 / zoom

// Value noise in specimen coordinates keeps fine detail fixed when panning or zooming.
const rand = random(471)
const table = Float32Array.from({ length: 65536 }, rand)
const seed = (i: number) => table[i & 65535]
function noise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y)
  const a = x - i, b = y - j, k = i + j * 257
  return ((1 - a) * seed(k) + a * seed(k + 1)) * (1 - b)
    + ((1 - a) * seed(k + 257) + a * seed(k + 258)) * b - .5
}


// Keep the unblurred section separate from the optical pass. Both buffers
// have the same world-to-pixel transform, including when a drag reuses rows.
export type Layer = {
  view: Drawing; data: Uint8ClampedArray; pas: Uint8ClampedArray; cells: Uint16Array; depths: Float32Array; kinds: Uint8Array
}

function sameTissue(a: Drawing, b: Drawing) {
  return a.angle === b.angle && a.position === b.position && a.specimen === b.specimen
}

export function sameSection(a: Drawing, b: Drawing) {
  return sameTissue(a,b) && a.stain === b.stain
}

export function prepareLayer(view: Drawing, previous?: Layer) {
  const { w, h, zoom } = view
  const step = fieldWidth(zoom) / w
  const old = previous?.view
  const reuse = old && old.w === w && old.h === h && old.zoom === zoom && sameTissue(view, old) ? previous : undefined
  const dx = reuse ? Math.round((view.u - reuse.view.u) / step) : w
  const dy = reuse ? Math.round((view.v - reuse.view.v) / step) : h
  const start = Math.max(0, -dx), end = Math.min(w, w - dx)
  const unchanged = reuse && !dx && !dy
  const layer = unchanged ? {...reuse,view} : {
    view, data: new Uint8ClampedArray(w*h*4), pas: new Uint8ClampedArray(w*h*4), cells: new Uint16Array(w*h),
    depths: new Float32Array(w*h), kinds: new Uint8Array(w*h),
  }
  const { data, pas, cells, depths, kinds } = layer
  const hePixel = new Uint32Array(data.buffer), pasPixel = new Uint32Array(pas.buffer)
  const specimen = view.specimen ?? 'normal'
  const dysplasia = specimen === 'adenoma'
  const count = dysplasia ? 40 : 32
  const plane = section(view)
  // Separate calls let the worker preempt a large render between strips.
  function rows(from: number, to: number) {
    if (unchanged) return
    for (let j = from; j < to; j++) {
      const shared = reuse && start < end && j + dy >= 0 && j + dy < h
      if (shared) {
        const dst = j*w + start, src = (j+dy)*w + start+dx, stop = src + end-start
        data.set(reuse.data.subarray(src*4, stop*4), dst*4)
        pas.set(reuse.pas.subarray(src*4, stop*4), dst*4)
        cells.set(reuse.cells.subarray(src, stop), dst)
        depths.set(reuse.depths.subarray(src, stop), dst)
        kinds.set(reuse.kinds.subarray(src, stop), dst)
      }
      const v = view.v + (j - h / 2) * step
      const y = plane.y - v * plane.sin, z = plane.z + v * plane.cos
      if (Math.abs(z) > D || Math.abs(y) > H) continue
      const row = Math.round(z + D) * 6
      const shape = profile(specimen, y)
      for (let i = 0; i < w; i++) {
        if (shared && i === start) { i = end - 1; continue }
        const x = view.u + (i - w / 2) * step
        if (Math.abs(x) > W) continue
        const k = j * w + i
        const local = clamp(x - shape.shift, -W, W)
        const slot = row + Math.round(local + W)
        let g = glands[slot]
        // Near cell boundaries, displaced crypt axes may fall in the adjacent grid cell.
        if (Math.abs(local - g.x) > .4 || Math.abs(z - g.z) > .4) {
          let best = ((local - g.x)**2 + (z - g.z)**2) / g.radius**2
          for (let dy = -6; dy <= 6; dy += 6) {
            for (let dx = -1; dx <= 1; dx++) {
              const other = glands[slot + dx + dy]
              if (!other) continue
              const d = ((local - other.x)**2 + (z - other.z)**2) / other.radius**2
              if (d < best) { g = other; best = d }
            }
          }
        }
        const a = noise(x * 10, v * 10), b = noise(x * 37, v * 37)
        const c = noise(x * 85, v * 85), grain = noise(x * 187, v * 187)
        const fine = .006 * b + .004 * c + .002 * grain
        const px = x + .033 * a + fine + .06 * noise(v * 4, x * 3)
        const pv = v + .034 * noise(x * 11, v * 12) - fine + .045 * noise(x * 5, v * 4)
        const dx = px - shape.shift - g.x + .028 * Math.sin(y * 3 + g.phase)
        const dz = z - g.z + (pv - v) * plane.cos + .032 * Math.cos(4 * y + g.phase)
        const dy = Math.max(0, g.bottom - y + (pv - v) * plane.sin)
        const distance = Math.sqrt(dx * dx + dz * dz + dy * dy)
        const r = distance / (g.radius * shape.width) + .14 * noise(x*3 + 2,v*3) + .05 * a
        let hema = 0, eosin = 0, magenta = 0
        let label = -1, depth = a + b / 3
        if (r < 1) {
          const theta = Math.atan2(dz, dx)
          const natural = .304 + .16 * (seed(g.id*138) - .5) + .037 * Math.sin(theta * 4 + g.phase)
            + .037 * Math.cos(theta * 3 - g.phase) + .13 * clamp((y - H + .24) * 5)
          const lumen = lumenRadius(y, theta, g.phase, shape.folds, shape.dilation, dysplasia ? natural * .74 : natural)
          const t = (r - lumen) / (1 - lumen)
          if (t > 0) {
            // Positions around the circumference and down the axis of the gland.
            const s = (count * (1.5 + theta / (2*Math.PI)) + g.phase + .48*a + .13*b) % count
            const sector = Math.floor(s)
            const axial = (y - (pv - v) * plane.sin - dy) * 12 + .13 + .74 * seed(sector + g.id * 731) + a * .13
            const cell = cellID(g.id, Math.floor(axial), sector)
            cells[k] = cell
            const lateral = s % 1 - .5 + .14 * Math.sin(4 * t + seed(cell) * 6)
            const axialD = (axial - Math.floor(axial) - .5)
            const vertical = plane.sin ** 2
            const side = lateral ** 2 * (1 - .86 * vertical) + axialD ** 2 * (.2 + vertical * .77)
            const mucin = side * (3.1 + seed(cell + 4)*1.55) + ((t - .34) / (.25 + seed(cell + 5) * .18)) ** 2
            const nuclearAxis = t - nuclearLevel(cell, specimen)
            const nucleus = side * (5.3 + trait(cell) * 6.7)
              + (nuclearAxis / ((dysplasia ? .22 : .11) + trait(cell, 2) * .083)) ** 2 + .13 * c
            depth = trait(cell, 7) - .5
            const edge = clamp((Math.abs(lateral) - .38) * 8)
            hema = .071 + .15*t + .14*seed(cell) + .14*b + .17*c + .06*edge
            eosin = .285 + .17*b + .32*a + (t < .053 ? .31 : 0) + .15*grain + .12*edge
            if (mucin < 1 && goblet(cell, specimen)) {
              const fill = clamp((1 - mucin) * 2.4)
              if (mucin < .46) label = 3
              hema *= 1 - fill * .81
              eosin *= 1 - fill * .8
              magenta = fill * (.87 + .42 * c + .24 * b)
            }
            if (nucleus < 1) {
              // A thin rim, coarse chromatin and an eccentric nucleolus.
              const rim = clamp((nucleus - .56)*3)
              const nucleolus = (lateral + trait(cell, 5)*.17 - .09)**2 + (nuclearAxis*2.1 - .05)**2 < .004
              const chromatin = Math.max(0, c + .6*grain) * .73
              hema += clamp(6 * (1 - nucleus)) * ((dysplasia ? .8 : .38) + .46*trait(cell,3)
                + .38*rim + chromatin + .18*grain + (nucleolus ? .42 : 0))
              depth = trait(cell,13) - .5
              eosin *= .56
              label = nucleus < .48 ? 1 : -1
            }
            if (t > .944) {
              eosin += .3
              magenta += .55
            }
          } else {
            eosin = .07 + .11 * a + .06 * b
            if (t < -.19) label = 0
          }
        } else {
          // Collagen bundles and interstitial nuclei in the lamina propria.
          const muscle = y < -1.43 + a * .05
          const fiber = noise(px * 14, pv * (muscle ? 99 : 72) + a * 3.3)
          const bundle = noise(46 * px + a*3, pv*29 + a*2)
          eosin = (muscle ? .85 : .42) + .78 * fiber + .57 * a + .3 * b + .26 * c + .54 * bundle
          hema = muscle ? .016 : .09 + .27 * a + .17 * b + .09 * bundle
          const sx = px * (muscle ? 7 : 15), sy = pv * (muscle ? 15 : 14)
          const n = Math.floor(sx) + Math.floor(sy) * 97
          const u = sx - Math.floor(sx) - .5 + (seed(n) - .5) * .39
          const l = sy - Math.floor(sy) - .5 + (seed(n + 12) - .5) * .37
          const spin = muscle ? 0 : 3.14 * seed(n + 52)
          const p = u * Math.cos(spin) + l * Math.sin(spin)
          const q = l * Math.cos(spin) - u * Math.sin(spin)
          const nucleus = p * p + q * q * (muscle ? 5 : 1 + seed(n + 3) ** 3 * 5)
          if (seed(n + 5) < .61 && nucleus < .039 + .122 * seed(n + 42)) {
            hema += .38 + .92 * seed(n + 6) + .48 * c
            depth = seed(n + 3) - .5
          }
          if (r > 1.12 && !muscle) label = 2
          if (r < 1.02) eosin += .38
        }
        kinds[k] = label + 1
        // The two stains differ only at pixels with mucin or a basal rim.
        const grainMix = b * 11 + c * 26 + grain * 47
        const texture = grainMix * clamp(hema + eosin)
        const red = -1.04 * hema - .085 * eosin
        const green = -1.61 * hema - .69 * eosin
        const blue = -.51 * hema - .24 * eosin
        data[k * 4] = 255 * Math.exp(red) + texture
        data[k * 4 + 1] = 252 * Math.exp(green) + texture
        data[k * 4 + 2] = 253 * Math.exp(blue) + texture
        data[k * 4 + 3] = 255
        if (magenta) {
          const speckle = grainMix * clamp(hema + eosin + magenta)
          pas[k * 4] = 255 * Math.exp(red - .24 * magenta) + speckle
          pas[k * 4 + 1] = 252 * Math.exp(green - 2.1 * magenta) + speckle
          pas[k * 4 + 2] = 253 * Math.exp(blue - .54 * magenta) + speckle
          pas[k * 4 + 3] = 255
        } else pasPixel[k] = hePixel[k]
        depths[k] = depth
      }
    }
  }
  return { layer, rows }
}

export function finishLayer(layer: Layer, focus: number) {
  const { w, h, zoom } = layer.view
  const image = new ImageData(w,h)
  const source = layer.view.stain === 'PAS' ? layer.pas : layer.data
  image.data.set(source)
  defocus(image, source, layer.depths, focus, fieldWidth(zoom)/w)
  const labels = [
    { name: '내강', tx: .29, ty: .31, x: 0, y: 0, cost: .095 },
    { name: '세포핵', tx: .70, ty: .30, x: 0, y: 0, cost: .095 },
    { name: '고유판', tx: .32, ty: .68, x: 0, y: 0, cost: .095 },
    { name: '점액', tx: .72, ty: .69, x: 0, y: 0, cost: .095 },
  ]
  for (let j = 0; j < h; j += 2) {
    for (let i = 0; i < w; i += 2) {
      const kind = layer.kinds[j*w+i]
      if (!kind) continue
      const target = labels[kind-1], ux = i / w, uy = j / h
      const cost = (ux - target.tx) ** 2 + (uy - target.ty) ** 2
      if (cost < target.cost && ux > .11 && ux < .89 && uy > .19 && uy < .89) {
        target.x = ux; target.y = uy; target.cost = cost
      }
    }
  }
  return { image, cells: layer.cells.slice(), labels: labels.filter(l => l.x) }
}

export function renderSlide(view: Drawing) {
  const { layer, rows } = prepareLayer(view)
  rows(0,view.h)
  return finishLayer(layer, view.focus)
}

// Optical approximation of a 4 µm section. Each structure has a stable axial
// offset. Convolve an increasing circle of confusion as it leaves the focal band.
function defocus(image: ImageData, source: Uint8ClampedArray, depths: Float32Array, focus: number, step: number) {
  const { width: w, height: h, data } = image
  const focalPlane = focus * .02
  const kernels = Array.from({ length: 15 }, (_, radius) => {
    const samples = [0]
    for (let j = 0; j < Math.min(32, 6 * radius); j++) {
      const r = radius * Math.sqrt((j+.5)/Math.min(32, 6*radius))
      const a = j * 2.399963
      samples.push(Math.round(Math.sin(a)*r)*w + Math.round(Math.cos(a)*r))
    }
    return samples
  })
  for (let k = 0; k < depths.length; k++) {
    if (!source[k*4+3]) continue
    const distance = Math.abs(focalPlane - 3.6 * depths[k])
    const radius = Math.min(14, Math.round(.0065 / step * Math.max(0, distance - .98)))
    if (!radius) continue
    let r = 0, g = 0, b = 0, count = 0
    const x = k % w
    const interior = x >= radius && x < w-radius && k >= w*radius && k < depths.length - w*radius
    for (const offset of kernels[radius]) {
      const at = (k + offset) * 4
      if (!source[at + 3] || (!interior && Math.abs((k + offset) % w - x) > radius)) continue
      r += source[at]; g += source[at+1]; b += source[at+2]; count++
    }
    data[k*4] = r/count
    data[k*4+1] = g/count
    data[k*4+2] = b/count
  }
}
