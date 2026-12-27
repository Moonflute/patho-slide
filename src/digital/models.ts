export const sigmoid=(z:number)=>1/(1+Math.exp(-z))
export const trainingRows=[
  [.14,.27,0],[.25,.75,0],[.46,.28,0],[.55,.39,0],[.31,.5,0],[.18,.36,0],[.72,.23,0],
  [.58,.48,1],[.64,.73,1],[.48,.88,1],[.93,.24,1],[.61,.34,1],[.78,.68,1],[.77,.83,1]
]
// Features are centred. The third weight multiplies the constant bias input.
export function learn(w:number[],rate:number){
  let loss=0
  const gradient=[0,0,0]
  const scores=trainingRows.map(([x,y,label])=>{
    const features=[2*x-1,2*y-1,1]
    const logit=features.reduce((s,f,i)=>s+w[i]*f,0),p=sigmoid(logit)
    loss+=(Math.max(logit,0)-logit*label+Math.log1p(Math.exp(-Math.abs(logit))))/trainingRows.length
    features.forEach((v,i)=>{gradient[i]+=v*(p-label)/trainingRows.length})
    return p
  })
  return {loss,scores,gradient,next:w.map((v,i)=>v-rate*gradient[i])}
}
export function softmax(values:number[]){
  const high=Math.max(...values)
  const weights=values.map(x=>Math.exp(x-high)),sum=weights.reduce((s,x)=>s+x,0)
  return weights.map(x=>x/sum)
}
export function tokens(rgb:Uint8ClampedArray){
  const gray=(i:number)=>rgb[i*4+1]/255
  return Array.from({length:16},(_,k)=>{
    let green=0,purple=0,dark=0,dx=0,dy=0
    const start=(k%4+(k>>2)*512)*128
    for(let j=0;j<128;j+=2)for(let i=0;i<128;i+=2){
      const p=start+512*j+i,v=gray(p)
      green+=v;purple+=(rgb[p*4+2]-rgb[p*4])/255;dark+=Number(v<.28)
      dx+=Math.abs(v-gray(p+1));dy+=Math.abs(v-gray(p+512))
    }
    return [green,purple,dark,dx,dy].map(s=>s/4096)
  })
}
export function attention(features:number[][],mode:number,position:boolean){
  const values=features.map(f=>mode===0?f.slice(0,2):f.slice(2))
  const mean=values[0].map((_,i)=>values.reduce((s,v)=>s+v[i],0)/values.length)
  const sd=mean.map((m,i)=>Math.sqrt(values.reduce((s,v)=>s+(v[i]-m)**2,0)/values.length)||1)
  const vectors=values.map((v,k)=>{
    const a=v.map((x,i)=>(x-mean[i])/sd[i])
    if(position)a.push(k%4-1.5,(k>>2)-1.5)
    return a
  })
  return vectors.map(q=>{
    const dot=vectors.map(k=>k.reduce((s,x,i)=>s+x*q[i],0))
    const sim=dot.map((x,i)=>x/((Math.hypot(...vectors[i])*Math.hypot(...q))||1))
    return {sim,weights:softmax(dot.map(x=>x/Math.sqrt(q.length)))}
  })
}

export const patches=[
  [.04,.1,0],[.12,.3,0],[.32,.2,0],[.26,.3,0],
  [.35,.7,1],[.62,1.6,1],[.24,.1,0],[.19,.3,0],
  [.41,.5,0],[.13,.3,0],[.91,1.1,1],[.7,2.2,0],
  [.08,.4,0],[.51,.8,0],[.27,.6,0],[.46,.2,1]
]
export function aggregate(hidden:number[]){
  const active=patches.map((_,i)=>i).filter(i=>!hidden.includes(i))
  if(!active.length)throw Error('No patches selected')
  const weights=softmax(active.map(i=>patches[i][1]))
  const map=patches.map((_,i)=>weights[active.indexOf(i)]??0)
  const parts=patches.map(([v],i)=>v*map[i])
  return {weights:map,parts,score:parts.reduce((s,x)=>s+x,0),mean:active.reduce((s,i)=>s+patches[i][0],0)/active.length,max:Math.max(...active.map(i=>patches[i][0]))}
}

export type Case={id:string;label:number;score:number}
export function evaluate(data:Case[],t:number){
  let tp=0,fp=0,tn=0,fn=0
  for(const {label,score} of data){
    if(score>=t){if(label)tp++;else fp++}
    else if(label)fn++;else tn++
  }
  const recall=tp/(tp+fn),fpr=fp/(fp+tn),ppv=tp/(tp+fp)
  return {tp,fp,tn,fn,recall,fpr,ppv,specificity:1-fpr,accuracy:(tp+tn)/data.length}
}
export function curve(data:Case[]){
  const levels=[...new Set(data.map(x=>x.score))].sort((a,b)=>b-a)
  const points=[Infinity,...levels].map(t=>evaluate(data,t))
  let auc=0,ap=0
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i]
    auc+=(b.fpr-a.fpr)*(b.recall+a.recall)/2
    ap+=b.ppv*(b.recall-a.recall)
  }
  return {points,auc,ap}
}

// Synthetic patients. Each has a morphology signal, a patient-specific
// texture feature and two nearby patches. No diagnostic model or WSI input.
function patient(i:number,site:string,patch:number){
  const label=Number(i%5===0||i%7===0)
  const x=.27+.41*label+.29*Math.sin(53*i+.71)+(site==='B'?.25:0)
  const y=.5+.48*Math.sin(19*i+.37)+patch*.002
  return {id:site+i,label,x,y}
}
export function cohort(mode:number){
  const test=Array.from({length:60},(_,i)=>patient(i,mode===2?'B':'A',1))
  const train=Array.from({length:100},(_,i)=>patient(i+(mode===0?0:60),'A',0))
  const ids=new Set(train.map(t=>t.id))
  const data=test.map(({x,y,id,label})=>{
    const neighbours=train.map(t=>({d:Math.hypot(x-t.x,y-t.y),label:t.label})).sort((a,b)=>a.d-b.d).slice(0,7)
    const weights=neighbours.map(t=>1/(.005+t.d))
    const score=neighbours.reduce((s,t,i)=>s+t.label*weights[i],0)/weights.reduce((a,b)=>a+b,0)
    return {id,label,score}
  })
  return {overlap:data.filter(t=>ids.has(t.id)).length,data}
}
export function interval(rate:number,n:number){
  const z=1.96,d=1+z*z/n,mid=rate+z*z/(2*n),half=z*Math.sqrt(rate*(1-rate)/n+z*z/(4*n*n))
  return [rate===0?0:(mid-half)/d,rate===1?1:(mid+half)/d]
}
