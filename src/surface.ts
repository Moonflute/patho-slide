import { clamp, cryptAxis, glands, H, lumenRadius, profile, type Specimen } from './anatomy.ts'

// Evaluate one horizontal layer at a time. A wall mesh visits vertices in
// row order, so each centerline needs to be evaluated only once per row.
export function surfaceLayer(specimen: Specimen, y: number) {
  const shape = profile(specimen,y)
  const axes = glands.map(g => cryptAxis(g,y,specimen,shape))
  return (x: number, z: number) => {
    let best=Infinity, index=0, dx=0, dz=0
    for (const g of glands) {
      const a=axes[g.id]
      if (Math.abs(a.x-x)>1.2 || Math.abs(a.z-z)>1.2) continue
      const v=(z-a.z)/a.rz, u=(x-a.x)/a.rx+a.shear*v
      const dist=u*u+v*v+(Math.max(0,g.bottom-y)/a.ry)**2
      if (dist<best) { best=dist; index=g.id; dx=u; dz=v }
    }
    const axis=axes[index], theta=Math.atan2(dz,dx)
    const bore=specimen==='adenoma' ? axis.bore*.89 : axis.bore
    const mouth=lumenRadius(y,theta,glands[index].phase,axis.folds,axis.dilation,bore)
    const r=Math.sqrt(best)
    // Signed distance to the opening drives both relief and occlusion.
    const distance=(r-mouth)*axis.ry
    const rim=Math.exp(-((distance-.085)**2)*72)
    const lip=.078*rim+.036*Math.sin(x*5+z*2)*Math.sin(z*7-x)
    const ripples=.011*Math.sin(x*33+z*8)*Math.cos(z*29-x*9)
    const depth=clamp((.068-distance)/.23)
    const height=H-.051+lip+ripples-.305*depth*depth
    const recess=Math.sqrt(Math.max(0,mouth*mouth-best))*axis.ry
    return {height, distance, rim, recess}
  }
}
