import { D, glands, H, section, W, type Specimen } from './anatomy'
import { topTexture, wallTexture } from './tissue'
import type { ModelState } from './model'

type Point = [number,number,number]
// Orthographic projection for browsers without WebGL. Reuse the same five face textures.
export function createFallback(canvas: HTMLCanvasElement, specimen: Specimen) {
  const c = canvas.getContext('2d')!
  const top = topTexture(specimen)
  const walls = [W,D,W,D].map((size,i) => wallTexture(size * 2,i,specimen))
  let hit: (x:number,y:number) => {x:number;z:number} | undefined
  function render(state:ModelState) {
    const {yaw,pitch,zoom,motion} = state
    const w = canvas.width = canvas.clientWidth * 2, h = canvas.height = canvas.clientHeight * 2
    const s = Math.min(h / 6.5, w / 8.7) * zoom
    const a = Math.sin(yaw), b = Math.cos(yaw), p = Math.sin(pitch), q = Math.cos(pitch)
    function project([x,y,z]:Point) {
      return [w/2 + (b*x - a*z)*s, h/2 + ((a*x + b*z)*p - y*q)*s]
    }
    function paint(t:HTMLCanvasElement, origin:Point, right:Point, bottom:Point, shade = 0) {
      const [x,y] = project(origin), [u,v] = project(right), [i,j] = project(bottom)
      c.save()
      c.setTransform(u-x, v-y, i-x, j-y, x, y)
      c.drawImage(t,0,0,1,1)
      c.fillStyle = 'rgba(73,7,54,'+shade+')'
      c.fillRect(0,0,1,1)
      c.restore()
    }
    const topY = H * (1+motion)
    const corners:Point[] = [[-W,topY,D],[W,topY,D],[W,topY,-D],[-W,topY,-D]]
    paint(top,corners[3],corners[2],corners[0])
    const depths = [b,a,-b,-a]
    corners.forEach((v,i) => {
      if (depths[i] > 0) paint(walls[i],v,corners[(i+1)%4],[v[0],-topY,v[2]],.05+.24*(1-depths[i]))
    })
    const cut = section(state)
    c.beginPath()
    for (const [x,v] of [[-3,cut.min-.4],[3,cut.min-.4],[3,cut.max+.4],[-3,cut.max+.4]]) {
      const [xx,yy]=project([x,cut.y-v*cut.sin,cut.z+v*cut.cos])
      c.lineTo(xx,yy)
    }
    c.closePath()
    c.fillStyle='#38e2ed38'; c.fill()
    c.lineWidth=3; c.strokeStyle='#03cddd'; c.stroke()
    if (state.selected !== null) {
      const g = glands[state.selected]
      const [x,y] = project([g.x,topY,g.z])
      c.beginPath(); c.ellipse(x,y,s*.335,s*.335*p,0,0,Math.PI*2)
      c.lineWidth = 4; c.strokeStyle='#6835f1'; c.stroke()
    }
    hit = (x,y) => {
      const dx=(x-.5)*w/s, dy=(y-.5)*h/s
      for(let level = topY;level>=-topY;level-=.01) {
        const u=(dy+level*q)/p
        const X=b*dx+a*u, Z=b*u-a*dx
        if (Math.abs(X)<=W && Math.abs(Z)<=D) return {x:X,z:Z}
      }
    }
  }
  return {render, pick:(x:number,y:number) => hit?.(x,y), dispose(){}}
}
