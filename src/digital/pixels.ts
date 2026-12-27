// Optical density projected onto two fixed stain directions. Least squares
// with a non-negative constraint (also check projections onto both axes).
const H=[.65,.704,.286],E=[.072,.99,.105]
function dot(a:number[],b:number[]){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
const hh=dot(H,H),ee=dot(E,E),he=dot(H,E),det=hh*ee-he*he
export function separate(r:number,g:number,b:number,white:number){
  const u=Math.log((white+1)/(r+1)),v=Math.log((white+1)/(g+1)),w=Math.log((white+1)/(b+1))
  const a=u*H[0]+v*H[1]+w*H[2],d=u*E[0]+v*E[1]+w*E[2]
  let h=(ee*a-he*d)/det,e=(hh*d-he*a)/det
  if(h<0){h=0;e=d/ee}
  if(e<0){e=0;h=Math.max(0,a/hh)}
  const error=Math.sqrt(Math.max(0,u*u+v*v+w*w-h*a-e*d))
  return {h,e,error,od:(u+v+w)/3}
}

export const targets=[[28,37,17],[56,39,15],[91,35,12],[42,84,18],[76,85,17],[103,91,13]]
export function example(){
  const truth=new Uint8Array(128*128)
  const signal=Float32Array.from(truth,(_,i)=>{
    let best=0
    for(const [x,y,r] of targets){
      const d=Math.hypot(i%128-x,(i>>7)-y)/r
      if(d<=1)truth[i]=1
      best=Math.max(best,Math.max(0,1-.57*d*d))
    }
    return best+.04*Math.sin(i*.543)
  })
  return {signal,truth}
}

export function overlap(a:Uint8Array,b:Uint8Array){
  let size=0,both=0
  for(let i=0;i<a.length;i++){
    size+=Number(!!a[i])+Number(!!b[i])
    if(a[i]&&b[i])both++
  }
  return {dice:size?2*both/size:1,iou:size?both/(size-both):1}
}

// Four-neighbour city-block distance, marker selection and a descending
// priority flood on the distance map. Basins touch, with no discarded pixels.
export function segment(signal:Float32Array,w:number,threshold:number,radius:number,split:boolean){
  const n=signal.length,h=n/w
  const mask=Uint8Array.from(signal,x=>Number(x>=threshold))
  const dist=new Uint16Array(n)
  for(let i=0;i<n;i++)if(mask[i]){
    dist[i]=1+Math.min(i%w?dist[i-1]:0,i>=w?dist[i-w]:0)
  }
  let top=0
  for(let i=n-1;i>=0;i--)if(dist[i]){
    dist[i]=Math.min(dist[i],1+(i%w===w-1?0:dist[i+1]),1+(i>=n-w?0:dist[i+w]))
    top=Math.max(top,dist[i])
  }
  const labels=new Uint32Array(n),delta=[1,-1,w,-w]
  const queues:number[][]=Array.from({length:top+1},()=>[])
  const peaks:number[]=[]
  if(split)for(let i=0;i<n;i++)if(dist[i]){
    if(delta.every(d=>(d===1&&i%w===w-1)||(d===-1&&i%w===0)||(dist[i+d]??0)<=dist[i]))peaks.push(i)
  }
  peaks.sort((a,b)=>dist[b]-dist[a])
  let count=0
  const blocked=new Uint8Array(n)
  if(split)for(const p of peaks){
    if(blocked[p]||dist[p]<2)continue
    labels[p]=++count
    queues[dist[p]].push(p)
    const x=p%w,y=Math.floor(p/w)
    for(let j=Math.max(0,y-radius);j<=Math.min(h-1,y+radius);j++){
      for(let i=Math.max(0,x-radius);i<=Math.min(w-1,x+radius);i++){
        if((i-x)**2+(j-y)**2<=radius**2)blocked[j*w+i]=1
      }
    }
  }
  function fill(level:number){
    const q=queues[level]
    for(let k=0;k<q.length;k++){
      const p=q[k]
      for(const d of delta){
        const t=p+d
        if(!mask[t]||labels[t]||(d===1&&t%w===0)||(d===-1&&p%w===0))continue
        labels[t]=labels[p]
        queues[Math.min(level,dist[t])].push(t)
      }
    }
    q.length=0
  }
  for(let k=top;k>0;k--)fill(k)
  // Components without a seed still count once. In unsplit mode this is
  // also the complete connected-component pass.
  for(let i=0;i<n;i++)if(mask[i]&&!labels[i]){
    labels[i]=++count
    queues[1].push(i)
    fill(1)
  }
  return {count,mask,labels,dist,top}
}

export function coordinates(level:number,turn:boolean,row:number,col:number,x:number,y:number){
  // Pixel centres in a hypothetical DICOM Total Pixel Matrix, mm.
  const px=.0005*2**level
  const u=(col-1)*256+x,v=(row-1)*256+y
  const X=20+px*(turn?-v:u),Y=12+px*(turn?u:v)
  return {X,Y,u,v,px}
}
export function locate(level:number,turn:boolean,X:number,Y:number){
  const px=.0005*2**level
  return [Math.round((turn?Y-12:X-20)/px),Math.round((turn?20-X:Y-12)/px)]
}
