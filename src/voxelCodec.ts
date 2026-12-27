// Lossless coding of the material/visibility palette in a teaching volume.
// Scan order is unchanged. Most voxels continue one of the three neighbouring
// structures. Contexts distinguish a flat interior from a boundary or corner.
// The bit stream uses a 24-bit arithmetic interval with E1/E2/E3 rescaling.
const half=1<<23,quarter=half>>1,mask=2*half-1
function processGrid(grid:Uint8Array,row:number,plane:number,stream?:Uint8Array){
  const probabilities=new Uint16Array(8192)
  probabilities.fill(2048)
  let low=0,high=mask,underflow=0,offset=0,code=0
  const bytes:number[]=[]
  function emit(bit:number){
    const i=offset++>>3
    bytes[i]=((bytes[i]||0)<<1)|bit
  }
  function read(){
    if(!stream||offset>=stream.length*8)throw Error('Truncated palette stream')
    return stream[offset>>3]>>(7-(offset++&7))&1
  }
  if(stream)for(let i=0;i<24;i++)code=2*code+read()
  function symbol(context:number,value:boolean){
    const p=probabilities[context]
    const split=low+Math.floor((high-low+1)*p/4096)
    const bit=stream?code<split:value
    if(bit)high=split-1
    else low=split
    probabilities[context]=bit?p+((4096-p)>>5):p-(p>>5)
    for(;;){
      let delta=0
      if(high<half||low>=half){
        const b=low>=half?1:0
        delta=b*half
        if(!stream){
          emit(b)
          while(underflow){emit(1-b);underflow--}
        }
      }else if(low>=quarter&&high<3*quarter){
        delta=quarter
        if(!stream)underflow++
      }else break
      low=(low-delta)*2;high=(high-delta)*2+1
      if(stream)code=(code-delta)*2+read()
    }
    return bit
  }
  const words=new DataView(grid.buffer,grid.byteOffset,grid.byteLength)
  for(let i=0;i<grid.length;i++){
    if(!(i&7)&&i>=plane&&i+8<=grid.length){
      const run=grid[i-1]*0x1010101
      const above=words.getUint32(i-row)===run&&words.getUint32(i-row+4)===run
      const prior=words.getUint32(i-plane)===run&&words.getUint32(i-plane+4)===run
      const ctx=7000+4*Math.min(grid[i-1],15)+2*Number(above)+Number(prior)
      if(symbol(ctx,!stream&&words.getUint32(i)===run&&words.getUint32(i+4)===run)){
        if(stream){words.setUint32(i,run);words.setUint32(i+4,run)}
        i+=7
        continue
      }
    }
    const a=grid[i-1]||0,b=grid[i-row]||0,c=grid[i-plane]||0
    const v=grid[i]
    const key=(a===b?1:0)|(a===c?2:0)|(b===c?4:0)|(a===grid[i-2]?8:0)|
      (a===grid[i-row-1]?16:0)|(a===grid[i-plane-1]?32:0)|(b===grid[i-plane-row]?64:0)
    const ctx=key+128*Math.min(a,15)
    if(symbol(ctx,v===a)){grid[i]=a;continue}
    if(a!==b&&symbol(2048+key,v===b)){grid[i]=b;continue}
    if(c!==a&&c!==b&&symbol(2176+key,v===c)){grid[i]=c;continue}
    let node=1
    const base=2304+256*Math.min(a,15)
    for(let j=7;j>=0;j--)node=2*node+Number(symbol(base+node,!!(v&(1<<j))))
    grid[i]=node&255
  }
  if(!stream){
    const bit=low<quarter?0:1
    emit(bit)
    for(let j=0;j<=underflow;j++)emit(1-bit)
    for(let j=0;j<24;j++)emit(0)
    while(offset%8)emit(0)
  }
  return bytes
}
export function packGrid(grid:Uint8Array,row:number,plane:number){
  return Uint8Array.from(processGrid(new Uint8Array(grid),row,plane))
}
export function readGrid(bytes:Uint8Array,grid:Uint8Array,row:number,plane:number){
  processGrid(grid,row,plane,bytes)
}
