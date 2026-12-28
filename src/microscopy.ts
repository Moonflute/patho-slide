import {random} from './anatomy.ts'
import type {StudyID} from './foundations.ts'

const tau=Math.PI*2
type Ctx=CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D
type Paint=string|CanvasGradient

// Draw in specimen coordinates. Separate random streams for the structural
// layout and the stain keep comparison fields registered across revisions.
export function brushes(c:Ctx,seed:number){
  const r=random(seed)
  const detail=random(seed+6193)
  function stipple(x:number,y:number,a:number,b:number,count:number,size:number,col:string){
    c.fillStyle=col
    for(let i=0;i<count;i++){
      const t=r()*tau,d=Math.sqrt(r()),w=size*(.34+r()*.86)
      c.beginPath();c.ellipse(x+Math.cos(t)*d*a,y+Math.sin(t)*d*b,w,w*(.55+.45*r()),t,0,tau);c.fill()
    }
  }
  function contour(x:number,y:number,a:number,b:number,tilt=0,amount=.08){
    const phase=r()*tau,turn=r()*tau,cs=Math.cos(tilt),sn=Math.sin(tilt)
    const count=a+b>56?40:18
    c.beginPath()
    for(let j=0;j<count;j++){
      const t=j*tau/count
      const d=1+amount*(Math.sin(3*t+phase)*.68+Math.cos(5*t+turn)*.41+.19*Math.sin(9*t-phase))
      const u=a*Math.cos(t)*d,v=b*Math.sin(t)*d
      c.lineTo(x+cs*u-sn*v,y+sn*u+cs*v)
    }
    c.closePath()
  }
  function fill(color:Paint,line='',w=1){
    c.fillStyle=color;c.fill()
    if(line){c.lineWidth=w;c.strokeStyle=line;c.stroke()}
  }
  function shade(x:number,y:number,s:number,inner:string,mid:string,outer:string){
    const g=c.createRadialGradient(x-.09*s,y-.09*s,0,x,y,s)
    if(typeof g.addColorStop!=='function')return mid
    g.addColorStop(0,inner);g.addColorStop(.71,mid);g.addColorStop(1,outer)
    return g
  }
  function nucleus(x:number,y:number,s:number,col='#52245f',a=0,ratio=.69+.32*r(),nucleolus=true){
    c.save();c.translate(x,y);c.rotate(a);c.scale(1,ratio)
    contour(0,0,s,s,0,.077+r()*.059)
    fill(col,'#34103e96',Math.min(1.6,.13*s))
    if(s>4){
      c.clip()
      fill(shade(0,0,s,'#f8d7f454','#daa7ec22','#190d4191'))
      stipple(0,0,s,s,Math.min(210,Math.round(5*s)),.07*s+.46,'#1807276b')
      if(s>9){
        stipple(0,0,s,s,Math.round(3*s),s*.072,'#fff3fe36')
        stipple(0,0,s,s,Math.round(s*.78),s*.16,'#220d3940')
        // Irregular peripheral chromatin clumps. Never consume the
        // layout generator here or neighbouring cells move as well.
        for(let i=0;i<s*1.48;i++){
          const t=detail()*tau,rad=s*(.56+.4*detail()),v=.3+s*(.024+.061*detail())
          c.beginPath()
          c.ellipse(rad*Math.cos(t),rad*Math.sin(t),v*1.57,v,t+1.17,0,tau)
          c.fillStyle=detail()<.25?'#ffe4f43a':'#160d4191'
          c.fill()
        }
        if(nucleolus){
          const u=(r()-.5)*s,v=(r()-.5)*s
          contour(u,v,s*.16,s*.14)
          fill('#381334c9','#f7d9ee76',s*.042)
        }
      }
    }
    c.restore()
  }
  function rbc(x:number,y:number,s:number){
    c.save();c.translate(x,y);c.rotate(r()*tau);c.scale(1,.78+.25*r())
    contour(0,0,s,s,0,.055)
    const chroma=detail()
    const body=shade(0,0,s,'#fff0de',chroma<.36?'#bd899f':'#ca92a1','#d6a5af')
    fill(body,'#9755744a',s*.027)
    if(s>20){
      c.clip();stipple(0,0,s,s,84,s*.046,'#fff3ea24')
      stipple(0,0,s,s,49,s*.037,'#873c6330')
    }
    c.restore()
  }
  function stroma(y0=0,h=450,amount=1){
    c.save()
    c.beginPath();c.rect(-10,y0,620,h);c.clip()
    c.fillStyle='#f7d7e0';c.fillRect(-10,y0,620,h)
    for(let i=0;i<h*amount*.78;i++){
      const x=r()*690-50,y=r()*h+y0,a=.73*Math.sin(y*.047+x*.012)+.68*r()-.34
      c.save();c.translate(x,y);c.rotate(a)
      const w=35+r()*91,f=r()*26-13
      for(let j=0;j<6;j++){
        const v=j*2+r()*3
        c.beginPath();c.moveTo(-w,v-f);c.bezierCurveTo(-w*.58,v+f,w*.19,v-f,w,v+f)
        c.lineWidth=1+r()*3.1;c.strokeStyle=j%2?'#fff3e943':'#bb34603b';c.stroke()
      }
      if(r()<.79)nucleus(0,4,3.7+r()*5,'#64275f',-.16,.24+r()*.32,false)
      c.restore()
    }
    c.restore()
  }
  // The same lumen contour drives the basal border, radially oriented cells
  // and luminal edge. A duct is not a stack of concentric circles.
  function acinus(x:number,y:number,s:number,lumen=.48,layers=1,fluid='#fffaf9',color='#da87ab'){
    c.save();c.translate(x,y);c.rotate(tau*r());c.scale(.89+.16*r(),.65+.35*r())
    const phase=tau*r(),freq=3+Math.floor(r()*4)
    const radius=(t:number)=>s*(1+.128*Math.cos(3*t+phase)+.074*Math.sin(t*freq)+.032*Math.cos(t*11))
    function outline(f:number){
      c.beginPath()
      for(let i=0;i<90;i++){
        const t=i*tau/90,d=f*radius(t)
        c.lineTo(d*Math.cos(t),d*Math.sin(t))
      }
      c.closePath()
    }
    outline(1.04);fill('#fff6fa','#c97599',1)
    outline(1);fill(color,'#9d49698c',1.5)
    const pitch=(1-lumen)/layers
    for(let j=0;j<layers;j++){
      const basal=1-j*pitch
      const count=Math.max(9,Math.round(tau*s*basal/11))
      for(let i=0;i<count;i++){
        const t=tau*(i+.43*j+r()*.38)/count
        const d=radius(t),u=Math.cos(t),v=Math.sin(t)
        const l=(basal-pitch*.93)*d,h=basal*d
        c.beginPath();c.moveTo(u*l,v*l);c.lineTo(u*h,v*h)
        c.lineWidth=.5+r()*2;c.strokeStyle='#ffe7e455';c.stroke()
        const mid=h-(h-l)*(.22+.33*r())
        nucleus(mid*u,mid*v,Math.min(s*.128,(h-l)*.37,6+r()*3),'#682965',t,.48+r()*.29,false)
        if(lumen<.49)stipple((l+3)*u,(l+3)*v,3,4,7,1.31,'#ab37588b')
      }
    }
    outline(lumen);fill(fluid,'#b45c826b',1.2)
    c.restore()
  }
  return {stipple,contour,fill,shade,nucleus,rbc,stroma,acinus}
}

// Smear projections: one main cell at the centre, surrounded by red cells
// roughly half its diameter. Nuclear lobes are continuous, joined by bridges.
export function smear(c:Ctx,id:StudyID,k:number){
  const seed=137*Number(id.slice(2))+k*47
  const r=random(seed)
  const {stipple,contour,fill,shade,nucleus,rbc}=brushes(c,seed+8)
  const gran=id==='L-06',lymph=id==='L-07',mono=id==='L-08',red=id==='L-10'
  const size=gran?[97,104,91][k]:lymph?[62,94,91][k]:mono?[108,119,126,165][k]:red?[0,54,17,161][k]:104
  const background=red&&k===3||mono&&k>0||id==='L-09'
  c.fillStyle='#fff4e6';c.fillRect(0,0,600,450)
  if(background){
    c.globalAlpha=.68
    brushes(c,seed+120).stroma()
    c.globalAlpha=1
  }else{
    const discs=[[300,225,size]]
    for(let i=0;i<650;i++){
      const x=r()*670-35,y=r()*520-35,s=41+r()*13
      if(discs.some(([u,v,w])=>(x-u)**2+(y-v)**2<((s+w)*.991)**2))continue
      discs.push([x,y,s]);rbc(x,y,s)
    }
    for(let i=0;i<13;i++){
      const x=r()*600,y=r()*450
      if(discs.some(([u,v,w])=>(x-u)**2+(y-v)**2<(w+6)**2))continue
      contour(x,y,7,5,r()*tau);fill('#b580af');stipple(x,y,6,5,11,1.4,'#693277')
    }
  }
  if(red&&k===0){rbc(300,225,47);return}
  c.save();c.translate(300,225);c.scale(size/100,size/100)
  if(red&&k===1){
    rbc(0,0,100)
    for(let i=0;i<20;i++){
      const x=r()*110-55,y=r()*110-55
      c.beginPath();c.moveTo(x,y);c.lineTo(x+14,y-12);c.lineTo(x+16,y+3);c.strokeStyle='#424375';c.lineWidth=3;c.stroke()
    }
    c.restore();return
  }
  if(id==='L-09'&&k===1)for(let j=0;j<13;j++){
    c.save();c.rotate(j*.487+r()*.14)
    c.beginPath();c.moveTo(-32,46);c.quadraticCurveTo(0,85,18,157+r()*44)
    c.quadraticCurveTo(19,80,24,54);fill('#ae7096cc')
    c.restore()
  }
  contour(0,0,100,98,.2,mono?.16:.076)
  fill(shade(0,0,100,'#ebdcea',gran?'#eddfeb':lymph?'#a3a3cc':'#c8bfd4',lymph?'#8874bb':'#bd9dbd'),'#97568a99',1.3)
  c.clip()
  stipple(0,0,101,99,1390,1.82,'#8d428034')
  if(gran){
    const lobes=k===0?[[1,-54,39,.25],[51,-10,25,-.64],[22,40,35,-.8],[-33,32,35,1.14]]:
      k===1?[[-39,25,43,.38],[42,-16,44,1.31]]:[[-31,-12,57,1.1],[27,22,59,1.17]]
    c.beginPath()
    for(const [x,y] of lobes)c.lineTo(x,y)
    c.strokeStyle='#542772';c.lineWidth=k===2?20:4.6;c.stroke()
    for(const [x,y,s,a] of lobes)nucleus(x,y,s,k===2?'#794990':'#452676',a,.71,false)
    const spots:number[][]=[]
    for(let i=0;i<2900;i++){
      const x=r()*206-103,y=r()*206-103
      if(k!==2&&lobes.some(([u,v,s,a])=>{
        const dx=x-u,dy=y-v
        return (dx*Math.cos(a)+dy*Math.sin(a))**2+((dy*Math.cos(a)-dx*Math.sin(a))/.73)**2<(s+1)**2
      }))continue
      const s=(.42+r()*.86)*[1.58,5.4,8.7][k]
      if(k===1&&spots.some(([u,v,q])=>(x-u)**2+(y-v)**2<.84*(q+s)**2))continue
      if(spots.length>=[990,480,253][k])break
      spots.push([x,y,s])
      contour(x,y,s,s*(.65+r()*.4),r()*tau)
      fill(k===0?'#9650829a':k===1?(r()>.4?'#c66759d4':'#e9825aa8'):r()>.38?'#381557e8':'#662483d9')
      if(k)stipple(x-.25*s,y-.18*s,s*.33,s*.33,2,s*.34,'#ffefda62')
    }
  }else if(lymph){
    if(k===2){
      contour(17,0,28,37);fill('#f9eff7')
      nucleus(-42,4,46,'#4f2067',.25,.98,false)
      for(let j=0;j<9;j++)nucleus(-42+32*Math.cos(j*.698),4+32*Math.sin(j*.698),9,'#381855',j*.698)
    }else nucleus(-3,7,k?62:84,'#572873',.27,.94,!!k)
  }else if(red&&k===2)stipple(0,0,82,88,43,9,'#692c84')
  else if(k===3){
    for(let j=0;j<11;j++)nucleus(64*Math.sin(.51*j),54*Math.cos(.51*j),17,'#62326e',j,.81,false)
  }else if(id==='L-09'){
    nucleus(3,1,42)
    if(!k)stipple(0,0,99,96,630,5,'#652273ca')
  }else{
    if(k===2)stipple(0,0,95,93,268,14,'#fff9f3be')
    c.beginPath();c.moveTo(55,-23);c.bezierCurveTo(56,-80,-64,-81,-67,-6)
    c.bezierCurveTo(-70,66,42,83,31,44);c.bezierCurveTo(22,12,-15,2,-4,-17)
    c.bezierCurveTo(9,-32,55,9,55,-23);fill('#74468c','#673077',2)
    c.save();c.clip();stipple(0,0,90,90,1060,3,'#320f4562');c.restore()
    if(k!==2)stipple(58,21,24,31,10,9,'#fffaffab')
  }
  c.restore()
}

// Run once per source plate in the worker. Zoom and annotation reuse it.
export function optics(c:Ctx,id:StudyID){
  const {width:w,height:h}=c.canvas
  const original=c.getImageData(0,0,w,h).data,out=c.createImageData(w,h),dst=out.data
  const rand=random(471+id.charCodeAt(0)*37+Number(id.slice(2)))
  const table=Float32Array.from({length:65536},()=>rand()-.5)
  function noise(x:number,y:number){
    const i=Math.floor(x),j=Math.floor(y),p=i+j*271,a=x-i,b=y-j
    return (table[p&65535]*(1-a)+table[p+1&65535]*a)*(1-b)
      +(table[p+271&65535]*(1-a)+table[p+272&65535]*a)*b
  }
  const dark=id==='H-09'||id==='H-10',fine=id.startsWith('C')||id.startsWith('S')||id==='H-11'
  const smear=id.startsWith('L')&&Number(id.slice(2))>=6
  const amplitude=id.startsWith('C')?2:smear?4:fine?7:dark?11:34
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const p=4*(y*w+x)
    const a=noise(x*.008,y*.009),b=noise(x*.037+29,y*.043),d=noise(x*.14,y*.152)
    const e=noise(y*.011+46,x*.009),f=noise(y*.05,x*.053+22),g=noise(y*.18,x*.16+16)
    const X=Math.max(0,Math.min(w-2.01,x+amplitude*(a+.32*b)+d*2.79))
    const Y=Math.max(0,Math.min(h-2.01,y+amplitude*(e+.32*f)+g*2.79))
    const i=Math.floor(X),j=Math.floor(Y),q=4*(j*w+i),u=X-i,v=Y-j
    const stain=Math.min(1,(255-original[q+1])*.012)
    // Keep material-dependent texture. Fine uncorrelated grain hides delicate outlines
    // on light fields and is expensive to encode at native resolution.
    const granule=rand()-.5
    const chroma=dark?0:smear?.58:fine?.69:1
    const nucleus=!dark&&original[q+2]>original[q]&&original[q+1]<145
    const stainDetail=nucleus?(d*g*83+granule*22+(f<-.18?-14:5)):0
    const shade=(a*29+e*19+b*42+f*37+d*47+g*32+granule*17-16+stainDetail)*chroma
    for(let l=0;l<3;l++){
      const value=(original[q+l]*(1-u)+original[q+4+l]*u)*(1-v)+
        (original[q+4*w+l]*(1-u)+original[q+4*w+4+l]*u)*v
      dst[p+l]=value+(l===1?1:.81)*shade*stain+(dark?12:4)*granule
    }
    dst[p+3]=255
  }
  c.putImageData(out,0,0)
}
