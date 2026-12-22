import {BoxGeometry,BufferGeometry,CatmullRomCurve3,CylinderGeometry,Float32BufferAttribute,LatheGeometry,
  MeshStandardMaterial, SphereGeometry, Vector2,Vector3,DataTexture,RepeatWrapping,LinearFilter,LinearMipMapLinearFilter} from 'three'
import type {Body} from './practical'
import {random} from './anatomy'

// Sweep an unbroken surface along the folded chromatin axis. The narrow
// isthmuses are part of the nucleus and are intersected by the section plane.
function foldedNucleus(shape:Body['shape']){
  const lobes=shape==='segmented'?4:shape==='bilobed'?2:1
  const nodes=lobes===4?[
    [-.39,.34,-.18],[-.09,.52,-.16],[.27,.44,-.09],[.48,.16,.06],
    [.49,-.12,.19],[.29,-.42,.17],[-.06,-.49,.15],[-.41,-.31,.02],[-.59,.02,-.13]
  ]:lobes===2?[[-.62,.09,-.14],[-.39,-.22,.03],[-.1,-.4,.08],[.37,.01,.08],[.38,.48,-.13]]:
    [[.45,.18,.04],[.18,.39,-.1],[-.37,.23,-.11],[-.46,-.21,.1],[-.14,-.46,.12],[.23,-.42,0]]
  const path=new CatmullRomCurve3(nodes.map(p=>new Vector3(...p)))
  return sweep(path,144,32,(t,a)=>{
    const bulb=Math.abs(Math.sin(Math.PI*t*lobes))
    const radius=lobes===1?.384*Math.pow(bulb,.33):.046+(lobes===4?.25:.335)*Math.pow(bulb,.66)
    return radius*(1+.077*Math.sin(3*a+t*18)+.052*Math.cos(7*a-t*36)+.025*Math.sin(11*a+t*89))
  })
}

function sweep(path:CatmullRomCurve3,count:number,rings:number,radius:(t:number,a:number)=>number){
  const {normals,binormals}=path.computeFrenetFrames(count,false)
  const position:number[]=[],uv:number[]=[],faces:number[]=[]
  for(let i=0;i<=count;i++){
    const t=i/count,center=path.getPointAt(t)
    for(let j=0;j<=rings;j++){
      const a=j*Math.PI*2/rings
      const s=i===0||i===count?0:radius(t,a)
      const v=center.clone().addScaledVector(normals[i],s*Math.cos(a)).addScaledVector(binormals[i],s*.89*Math.sin(a))
      position.push(v.x,v.y,v.z);uv.push(t,j/rings)
      if(i&&j){
        const d=i*(rings+1)+j,b=d-rings-1
        faces.push(b-1,d,b,b-1,d-1,d)
      }
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(position,3))
  g.setAttribute('uv',new Float32BufferAttribute(uv,2))
  g.setIndex(faces);g.computeVertexNormals()
  return g
}
const egg=new SphereGeometry(1,24,16),tiny=new SphereGeometry(1,10,7),large=new SphereGeometry(1,64,44)
const box=new BoxGeometry(2,2,2),tube=new CylinderGeometry(1,1,2,32,4)
const strand=new CylinderGeometry(1,1,2,18,23)
// A smooth biconcave profile, sampled more densely at the rim.
const disc=new LatheGeometry(Array.from({length:49},(_,i)=>{
  const a=i*Math.PI/48,r=Math.sin(a),q=r*r
  return new Vector2(r,-Math.cos(a)*(.37+2.86*q-1.74*q*q))
}),48)
export function surface(body:Body,i:number){
  const {r,p,tilt,shape}=body
  if(body.axis){
    const path=new CatmullRomCurve3(body.axis.map(p=>new Vector3(...p)))
    const g=sweep(path,Math.max(body.axis.length*5,r[0]>.05?36:22),r[0]>.05?18:11,(t,a)=>
      (r[1]+(r[0]-r[1])*(1-t)**1.31)*(1+.083*Math.sin(4*a+t*21+i)+.065*Math.cos(t*26+i)))
    g.computeBoundingSphere()
    return g
  }
  const size=Math.max(...r)
  let geometry:BufferGeometry
  if(shape==='segmented'||shape==='bilobed'||shape==='folded')geometry=foldedNucleus(shape)
  else if(shape==='tube'&&body.warp&&r[1]>.3)geometry=strand.clone()
  else if(shape==='box'||shape==='disc'||shape==='tube')geometry=({box,disc,tube})[shape].clone()
  else {
    geometry=(size<.10?tiny:size<.34?egg:large).clone()
    const pos=geometry.attributes.position
    const phase=i*1.913
    for(let j=0;j<pos.count;j++){
      const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j)
      const amp=size<.09?.04:shape==='membrane'?.057:.071
      const d=1+amp*(.55*Math.sin(4*x+2*z+phase)*Math.sin(5*y+phase)+.33*Math.cos(8*z+6*x+phase)+
        .22*Math.cos(8*y-7*x+11*z+phase)+.12*Math.sin(18*z-11*x+phase)*Math.cos(18*y))
      const bend=shape==='cisterna'?3.27*x*x+.57*Math.sin(4*x+z):shape==='crista'?0:shape==='mitochondrion'?.27*x*x:0
      const fold=shape==='crista'?Math.sin(y*5+z*3+phase)*.55:0
      if(shape==='epithelium'){
        // Soft polygonal profile with rounded edges and slight asymmetry.
        const power=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),.41)
        const k=.62+.38*d
        pos.setXYZ(j,k*power(x),k*power(y),k*power(z))
      }else pos.setXYZ(j,d*x+fold,d*y+bend,d*z)
    }
    geometry.computeVertexNormals()
  }
  geometry.scale(...r).rotateZ(tilt).translate(...p)
  if(body.warp){
    const pos=geometry.attributes.position,collagen=body.warp==='matrix'
    for(let j=0;j<pos.count;j++){
      const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j)
      const offset=collagen?.053*Math.sin(14*y+2*x+z)+.016*Math.sin(30*y+z):.027*Math.sin(y*5+2*z+x)
      pos.setXYZ(j,x+offset+.024*Math.sin(3*z+6*y+4*x),y+.017*Math.sin(6*x+z+y),
        z+.032*Math.sin(4*y-5*x+z)+offset*.4)
    }
    geometry.computeVertexNormals()
  }
  geometry.computeBoundingSphere()
  return geometry
}

// Periodic stain relief. A single mipmapped map per context prevents a new
// texture allocation for each granule and filters the detail at small scales.
export function reliefMap(){
  const n=256,rgba=new Uint8Array(n*n*4),r=random(716)
  const data=Float32Array.from({length:n*n},r)
  const at=(x:number,y:number)=>data[(x&255)+(y&255)*256]
  function sample(x:number,y:number){
    const u=Math.floor(x),v=Math.floor(y),a=x-u,b=y-v
    return (at(u,v)*(1-a)+at(u+1,v)*a)*(1-b)+(at(u,v+1)*(1-a)+at(u+1,v+1)*a)*b
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const v=sample(i*.125,j*.125)*.39+sample(i*.5,j*.5)*.34+at(i,j)*.27
    const k=(i+j*n)*4
    rgba[k]=rgba[k+1]=rgba[k+2]=Math.round(255*Math.min(1,.23+v*1.1));rgba[k+3]=255
  }
  const texture=new DataTexture(rgba,n,n)
  texture.wrapS=texture.wrapT=RepeatWrapping
  texture.generateMipmaps=true;texture.magFilter=LinearFilter;texture.minFilter=LinearMipMapLinearFilter
  texture.needsUpdate=true
  return texture
}

export function glaze(material:MeshStandardMaterial,membrane:boolean){
  material.customProgramCacheKey=()=>membrane?'membrane':'tissue'
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float edge = pow(1.0 - abs(dot(normal,normalize(vViewPosition))), 2.3);
      ${membrane?`diffuseColor.a = min(0.92,diffuseColor.a*(0.29+3.7*edge));
      outgoingLight += vec3(.12,.51,.74)*edge+.07;`:
      `outgoingLight += edge*(.4*diffuseColor.rgb + vec3(.055,.043,.08));`}
      #include <opaque_fragment>`)
  }
}
