import { cryptAxis, D, glands, H, section, W, worldPoint, type Specimen } from './anatomy'
import type { Faces } from './faces'
import type { ModelState } from './model'

type Point = [number,number,number]
// Internal structures can be drawn immediately, before the five exterior
// textures arrive. The same projection also works when WebGL is unavailable.
export function createFallback(canvas: HTMLCanvasElement, faces: Faces|null, specimen:Specimen) {
  const c = canvas.getContext('2d')!
  let hit: (x:number,y:number) => {x:number;y:number;z:number} | undefined
  function render(state:ModelState) {
    const {yaw,pitch,zoom,motion} = state
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(canvas.width!==w)canvas.width=w
    if(canvas.height!==h)canvas.height=h
    c.clearRect(0,0,w,h)
    const s=h*zoom/(2*(Math.max(3.25,4.35*h/w)+(state.layers?.separation??0)*.0084))
    const a = Math.sin(yaw), b = Math.cos(yaw), p = Math.sin(pitch), q = Math.cos(pitch)
    function project([x,y,z]:Point) {
      return [w/2 + (b*x - a*z)*s, h/2 + ((a*x + b*z)*p - y*q)*s] as const
    }
    function paint(t:Faces[number], origin:Point, right:Point, bottom:Point, shade = 0) {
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
    const {layers}=state
    const cut=section(state)
    if (layers) {
      const {opacity}=layers
      const shift=layers.separation/100
      c.save()
      c.globalAlpha=opacity.muscle/100
      c.beginPath()
      for (const [x,,z] of corners) {
        const [u,v]=project([x,-H-shift,z])
        c.lineTo(u,v)
      }
      c.closePath()
      c.fillStyle='#ca798d';c.fill()
      c.lineWidth=s*.12;c.strokeStyle='#b25c7c';c.stroke()
      const gOrder=glands.slice().sort((l,r)=>(l.x-r.x)*a+(l.z-r.z)*b)
      const front=Math.sign((cut.sa*a+cut.ca*b)*q*cut.sin+cut.cos*p)
      const visible=(x:number,y:number,z:number)=>!layers.opened||
        (cut.sin*(cut.sa*x+cut.ca*z)+cut.cos*y-cut.offset)*front<.025
      for(const g of gOrder){
        if(g.id%6<5 && g.id<24) {
          const x=g.x+.5,z=g.z+.5
          c.beginPath()
          for(let k=0;k<15;k++) {
            const y=k*.21-1.42-shift*.2
            if(visible(x,y,z)) c.lineTo(...project([x+.06*Math.cos(k),y,z]))
          }
          c.globalAlpha=opacity.vessels/100
          c.strokeStyle='#bd374e'; c.lineWidth=.057*s;c.stroke()
          for(let j=0;j<12;j++){
            const y=j*.23-1.22-shift*.7
            if(!visible(x,y,z)) continue
            const [u,v]=project([x+.18*Math.cos(j),y,z+.16*Math.sin(j)])
            c.globalAlpha=opacity.stroma/100
            c.beginPath(); c.moveTo(u,v);c.lineTo(u+s*.13,v-s*.19)
            c.strokeStyle='#f8a68a';c.lineWidth=.018*s;c.stroke()
            c.globalAlpha=opacity.immune/100
            c.beginPath();c.arc(u,v,.041*s,0,Math.PI*2)
            c.fillStyle='#643775';c.fill()
          }
        }
        if(!opacity.epithelium) continue
        const path=[]
        const lift=.95*shift
        for(let j=0;j<=13;j++){
          const y=g.bottom+(H-g.bottom)*j/13
          const axis=cryptAxis(g,y,specimen)
          if(!visible(axis.x,y+lift,axis.z))continue
          const [cx,cy]=project([axis.x,y+lift,axis.z])
          path.push({cx,cy,r:axis.rx*s*.94,mouth:axis.bore})
        }
        if(!path.length)continue
        const t=path[path.length-1]
        const shade=c.createLinearGradient(t.cx-t.r,0,t.cx+t.r,0)
        shade.addColorStop(0,'#ad5573')
        shade.addColorStop(.4,'#f7b4c4')
        shade.addColorStop(1,'#b55370')
        c.globalAlpha=opacity.epithelium/100
        c.fillStyle=shade
        c.beginPath()
        for(const {cx,cy,r} of path)c.lineTo(cx-r,cy)
        for(let j=path.length-1;j>=0;j--)c.lineTo(path[j].cx+path[j].r,path[j].cy)
        c.closePath();c.fill()
        for(const {cx,cy,r} of path) {
          c.beginPath();c.ellipse(cx,cy,r,r*p,0,0,Math.PI);c.strokeStyle='#95466688'
          c.setLineDash([s*.035,s*.064]);c.lineWidth=s*.028;c.stroke();c.setLineDash([])
        }
        c.beginPath();c.ellipse(t.cx,t.cy,t.r,t.r*p,0,0,Math.PI*2)
        c.fillStyle='#e68e9e';c.fill()
        c.beginPath();c.ellipse(t.cx,t.cy,t.r*t.mouth,t.r*t.mouth*p,0,0,Math.PI*2)
        c.fillStyle='#8d4159';c.fill()
      }
      c.restore()
      c.globalAlpha=layers.opened||layers.separation ? 0 : opacity.shell/100
    }
    if(faces&&c.globalAlpha>0){
      paint(faces[0],corners[3],corners[2],corners[0])
      const depths = [b,a,-b,-a]
      corners.forEach((v,i) => {
        if (depths[i] > 0) paint(faces[i+1],v,corners[(i+1)%4],[v[0],-topY,v[2]],.05+.24*(1-depths[i]))
      })
    }
    c.globalAlpha=1
    c.beginPath()
    const width=cut.halfWidth+.48
    for (const [x,v] of [[-width,cut.min-.4],[width,cut.min-.4],[width,cut.max+.4],[-width,cut.max+.4]]) {
      const p=worldPoint(cut,x,v)
      const [xx,yy]=project([p.x,p.y,p.z])
      c.lineTo(xx,yy)
    }
    c.closePath()
    c.fillStyle='#38e2ed38'; c.fill()
    c.lineWidth=1.5; c.strokeStyle='#03cddd'; c.stroke()
    if (state.selected !== null) {
      const g = cryptAxis(glands[state.selected],H,specimen)
      const [x,y] = project([g.x,topY,g.z])
      c.beginPath(); c.ellipse(x,y,s*.335,s*.335*p,0,0,Math.PI*2)
      c.lineWidth = 4; c.strokeStyle='#6835f1'; c.stroke()
    }
    hit = (x,y) => {
      const dx=(x-.5)*w/s, dy=(y-.5)*h/s
      for(let level = topY;level>=-topY;level-=.01) {
        const u=(dy+level*q)/p
        const X=b*dx+a*u, Z=b*u-a*dx
        if (Math.abs(X)<=W && Math.abs(Z)<=D) return {x:X,y:level/(1+motion),z:Z}
      }
    }
  }
  return {render, pick:(x:number,y:number) => hit?.(x,y), dispose(){}}
}
