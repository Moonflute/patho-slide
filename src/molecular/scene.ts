import {identity,rotate,clamp,lens,type Pose} from './camera.ts'
import {plus,times,diff,type Vec} from './model.ts'
import type {Assemblage,Instance} from './assembly.ts'
import type {Pathway} from './pathways.ts'

export type Marker={at:Vec;r:number;title:string;note:string;bright:boolean;dy:number;dx:number}
type Arrow={from:Vec;to:Vec;fraction:number}
export type Diagram=Assemblage&{
  labels:Marker[]
  arrows:Arrow[]
  time:number
  variant:boolean
  id:Pathway
}
const teal=0x59ccc9,aqua=0x70cfe1,gold=0xffbd64,blue=0x81aafa,magenta=0xe8a0cb,phosphate=0xffdf71
const faint=0x607b8e,muted=0x829eae,ink=0x385164,mint=0x96dbb2
const membrane=[0x7996ac,0xad957d,0xb6a393]
const chromatin=[0x75abc8,0xcc93bf,0x8a9bda,0xc4ad83]
const off=[0x456279,0x74596f,0x5c6f98,0x756a5c]
const ease=(t:number)=>{const u=clamp(t,0,1);return u*u*(3-2*u)}
const mix=(a:Vec,b:Vec,t:number)=>plus(a,times(diff(b,a),t))
const toward=(p:Vec,q:Vec,d:number)=>mix(p,q,d/Math.max(.01,Math.hypot(...diff(q,p))))
const tint=(a:number,b:number,t:number)=>{
  let c=0
  for(const s of [0,8,16])c|=Math.round(((a>>s)&255)*(1-t)+((b>>s)&255)*t)<<s
  return c
}
function diagram(id:Pathway,time:number,variant:boolean){
  const scene:Diagram={instances:[],balls:[],rods:[],labels:[],arrows:[],time,variant,id}
  function add(name:Instance['id'],at:Vec,size:number,palette:number|number[],yaw=0,pitch=0,roll=0,offsets?:Instance['offsets']){
    if(size<=.005)return
    scene.instances.push({id:name,at,size,palette:Array.isArray(palette)?palette:[palette],matrix:rotate(identity(),yaw,pitch,roll),offsets})
  }
  function label(at:Vec,r:number,title:string,note:string,bright=false,dy=-1,dx=0){
    const n=scene.labels.length
    scene.labels.push({at,r,title,note,bright,dy,dx})
    scene.balls.push({id:n,xyz:at,r:Math.max(.55,r),color:0,shade:1})
  }
  function dot(at:Vec,r:number,color=phosphate){add('mark',at,r,color)}
  function arrow(from:Vec,to:Vec,fraction:number,start=.99,end=.99){
    const len=Math.hypot(...diff(from,to))
    if(len<start+end+.42||fraction<.01)return
    scene.arrows.push({from:toward(from,to,start),to:toward(to,from,end),fraction:ease(fraction)})
  }
  function shell(y:number,cyto=false){
    add(cyto?'bilayer':'nuclear',[0,y,-.65],1,membrane)
  }
  function dna(at:Vec,active:boolean,size=1,roll=.05){
    add('strand',at,size,active?chromatin:off,0,.14,roll)
  }
  function rna(at:Vec,fraction:number){
    if(fraction<=.03)return
    add('transcript',at,fraction,[mint,phosphate],0,0,.27)
  }
  return {scene,t:time,v:variant,add,label,dot,arrow,shell,dna,rna}
}
type Stage=ReturnType<typeof diagram>
function kinaseChain(s:Stage,activity:number,pt:number,effector:boolean){
  const {add,label,dot,arrow,t}=s
  const fade=(c:number,f:number)=>tint(muted,c,f)
  const activation=ease((t-(s.scene.id==='braf'?.52:.95))*2.8)*activity
  const me=ease((t-1.28)*2.7)*activity,er=ease((t-1.68)*2.6)*activity
  const recruited=s.scene.id==='ras'||s.scene.id==='braf'
  const raf:Vec=recruited?[-2.7,.05+.74*activation,.11]:[-1.16,-.48+.2*activation,.1]
  const mek:Vec=recruited?[.96,-.91,.3]:[1.85,-1.34,.3]
  const erk=mix(mix([5.13,-1.84,.08],[0,-2.56,-.55],ease((t-2.04)*2.38)*er),
    [.05,-5.2,.15],ease((t-2.44)*2)*er)
  add('raf',raf,1.35,fade(teal,activation),.33*t,.18,-.74+.13*activation)
  add('mek',mek,1.37,fade(blue,me),.43,-.25*t,-.1)
  add('erk',erk,1.29,fade(mint,er),-.52*t,.13,.14)
  if(me>.01)dot(plus(mek,[.43,.62,.54]),.19*me)
  if(er>.01)dot(plus(erk,[.54,.27,.53]),.19*er)
  label(raf,1.08,s.scene.id==='braf'?'BRAF':'RAF','RAS와 MEK 사이의 세린·트레오닌 키나아제입니다.',activation>.58,-1)
  label(mek,1.01,'MEK','RAF가 인산화하며, 활성 MEK는 ERK를 인산화합니다.',me>.55,-1)
  label(erk,1.04,'ERK','인산화된 ERK 일부가 핵으로 이동해 전사인자를 조절합니다.',er>.55,erk[1]<-3.5?-1:1,1)
  arrow(raf,mek,me,1.14,1)
  if(erk[1]>-3)arrow(mek,erk,er,1,1.13)
  if(erk[1]>-2.7&&effector&&er>.7)arrow(erk,[0,-4.6,0],pt,1.25,.38)
  return {raf,mek,erk}
}
function cascade(s:Stage){
  const {scene:{id},v,t,add,label,arrow,shell,dna,rna}=s
  const direct=id==='ras'||id==='braf'
  const reception=ease((t-.12)/.85),late=ease((t-2.05)*1.18)
  const pulse=1-late
  const driven=id==='her'||id==='braf'?Number(v):v?1:pulse
  const activity=reception*driven
  shell(direct?4.58:2.83,true)
  shell(-3.64)
  dna([-4.16,-5.64,-.52],activity*late>.46,.68)
  if(late>.1){
    add('ligand',[-1.95,-5.27,.03],1.16*late,[blue,teal],-.2,.17,.91)
    rna([-5.1,-5.56,.25],activity*late)
    if(activity*late>.48)label([-1.95,-5.27,.03],.67,'전사인자','ERK가 핵 안의 여러 표적 단백질에 작용하여 전사를 조절합니다.',true,-1,-1)
  }
  const {raf}=kinaseChain(s,activity,ease((t-1.72)*2.4),v)
  if(direct){
    const p:Vec=[-5.63,2.45,.09]
    const ras=id==='ras'?activity:0
    const rasKey=ras>.48?'rasG':'ras'
    add(rasKey,p,1.61,tint(teal,gold,ras),.6*t,.23,ras*.2)
    add('tm',[-5.63,3.99,0],.71,muted)
    const nucleotide=plus(p,[.73,-.22,.99])
    add('metabolite',nucleotide,1.17,[ras>.48?phosphate:blue,magenta],t*.2,.45)
    label(p,1.54,ras>.48?'KRAS · GTP':'KRAS · GDP','세포막 안쪽의 작은 GTPase로, 결합한 뉴클레오타이드에 따라 효과기와의 친화도가 달라집니다.',ras>.48,-1,-1)
    if(id==='ras'){
      if(ras>.26)arrow(p,raf,ras,1.43,1.21)
      if(t<1.5){
        const f=ease(t)*ease((1.48-t)*2)
        add('switch',mix([-.2,2.8,.2],[-3.43,2.46,.23],f),.99,[aqua],.32,.1,.32)
        label(mix([-.2,2.8,.2],[-3.43,2.46,.23],f),1,'교환 인자','SOS 같은 GEF는 GDP 방출과 GTP 결합을 돕습니다.',f>.48,-1,1)
      }
      if(t>2&&!v){
        const q:Vec=[-3.4,2.99,.27]
        add('ligand',q,1.27*late,[aqua,teal])
        if(late>.45)label(q,.89,'GAP','RAS의 GTP 가수분해를 촉진합니다.',true,-1,1)
      }
    }
  }else receptor(s,activity,raf)
}

function receptor(s:Stage,activity:number,raf:Vec){
  const {add,label,arrow,scene:{id},t,v,dot}=s
  const ch=id==='egfr'?'EGFR':id==='kit'?'KIT':'HER2'
  const her=id==='her'
  const act=ease((t-1.02)*2.76)*activity
  const cx=-5.41,gap=.97*(1-activity)+.29
  const tm=[cx-gap,cx+gap]
  if(her){
    for(const [i,x] of tm.entries())add('her',[x+.22,4.83,i?.48:-.61],1.75,teal,i?.12:-.12,.04,i?-.17:.25)
    if(v){
      for(const x of [-8.12,.23,2.53,4.99,7.2]){
        add('her',[x+.27,4.78,-.15],1.72,teal,.29+.55*Math.sin(x),.11,.08*Math.cos(x))
        add('tm',[x,2.81,0],1.14,aqua)
        add('ligand',[x,1.61,.04],1.31,[teal,aqua],x*.33)
      }
    }
  }else{
    const kit=id==='kit'
    // The extracellular and kinase domains come from different crystals.
    // Positions between domains, as well as their movement, are schematic.
    const hasLigand=!v
    const offset=kit?.09:.00
    const ligandY=kit?1.23:1.00
    const travel=hasLigand?(1-activity)*.73:0
    const palette=[teal,aqua,hasLigand?gold:0,hasLigand?gold:0]
    const d=gap-offset
    add(kit?'kit':'egfr',[cx,4.89,0],1.79,palette,0,0,0,[
      [-d,0,0],[d,0,0],[kit?0:-d,travel,0],[kit?0:d,travel,0],
    ])
    if(hasLigand)label([cx+(kit?.48:gap+1.21),4.8+ligandY+travel,0],.58,kit?'SCF':'EGF',
      kit?'줄기세포인자는 KIT의 세포외부에 결합합니다.':'세포외부 리간드와 세포 내 키나아제 영역을 구분하세요.',activity>.38,-1,1)
  }
  for(const [i,x] of tm.entries()){
    add('tm',[x,2.84,.05],1.12,i?aqua:teal)
    const k:Vec=[x+(i?.41:-.41),1.36,.13]
    const color=tint(i?aqua:teal,gold,act)
    if(her)add('ligand',k,1.36,[color,teal],t*.3)
    else add(id==='kit'?'kitK':'egfrK',k,.92,color,(i?1:-1)*.2*t,-.05,i?.55:-.55)
    if(act>.01)dot(plus(k,[i?.24:-.24,-.5,.38]),.164*act)
  }
  const ras:Vec=[-2.58,1.09,.72]
  add('tm',[-2.58,1.92,.64],.65,muted)
  const ready=ease((t-1.19)*2.9)*activity
  add(ready>.51?'rasG':'ras',ras,1.12,tint(muted,gold,ready),t*.21,.09)
  label([cx-gap,4.91,.4],1.42,ch,'세포막을 가로지르는 수용체입니다. 세포외 부분과 세포 안의 키나아제가 구별됩니다.',activity>.48,-1,-1)
  label(ras,1,'RAS','어댑터와 교환 인자를 거쳐 RAS가 활성화됩니다. 중간 단계는 생략했습니다.',ready>.5,1,-1)
  if(ready>.1)arrow(ras,raf,ready,1,1.09)
}
function degradation(s:Stage){
  const {add,label,shell,dna,t,v,scene:{id},rna}=s
  const wnt=id==='wnt'
  const bind=ease(t),move=ease(t-1),late=ease(t-2)
  const entrance=ease((t-1.18)*1.85),exit=ease((t-1.72)*2)
  const destination:Vec=[.6,-4.1,.4]
  const start:Vec=[-5.97,3.88,.52]
  const target=(!v?mix(mix(start,[-2.2,2.47,.43],bind),[3.21,2.16,.25],ease((t-1.18)*1.58)):
    mix(mix(mix(start,[-1.54,1.92,.6],bind),[0,-.95,-.45],entrance),destination,exit))
  const f=v?1:1-ease((t-1.58)*2.4)
  if(!v){
    const receptor:Vec=[4.2,2.24,.09]
    add('core',receptor,1.72,[blue,muted],.1,.35,1.2)
    label(receptor,1.52,'프로테아솜','단백질을 분해하는 복합체의 중심부를 도식화했습니다. 유비퀴틴의 회수 과정은 생략했습니다.',move>.4,-1,1)
    if(t>1.08&&t<1.61)s.arrow(target,receptor,move*2,1.36,1.63)
    if(move>.72)for(let i=0;i<3;i++)add('linker',[6.48+i*.38,1.63+i*.63,.13],.58,[teal],0,0,.48*i)
  }
  shell(-1)
  dna([0,-5,-.5],late>.43&&v,1.12)
  const ctl:Vec=[-3.81,1.94,-.22]
  const second=wnt?'TCF':'HIF-β'
  if(wnt){
    // The APC/Axin machinery is an abstract scaffold here, not a predicted
    // full-length fold. TCF is represented by the fragment visible in 1JPW.
    if(!v)add('switch',ctl,1.56,[aqua],.05,.45,.38)
    add('switch',[-4.48,1.55,-.51],1.23,[muted],.24,.33,-.63)
    add('ligand',[-5.44,2.32,-.39],1.13,[blue,aqua])
    label(ctl,1.45,v?'APC 기능 소실':'APC · AXIN','분해 복합체의 여러 구성 요소 중 일부만 도식으로 표시합니다.',!v&&bind>.4,1,-1)
  }else{
    add('vhl',ctl,1.74,[v?0:aqua,blue,0],-.5,.1)
    label(ctl,1.4,v?'pVHL 기능 소실':'pVHL 복합체','수산화된 HIF-α를 인식하는 E3 유비퀴틴 연결 효소 복합체의 일부입니다.',!v&&bind>.5,1,-1)
  }
  if(f>.002){
    const onDNA=v&&exit>.58
    if(wnt)add('ctn',target,1.84*f,[teal,onDNA?gold:0],.28*t,.2,-.91)
    else{
      add('switch',target,1.26*f,[teal],t*.21,-.16,-.4)
      add('metabolite',plus(target,[.53,-.22,.36]),.56*f,[phosphate,phosphate])
    }
    label(target,1.38,wnt?'β-catenin':'HIF-α · OH',
      wnt?'세포 접합부 기능 외에 핵으로 이동해 TCF/LEF와 함께 전사를 조절합니다.':'산소가 충분한 조건의 수산화된 HIF-α입니다. 전체 단백질은 단순화했습니다.',
      true,-1,target[0]<-3?-1:1)
  }
  const ub=ease((t-.81)*1.7)*(1-ease((t-1.55)*2))
  if(!v&&ub>.02){
    for(let i=0;i<3;i++)add('ub',plus(target,[.76+i*.52,.56+i*.43,.29]),.61*ub,[gold],i*.51)
    if(ub>.38)label(plus(target,[1.69,1.23,.31]),.82,'유비퀴틴','단백질 분해 표지의 예입니다. 사슬의 길이와 연결 위치는 모식적입니다.',true,-1,1)
  }
  if(!wnt||!v||exit<.58){
    const q=mix([3.92,-3.52,.21],[1.87,-4.22,.36],v?exit:0)
    add('switch',q,.96,[gold],-.27,.6,.92)
    label(q,.85,second,wnt?'TCF/LEF는 DNA에 결합해 표적 유전자 발현을 조절합니다.':'HIF-α와 이합체를 이루는 전사인자입니다.',v&&late>.2,-1,1)
  }else label([1.46,-4.32,.92],.71,second,'β-catenin과 결합한 TCF 펩타이드에 주목하세요.',true,1,1)
  if(v){
    rna([3.9,-4.53,0],late)
    if(late>.3)label([5.2,-3.93,.23],.83,'전사 증가','전사된 RNA를 모식적으로 표시합니다.',true,-1,1)
  }
}

function nucleus(s:Stage){
  const {scene:{id},add,arrow,label,rna,dna,shell,dot,t,v}=s
  const bind=ease(t),active=ease(t-1),late=ease(t-2)
  if(id==='p53'){
    shell(5.31)
    add('strand',[3.24,2.4,-.17],.29,off,-.33,-.22,.17)
    add('strand',[6.41,2.98,.07],.26,off,.23,.11,-.14)
    label([4.93,2.66,0],.57,'DNA 손상','상위 손상 반응과 p53 안정화의 출발점을 가정합니다.',t<1.5,-1,1)
    const p=mix([-2.7,1.32,.1],v?[-1.9,.93,.2]:[0,-2.02,.36],active)
    // Only the DNA-bound core domains come from 2AC0. Their translations
    // and the appearance of the surrounding DNA are conceptual.
    const atDNA=!v&&active>.52
    if(!atDNA)dna([0,-3.68,0],false,1.36)
    else{
      dna([-5.24,-3.08,-.11],true,.53,.07)
      dna([5.24,-3.08,.03],true,.58,-.075)
    }
    add('p53',p,2.18+bind*1.31,[tint(faint,teal,bind),tint(ink,aqua,bind),atDNA?gold:0],0,.04)
    label(p,2.43,'p53','표적 DNA를 인식하는 핵심 도메인 네 개를 단순화했습니다. 사량체 형성부 등은 생략했습니다.',bind>.48,-1,-1)
    label([3.82,-3.37,.16],1.35,'표적 DNA','전사 조절 부위를 모식적으로 나타냈습니다. 실제 CDKN1A 염기서열을 그린 그림이 아닙니다.',atDNA,1,1)
    if(!v){
      rna([3.27,-2.31,.18],late)
      if(late>.36)label([4.8,-1.82,.1],.89,'CDKN1A 전사','p21 유도를 통해 세포주기 정지에 기여할 수 있습니다.',true,-1,1)
    }
    return
  }
  shell(-1.23)
  if(id==='ar'){
    const enter=ease((t-1)*1.28)
    const ar:Vec=[-3.04,2.83,.09]
    const pos=v?mix(mix(ar,[0,.1,-.65],ease((t-1)*2)),[0,-3.51,.05],ease((t-1.54)*2)):ar
    const hormone=mix([-6.71,4.73,.18],plus(pos,[.47,.34,1.1]),bind)
    const on=v&&active>.81
    if(!on)dna([.11,-4.85,.02],false,1.27)
    else{
      dna([-4.17,-4.68,-.1],true,.51)
      dna([4.17,-4.6,-.1],true,.56)
    }
    if(!on)add('ar',pos,1.88,[teal,0],.44,-.2)
    else{
      add('are',[0,-4.04,0],2.33,[teal,aqua,gold])
      add('ar',[-1.09,-2.76,.14],.97,[teal,magenta],-.27,.05)
      add('ar',[1.13,-2.76,.15],.97,[aqua,magenta],.11,.04)
    }
    label(pos,1.54,on?'AR · ARE':'AR','리간드 결합부와 DNA 결합부의 실험 구조를 따로 단순화했습니다. 두 도메인의 연결은 모식적입니다.',v&&bind>.49,-1,-1)
    if(v){
      add('metabolite',hormone,.95-enter*.51,[gold,phosphate],.53,.05)
      if(!on)label(hormone,.65,'DHT','안드로겐 수용체의 리간드입니다.',true,-1,1)
      if(enter>.22&&!on)arrow(pos,[0,-4.56,0],enter,1.4,.91)
      rna([2.12,-4.11,.28],late)
      if(late>.54)label([3.1,-3.81,.2],.78,'전사 조절','공동조절 인자와 염색질 상태도 전사에 영향을 줍니다.',true,-1,1)
    }
  }else{
    const idh:Vec=[-2.6,2.31,.24]
    add('idh',idh,2.37,[v?teal:aqua,blue],-.19+t*.09,.34,1.37)
    label(idh,1.91,'IDH1','3INM의 소단위 윤곽으로 효소를 표시합니다. 정상·변이에 따른 실제 구조 변화는 전체 구조로 추정할 수 없습니다.',true,-1)
    if(bind<.99){
      const substrate=mix([-6.7,3.6,.6],[-2.51,2.44,.43],bind)
      add('metabolite',substrate,1.52,[mint,aqua],-.34,.22)
      label(substrate,.68,v?'α-KG':'이소시트르산','해당 반응의 기질을 단순화했습니다.',true,1,-1)
    }
    const product=mix([.3,2.04,.37],[4.7,2.64,.08],active)
    const partner:Vec=[-4.15,.84,.72]
    add('metabolite',partner,.94,[magenta,blue],.54,-.25)
    label(partner,.7,bind>.65?(v?'NADP⁺':'NADPH'):(v?'NADPH':'NADP⁺'),'산화·환원에 필요한 보조인자입니다. 기질과 반대 방향으로 산화 상태가 바뀝니다.',t>.5,1,-1)
    const count=v?5:1
    for(let i=0;i<count;i++){
      const p=plus(product,[1.13*Math.cos(i*1.5),1.2*Math.sin(i*1.5),Math.sin(i)*.9])
      add('metabolite',p,1.31*bind*(i?active:1),[v?gold:mint,v?magenta:blue],i*.62,-.35)
    }
    if(bind>.53){
      label(plus(product,[.9,0,0]),1.32,v?'D-2-HG':'α-KG',v?'일부 α-KG 의존성 효소의 작용을 방해할 수 있습니다.':'다양한 산소화효소가 사용하는 보조 기질입니다.',true,-1,1)
      arrow(idh,product,bind,1.75,.53)
    }
    const enzyme:Vec=[-.24,-3.52,.57]
    add('ligand',enzyme,1.56,v?[faint,muted]:[aqua,teal],-.16,0,.92)
    label(enzyme,1,'탈메틸화 관련 효소','예시로 TET 계열을 생각해 보세요. DNA 메틸화 표지의 산화를 촉매합니다.',!v&&active>.51,-1,-1)
    dna([0,-5.24,.01],true,1.36)
    for(let i=-6;i<=6;i++){
      const ratio=i%3===0?1:(v?late:1-late)
      dot([i*.96,-4.45+i*.05,.54],.205*ratio,phosphate)
    }
    if(late>.4)label([4.56,-4.08,.75],.83,'메틸화 표지','점의 수는 상대적 경향을 나타냅니다. 특정 유전자의 메틸화 수치를 뜻하지 않습니다.',v,-1,1)
  }
}
function fusion(s:Stage){
  const {add,label,arrow,dot,shell,v,t,dna,rna}=s
  const expression=ease((t-.16)*1.25)
  const signal=v?ease((t-1.08)*1.7):0
  const mapk=v?ease((t-1.5)*1.56):0
  const enter=v?ease((t-2.04)*1.32):0
  const response=v?ease((t-2.59)*2.42):0
  shell(5.85,true)
  shell(-1.12)
  const nine:Vec=[-5.74,-3.41,0],ph:Vec=[-2.69,-4.11,.2]
  const bands=[gold,blue,blue,gold]
  add(v?'der9':'chr9',nine,1,bands,.22+.21*t,-.12,-.08)
  add(v?'der22':'chr22',ph,1.29,bands,-.34-.2*t,.09,.04)
  label(nine,.8,v?'der(9)':'9 · ABL1','9q34에 ABL1이 있습니다. 파란색은 9번 유래 구역을 나타냅니다.',t<.9,1,-1)
  label(ph,.83,v?'Ph · der(22)':'22 · BCR',v?'금색 BCR 쪽과 파란색 ABL1 쪽이 이어지는 유도염색체입니다. 핵형의 축약 위치도입니다.':'22q11.2에 BCR이 위치합니다. 금색은 22번 유래 구역입니다.',t<.9,1,1)
  const bcr:Vec=[-6.4,2.57,0],abl:Vec=[v?-3.65:-2.68,2.61,.08]
  const bcrColor=tint(faint,gold,expression)
  const sub=tint(muted,teal,expression)
  add('bcr',bcr,1.47,[bcrColor,tint(faint,0xdb913a,expression),bcrColor,tint(faint,0xe6a163,expression)],t*.17,.18,1.39)
  add('abl',abl,1.34,tint(faint,blue,expression),.12*t,-.06,.78)
  if(v){
    add('linker',[-4.91,2.68,.03],1.54,tint(faint,mint,expression))
    dot(plus(abl,[.43,.52,.94]),.23*expression)
    label([-4.96,2.61,.1],1.33,'BCR::ABL1','BCR의 올리고머 형성 부위(1K1F)와 ABL1 키나아제(2HYY)의 관계를 간략히 그렸습니다. 연결부와 소단위 수는 모식적입니다.',t>.45,-1)
  }else{
    label(bcr,1.14,'BCR','BCR 단백질에서 올리고머 형성에 관여하는 아미노 말단입니다.',t>.73,-1)
    label(abl,1.09,'ABL1','세포 안에서 조절을 받는 티로신 키나아제입니다. 조절 도메인들은 생략했습니다.',t>.73,1)
  }
  const ras:Vec=[.45,4.02,.03],raf:Vec=[4.19,3.49,.09],mek:Vec=[6.27,1.04,.18]
  add('tm',[.45,5.27,0],.77,muted)
  add(signal>.5?'rasG':'ras',ras,1.26,tint(muted,teal,signal),.41*t,.22)
  add('raf',raf,1.2,tint(muted,magenta,signal),.31,-.19*t,.76)
  add('mek',mek,1.21,tint(muted,aqua,mapk),.11*t,.42,.41)
  const erk=mix(mix([2.53,.96,.33],[0,-.95,-.4],ease(2*enter)),[2.14,-3.5,.17],ease(2*enter-1))
  add('erk',erk,1.22,tint(muted,sub,mapk),.45*t,.11,-.48)
  if(signal>.1)dot(plus(mek,[.43,.36,.68]),.19*mapk)
  if(mapk>.1)dot(plus(erk,[.3,.38,.67]),.19*mapk)
  label(ras,1.07,signal>.5?'RAS · GTP':'RAS · GDP','막 안쪽의 스위치 단백질입니다. 융합 키나아제와 RAS 사이의 어댑터 등은 생략했습니다.',signal>.44,-1)
  label(raf,1,'RAF','RAS에서 MEK로 이어지는 키나아제입니다.',signal>.54,-1)
  label(mek,1,'MEK','활성화된 MEK가 ERK를 인산화합니다.',mapk>.48,-1,1)
  label(erk,.93,'ERK','활성 ERK 일부는 핵 안으로 이동해 전사인자를 조절합니다.',mapk>.67,enter>.5?-1:1)
  arrow(abl,ras,signal,1.16,1.23)
  arrow(ras,raf,signal,1.1,1.09)
  arrow(raf,mek,mapk,1.11,.94)
  if(enter<.29)arrow(mek,erk,mapk,1.01,1.1)
  dna([4.47,-5.49,-.3],response>.35,.89)
  rna([3.81,-4.55,.46],response)
  if(response>.45)label([5.8,-4.38,.38],.76,'전사 반응','이 신호는 세포 증식과 생존의 조절에 기여합니다. 골수도말로 분자 활성의 크기를 측정할 수는 없습니다.',true,1)
}

export function pathway(id:Pathway,t:number,v:boolean):Diagram{
  const stage=diagram(id,t,v)
  switch(id){
    case 'abl':fusion(stage);break
    case 'wnt':case 'vhl':degradation(stage);break
    case 'p53':case 'idh':case 'ar':nucleus(stage);break
    default:cascade(stage)
  }
  for(const layer of stage.scene.instances){
    if(layer.id!=='nuclear'&&layer.id!=='bilayer')continue
    const inner=layer.id==='nuclear'
    const anchor:Vec=[inner?-7.05:7.61,layer.at[1]+(inner?-.27:.12),-.37]
    stage.label(anchor,.41,inner?'핵막':'세포막',inner?
      '핵과 세포질이 나뉘는 경계입니다. 중앙 고리는 핵공을 표시합니다. 바깥막과 안쪽막은 하나의 경계로 단순화했습니다.':
      '인지질 이중층을 간략화했습니다. 화면을 초기화하면 세포 바깥쪽이 위, 세포질이 아래입니다.',false,inner?1:-1,inner?-1:1)
  }
  return stage.scene
}
export function cellView(aspect:number):Pose{
  return {view:lens(rotate(identity(),-.035,-.144)),center:[0,0,0],span:Math.max(15.45,18.6/Math.max(1,aspect))}
}
