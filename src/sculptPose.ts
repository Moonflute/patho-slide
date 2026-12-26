// Shared between the live renderer and the offline navigation previews.
export function camera({yaw,pitch}:{yaw:number;pitch:number}){
  const c=Math.cos(yaw),s=Math.sin(yaw),a=Math.cos(pitch),b=Math.sin(pitch)
  return [c,-s*b,s*a, 0,a,b, -s,-c*b,c*a]
}

export function pigment(materials:ReadonlyArray<readonly[string,number]>){
  const colors=new Float32Array(Math.max(64,materials.length*4))
  for(const [i,[hex,group]] of materials.entries()){
    const n=parseInt(hex,16)
    colors.set([(n>>16)/255,((n>>8)&255)/255,(n&255)/255,group],i*4)
  }
  return colors
}
