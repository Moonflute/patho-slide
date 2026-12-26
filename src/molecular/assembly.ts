import {plus,times,type Ball,type Rod,type Shapes,type Vec} from './model.ts'

export type OutlineName='ras'|'rasG'|'raf'|'mek'|'erk'|'egfr'|'egfrK'|'her'|'kit'|'kitK'|'vhl'|'ub'|'ctn'|'p53'|'ar'|'are'|'idh'|'bcr'|'abl'
export type OutlineTable=Record<OutlineName,number[][]>
type Module=OutlineName|'chr9'|'chr22'|'der9'|'der22'|'bilayer'|'nuclear'|'strand'|'tm'|'core'|'mark'|'metabolite'|'transcript'|'switch'|'linker'|'ligand'
type Template={points:number[][];links:Rod[]}
type Materials=Record<Module,Template>
export type Instance={
  id:Module
  at:Vec
  matrix:number[]
  size:number
  palette:number[]
  // Optional relative movements in world units (one offset per subunit)
  offsets?:(Vec|null)[]
}
export type Assemblage=Shapes&{instances:Instance[]}

function canvas(){
  const points:number[][]=[],links:Rod[]=[]
  function bead(p:Vec,r:number,tone:number,shade=1){
    points.push([...p,r,shade,tone])
    return points.length-1
  }
  function bond(a:number,b:number,r:number){links.push({a,b,r})}
  return {points,links,bead,bond}
}

function membrane(nuclear:boolean){
  const {points,links,bead,bond}=canvas()
  const n=nuclear?26:24
  // Head groups and aliphatic tails on both leaflets. A longitudinal
  // cutaway and a pore leave room to follow the labelled signal.
  for(let i=-n;i<=n;i++)for(let k=-4;k<=1;k++){
    const x=i*.372+(k%2)*.089,z=k*.385
    const dist=Math.hypot(x,z)
    if(nuclear&&dist<1.34)continue
    const h=nuclear?-.006*x*x-.01*z*z:.08*Math.sin(x+z*.25)+.003*x*x
    const shade=.8+.1*Math.sin(i*15+k*38)
    for(const dir of [-1,1]){
      const y=h+dir*(nuclear?.245:.351)
      const head=bead([x,y,z],nuclear?.148:.174,0,shade)
      for(const s of [-1,1]){
        const tip=bead([x+s*.079,h+dir*.046,z+s*.018],.061,1,.7)
        bond(head,tip,.058)
      }
    }
  }
  if(nuclear)for(let i=0;i<12;i++){
    const a=i*Math.PI/6,c=Math.cos(a),s=Math.sin(a)
    for(const side of [-1,1]){
      const u=bead([1.34*c,.24*side,1.34*s],.25,2)
      const v=bead([1.08*c,.4*side,1.08*s],.246,2)
      bond(u,v,.204)
    }
  }
  return {points,links}
}
function dna(){
  const {points,links,bead,bond}=canvas()
  let first=-1,second=-1
  for(let i=-23;i<=23;i++){
    const x=i*.225,a=i*Math.PI/5.25
    const end=(t:number)=>[x,Math.cos(t)*.655,Math.sin(t)*.655] as Vec
    const p=end(a),q=end(a+Math.PI*1.13)
    const left=bead(p,.147,0),right=bead(q,.147,1)
    if(first>=0){bond(first,left,.113);bond(second,right,.113)}
    first=left;second=right
    const u=bead(plus(times(p,.64),times(q,.36)),.084,i%3===0?3:2)
    const v=bead(plus(times(p,.36),times(q,.64)),.084,i%3===0?2:3)
    bond(left,u,.074);bond(u,v,.074);bond(v,right,.074)
  }
  return {points,links}
}
// Four stacked seven-membered rings illustrate the 20S proteasome core.
// No ATPase cap or detailed subunit structure is inferred.
function barrel(){
  const {points,links,bead,bond}=canvas()
  for(let i=0;i<4;i++)for(let k=0;k<7;k++){
    const a=k*2*Math.PI/7+i*.13
    const p:Vec=[Math.cos(a)*.56,i*.42-.63,Math.sin(a)*.56]
    const q=bead(p,.28,i===1||i===2?0:1)
    if(i>0)bond(q-7,q,.176)
  }
  return {points,links}
}
// Schematic chromosome positions. The distal q-arm colours track the origin
// of the segment. The light/dark turns are texture, not cytogenetic bands.
function chromosome(nine:boolean,derivative:boolean):Template{
  const {points,links,bead,bond}=canvas()
  const p=nine?1.39:.41,breakpoint=nine?1.91:.44
  const q=breakpoint+(nine!==derivative?.33:1.44)
  const steps=Math.round((p+q)*13)
  for(const side of [-1,1]){
    for(let i=0;i<=steps;i++){
      const d=i*(p+q)/steps-p
      const width=.145+.105*(1-Math.exp(-12*d*d))
      const angle=d*1.5
      const shift=side*(width+.045)+.05*Math.sin(2*d)
      const x=shift*Math.cos(angle*.35),z=shift*Math.sin(angle*.35)
      const tone=Number(nine)+2*Number(derivative&&d>=breakpoint)
      const k=bead([x,-d,z],width*(1+.033*Math.sin(11*d)),tone,.87+.1*Math.sin(14*d))
      if(i)bond(k-1,k,width*.88)
    }
  }
  return {points,links}
}

function motifs(){
  const tm=canvas(),transcript=canvas(),sw=canvas(),linker=canvas(),ligand=canvas()
  for(let i=0;i<=26;i++){
    const angle=i*Math.PI/2.7
    const q=tm.bead([Math.cos(angle)*.101,i*.06-.78,Math.sin(angle)*.101],.127,0)
    if(i)tm.bond(q-1,q,.08)
  }
  for(let i=0;i<=24;i++){
    const q=transcript.bead([i*.099,.18*Math.sin(i*.51)+i*.016,.1*Math.cos(i*.38)],.093,i%5===0?1:0)
    if(i)transcript.bond(q-1,q,.075)
  }
  for(let i=0;i<=10;i++){
    const q=linker.bead([i*.093-.465,.03*Math.cos(i*.61),.01*Math.sin(i*.54)],.075,0)
    if(i)linker.bond(q-1,q,.058)
  }
  for(let i=0;i<31;i++){
    const a=i*2.4,r=.25*Math.sqrt(1-((i-15)/16)**2)
    ligand.bead([Math.cos(a)*r,(i-15)*.031,Math.sin(a)*r],.189,i%4===0?1:0)
    sw.bead([Math.sin(i*.34),.217*Math.cos(i*.18),.24*Math.sin(i*.41)],.23,0)
  }
  return {tm,transcript,switch:sw,linker,ligand}
}

export function materials(table:OutlineTable):Materials{
  const simple=motifs()
  const mark:Template={points:[[0,0,0,1,1,0]],links:[]}
  const metabolite:Template={points:[
    [-.21,0,0,.21,1,0],[.01,.12,.05,.235,1,0],[.21,-.04,.03,.216,1,0],
    [.35,.12,.04,.16,1,1],[-.33,.1,.06,.164,1,1],[0,-.09,.14,.157,1,1],
  ],links:[]}
  const components:Partial<Materials>={chr9:chromosome(true,false),chr22:chromosome(false,false),
    der9:chromosome(true,true),der22:chromosome(false,true),core:barrel(),bilayer:membrane(false),nuclear:membrane(true),strand:dna(),...simple,mark,metabolite}
  for(const [id,points] of Object.entries(table)){
    components[id as OutlineName]={points:points.map(([x,y,z,r,s,t])=>[x/1000,y/1000,z/1000,r/1000,s/100,t]),links:[]}
  }
  return components as Materials
}
export function assemble(scene:Assemblage,collection:Materials,pool?:Shapes):Shapes{
  const balls:Ball[]=[],rods:Rod[]=[]
  const storage=pool??{balls,rods}
  for(const part of scene.instances){
    const {points,links}=collection[part.id],start=balls.length
    if(part.size<=.005)continue
    const m=part.matrix,q=part.size
    for(let i=0;i<points.length;i++){
      const p=points[i],x=p[0],y=p[1],z=p[2],group=p[5],color=part.palette[group]
      if(!color)continue
      const shift=part.offsets?.[group]
      const j=balls.length
      const bead=storage.balls[j]??{id:j,xyz:[0,0,0],r:0,color,shade:p[4]}
      bead.xyz[0]=part.at[0]+q*(m[0]*x+m[1]*y+m[2]*z)+(shift?.[0]??0)
      bead.xyz[1]=part.at[1]+q*(m[3]*x+m[4]*y+m[5]*z)+(shift?.[1]??0)
      bead.xyz[2]=part.at[2]+q*(m[6]*x+m[7]*y+m[8]*z)+(shift?.[2]??0)
      bead.color=color;bead.shade=p[4];bead.r=p[3]*q
      if(pool)storage.balls[j]=bead
      balls.push(bead)
    }
    for(const {a,b,r} of links){
      const rod=storage.rods[rods.length]??{a,b,r}
      rod.a=a+start;rod.b=b+start;rod.r=r*part.size
      if(pool)storage.rods[rods.length]=rod
      rods.push(rod)
    }
  }
  return {balls,rods}
}
