// Compare both decodes to the same uncompressed, full-resolution RGB input.
// Luminance SSIM uses disjoint 8 × 8 windows, C1=(.01*255)², C2=(.03*255)².
// The dark and edge masks are derived only from the input, before either codec.
export function auditPixels(original,decoded,width,height){
  const pixels=width*height
  if(original.length!==pixels*3||decoded.length!==original.length)throw Error('RGB input size')
  const error=[0,0,0],bias=[0,0,0],tail=new Uint32Array(256)
  let dark=0,line=0,shade=0,edge=0,y2=0,windows=0,ssim=0
  const c1=6.5025,c2=58.5225
  for(let top=0;top<height;top+=8)for(let left=0;left<width;left+=8){
    let n=0,a=0,b=0,aa=0,bb=0,ab=0
    for(let y=top;y<Math.min(height,top+8);y++)for(let x=left;x<Math.min(width,left+8);x++){
      const i=(y*width+x)*3
      const r=original[i],g=original[i+1],v=original[i+2]
      const dr=r-decoded[i],dg=g-decoded[i+1],db=v-decoded[i+2]
      const e=dr*dr+dg*dg+db*db
      error[0]+=dr*dr;error[1]+=dg*dg;error[2]+=db*db
      bias[0]+=dr;bias[1]+=dg;bias[2]+=db
      tail[Math.abs(dr)]++;tail[Math.abs(dg)]++;tail[Math.abs(db)]++
      const lum=.299*r+.587*g+.114*v
      const dif=.299*dr+.587*dg+.114*db
      const out=lum-dif
      n++;a+=lum;b+=out;aa+=lum*lum;bb+=out*out;ab+=lum*out
      y2+=dif*dif
      if(r+g+v<560){dark+=e;shade++}
      if(x&&y&&Math.abs(g-original[i-2])+Math.abs(g-original[i+1-width*3])>=22){line+=e;edge++}
    }
    a/=n;b/=n
    ssim+=((2*a*b+c1)*(2*(ab/n-a*b)+c2))/((a*a+b*b+c1)*(aa/n-a*a+bb/n-b*b+c2))
    windows++
  }
  let limit=0,count=tail[0]
  while(count<pixels*3*.99)count+=tail[++limit]
  const sn=(e,n)=>n===0?null:e===0?120:+(10*Math.log10(65025*n/e)).toFixed(5)
  return {rgb:sn(error[0]+error[1]+error[2],3*pixels),dark:sn(dark,3*shade),edge:sn(line,3*edge),
    luma:sn(y2,pixels),ch:error.map(e=>sn(e,pixels)),bias:bias.map(v=>+(v/pixels).toFixed(5)),
    p99:limit,ssim:+(ssim/windows).toFixed(8)}
}
export function prefer(current,candidate){
  return candidate.rgb>=current.rgb+.35&&candidate.luma>=current.luma+.05&&
    candidate.ssim>=current.ssim&&candidate.p99<=current.p99&&
    candidate.ch.every((v,i)=>v>=current.ch[i]+.1)&&
    candidate.bias.every(v=>Math.abs(v)<=.45)&&
    ['dark','edge'].every(k=>current[k]===null||candidate[k]>=current[k]+.1)
}
