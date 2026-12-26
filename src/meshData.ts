// Format used by scripts/sculpt/mesh.py. Older assets have an interleaved
// payload with a plain vertex count. Bit 31 signals delta-coded byte planes.
// Always return a single buffer, transferable to the software renderer.
export function unpackMesh(buffer:ArrayBuffer){
  if(buffer.byteLength<8)throw new Error('Truncated mesh')
  const [tag,faces]=new Uint32Array(buffer,0,2)
  const m=faces&0x7fffffff
  const n=tag&0x7fffffff
  const end=8+n*12+m*4
  const extra=buffer.byteLength-end
  if(!n||!m||m%3||(faces===m?extra!==0:extra<=0||extra%16))throw new Error('Invalid mesh')
  const plain=tag===n
  const out=plain?buffer:new ArrayBuffer(buffer.byteLength)
  const vertices=new Uint8Array(out,8,n*12),indices=new Uint32Array(out,8+n*12,m)
  if(!plain){
    new Uint32Array(out,0,2).set([n,m])
    const data=new Uint8Array(buffer,8),words=new Uint16Array(out,8,n*6)
    let x=0,y=0,z=0
    for(let i=0;i<n;i++){
      x+=data[i]|data[i+n]<<8
      y+=data[i+2*n]|data[i+3*n]<<8
      z+=data[i+4*n]|data[i+5*n]<<8
      const v=i*6
      words[v]=x;words[v+1]=y;words[v+2]=z
    }
    for(let j=6;j<12;j++){
      let sum=0
      for(let i=0;i<n;i++)vertices[i*12+j]=sum+=data[i+n*j]
    }
    const t=n*12
    let last=0
    for(let i=0;i<m;i++){
      const u=data[t+i]|data[t+m+i]<<8|data[t+2*m+i]<<16|data[t+3*m+i]<<24
      last+=(u>>>1)^-(u&1)
      if(last<0||last>=n)throw new Error('Invalid face index')
      indices[i]=last
    }
  }
  if(extra){
    // Optional pairs of adjacent edges from different patches of an organ.
    // The source builder recorded both endpoints before local smoothing.
    if(!plain)new Uint8Array(out,end).set(new Uint8Array(buffer,end))
    const seams=new Uint32Array(out,end,extra/4)
    if(seams.some(i=>i>=n))throw new Error('Invalid edge pair')
    return {vertices,indices,seams}
  }
  return {vertices,indices}
}
