import { D, glands, H, random, W } from './anatomy'

type Paint = CanvasRenderingContext2D
const scale = 260
const tau = 2 * Math.PI

function surface(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w * scale
  canvas.height = h * scale
  const c = canvas.getContext('2d')!
  c.scale(scale, scale)
  return c
}
function oval(c: Paint, x: number, y: number, a: number, b: number, angle: number, color: string | CanvasGradient) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, a, b, angle, 0, tau)
  c.fill()
}
function stops(gradient: CanvasGradient, colors: string[]) {
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color))
  return gradient
}
function finish(c: Paint) {
  const { width, height } = c.canvas
  const img = c.getImageData(0, 0, width, height)
  const rand = random(713)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rand() + rand() - 1) * 19
    for (let j = 0; j < 3; j++) img.data[i+j] += n
  }
  c.putImageData(img, 0, 0)
  return c.canvas
}

// Mucosal surface. Each opening has concentric rows of rounded apical cell faces.
export function topTexture() {
  const c = surface(2 * W, 2 * D), rand = random(241)
  c.fillStyle = '#d5809c'
  c.fillRect(0, 0, W * 2, D * 2)
  c.translate(W, D)
  function cell(x: number, y: number, size: number) {
    const a = size * (.9 + .3 * rand())
    const color = rand() > .22 ? '#fac0c5' : '#ffe1da'
    const g = stops(c.createRadialGradient(x - a * .18, y - a * .31, 0, x, y, a),
      ['#ffe2d9', color, '#e896aa', '#c46588'])
    oval(c, x, y, a, a * .94, rand(), g)
    oval(c, x - a * .2, y - a * .44, a * .43, a * .17, -.43, '#fff2df85')
  }
  for (let y = -D; y <= D + .06; y += .079) {
    for (let x = -W; x <= W + .06; x += .082) {
      cell(x + rand() * .044, y + rand() * .035, .067)
    }
  }
  for (const { x, z } of glands) {
    for (let row = 4; row >= 0; row--) {
      const radius = .16 + row * .077
      const count = 11 + row * 5
      for (let i = 0; i < count; i++) {
        const a = (i + row * .3) * tau / count
        const r = radius + .022 * rand()
        cell(x + r * Math.cos(a), z + r * Math.sin(a), .062)
      }
    }
    const shade = c.createRadialGradient(x, z, .1, x, z, .317)
    shade.addColorStop(0, '#5a193d')
    shade.addColorStop(.31, '#932653ed')
    shade.addColorStop(.62, '#d2496d78')
    shade.addColorStop(1, '#fc839100')
    oval(c, x, z, .32, .32, 0, shade)
  }
  return finish(c)
}

function epithelium(c: Paint, rand: () => number, radius: number) {
  const length = radius - .155
  const w = .053 + rand() * .011
  const mucus = rand() < .41
  const g = stops(c.createLinearGradient(0, -w, 0, w),
    ['#b85b87', '#f4a3b6', '#ffc0bf', '#f89eb3', '#b94d72'])
  oval(c, length / 2, 0, length * .57, w, 0, g)
  if (mucus) {
    const goblet = stops(c.createRadialGradient(.046, -.018, 0, .065, 0, .092),
      ['#fff8ea','#ffe1db','#f7c5d0','#d68cab'])
    oval(c, .076, 0, .099, w * .89, 0, goblet)
  }
  const x = length - .052 + (rand() - .5) * .038
  const nucleus = stops(c.createRadialGradient(x - .013, -.01, 0, x, 0, .047),
    ['#ad629b','#883f85','#592457'])
  oval(c, x, 0, .039 + .015 * rand(), w * .52, rand() * .44 - .22, nucleus)
  oval(c, x - .014, -.01, .011, .007, -.27, '#eea5c880')
}

// The four vertical faces are longitudinal cuts through the outermost crypts.
export function wallTexture(width: number, edge: number) {
  const c = surface(width, H * 2), rand = random(48 + edge)
  const h = 2 * H
  c.fillStyle = '#ed98a8'
  c.fillRect(0, 0, width, h)
  for (let i = 0; i < width * 1200; i++) {
    const x = rand() * width, y = rand() * h
    const rotation = (y < 2.65 ? 1.56 : 0) + rand() * 1.4 - .7
    oval(c, x, y, rand() * .19, rand() * .032, rotation, rand() < .55 ? '#ffddd849' : '#a42c662e')
    if (i % 5 === 0) oval(c, x, y, .013 + rand() * .029, .013, rotation, '#813570ae')
  }
  const layer = stops(c.createLinearGradient(0,h-.25,0,h), ['#ffd3c5','#f89299','#dc637e','#a93e63'])
  c.fillStyle = layer
  c.fillRect(0, h - .25, width, .25)
  for (let i = 0; i < 480; i++) {
    oval(c, rand() * width, h - rand() * .23, rand() * .24, .01, rand() * .08, rand() < .8 ? '#ffd2bd50' : '#92245675')
  }
  for (let i = 0; i <= width; i++) {
    const g = glands[[24 + i, 29 - i * 6, 5 - i, i * 6][edge]]
    const bottom = H - g.bottom
    const radius = g.radius
    c.save()
    c.translate(i, 0)
    c.lineCap = 'round'
    for (const [r, color] of [[radius+.05,'#ac42657c'],[radius+.025,'#ffe1d1'],[radius,'#bf5979'],[.164,'#862947']] as const) {
      c.beginPath()
      c.moveTo(0, -.04)
      c.lineTo(0, bottom)
      c.strokeStyle = color
      c.lineWidth = 2 * r
      c.stroke()
    }
    for (let j = 0; j < 9; j++) {
      const a = Math.PI * j / 8
      c.save()
      c.translate(0, bottom)
      c.rotate(a)
      c.translate(.152, 0)
      epithelium(c, rand, radius)
      c.restore()
    }
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      for (let j = 1; j <= 28; j++) {
        c.save()
        c.translate(.153 + .009 * Math.cos(j), bottom * (1 - j / 28))
        c.rotate(rand() * .17 - .085)
        epithelium(c, rand, radius)
        c.restore()
      }
      c.restore()
    }
    const lumen = stops(c.createLinearGradient(-.155, 0, .155, 0),
      ['#f9919d','#c65271','#913253','#aa3b5c','#fc9da7'])
    c.fillStyle = lumen
    c.beginPath()
    c.roundRect(-.145, -.3, .29, bottom + .45, .145)
    c.fill()
    for (let j = 0; j < 31; j++) {
      oval(c, 0, j * bottom / 30, .14, .042, rand() * .25 - .12, '#ffb7c11a')
    }
    c.restore()
  }
  return finish(c)
}
