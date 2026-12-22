import {random} from './anatomy.ts'
import type {StudyID} from './foundations.ts'

// Coordinates are in teaching units. Each closed solid is used both for the
// interactive 3D view and for tracing the physical intersection with a plane.
export type XYZ=[number,number,number]
export type Body={shape:'egg'|'box'|'tube'|'disc';p:XYZ;r:XYZ;tilt:number;color:string;alpha:number;group:number}
const ink='#624278',rose='#dd7e91',pink='#f5bac3',blue='#5f96b3',teal='#249996',gold='#e6a347'
const tau=Math.PI*2
export function practical(id:StudyID,index:number){
  const list:Body[]=[]
  const rnd=random(7919+Number(id.slice(2))*5)
  function body(p:XYZ,r:XYZ,color:string,group=-1,alpha=1,tilt=0,shape:Body['shape']='egg'){
    list.push({p,r,color,group,alpha,tilt,shape})
  }
  const dot=(p:XYZ,r:number,color:string,group=-1,a=1)=>body(p,[r,r,r],color,group,a)
  const shell=(r=1.06)=>dot([0,0,0],r,pink,-1,.16)
  function n(x=0,y=0,z=0,r=.4){
    dot([x,y,z],r,ink,-1,.88)
    dot([x+r*.26,y+r*.15,z+r*.32],r*.28,'#38244b')
  }
  function scatter(number:number,scale:number,size:number,color:string,group=-1,offset:XYZ=[0,0,0]){
    for(let i=0;i<number;i++){
      const a=tau*rnd(),b=rnd()*2-1,r=scale*Math.cbrt(rnd()),s=r*Math.sqrt(1-b*b)
      dot([offset[0]+s*Math.sin(a),offset[1]+b*r,offset[2]+s*Math.cos(a)],size*(.62+rnd()*.54),color,group)
    }
  }
  function fiber(x:number,y:number,z:number,r:number,h:number,c:string,g=-1,angle=0,a=1){
    body([x,y,z],[r,h,r],c,g,a,angle,'tube')
  }
  function tube(x:number,z:number,r:number,height:number,layers:number){
    for(let k=0;k<layers;k++)for(let i=0;i<10;i++){
      const a=tau*(i+.4*k)/10,s=r*.32,y=height*((k+.5)/layers*2-1)
      const X=x+r*Math.cos(a),Z=z+r*Math.sin(a)
      body([X,y,Z],[s*1.07,height/layers,s*1.07],pink,-1,.55)
      dot([X,y,Z],s*.44,ink)
    }
  }
  function nerve(x:number,y:number,z:number,r:number,arbor:number){
    dot([x,y,z],r,rose,0,.48);n(x,y,z,r*.48)
    for(let i=0;i<arbor;i++){
      const a=(i+.12*rnd())*tau/arbor
      const length=i===0?.66:.32
      const cx=x-Math.sin(a)*(r*.84+length),cy=y+Math.cos(a)*(r*.84+length)
      body([cx,cy,z],[.049,length+.09,.045],teal,i===0?2:3,.87,a)
      if(i)for(const sign of [-1,1]){
        const b=a+sign*.51
        body([cx-Math.sin(a)*length-Math.sin(b)*.15,cy+Math.cos(a)*length+Math.cos(b)*.15,z],[.024,.235,.025],teal,3,.85,b)
      }
    }
  }
  switch(id){
    case 'C-04':
      shell(1.35);n(-.12,-.17,-.33,.49)
      for(let j=0;j<5;j++){
        const y=-.6+j*.235
        body([-.53,y,.31],[.59,.072,.4],blue,0,.84,-.22)
        for(let i=0;i<15;i++){
          const x=(rnd()-.5)*.9
          dot([x-.53,y+.072-x*.22,.31+(rnd()-.5)*.52],.039,ink,0)
        }
        fiber(.63,y,.1,.077,.44,teal,1,Math.PI/2+.23*Math.sin(j))
        fiber(j%2?.93:.31,y+.07,.1,.072,.18,teal,1,.1)
      }
      scatter(30,.4,.043,ink,2,[.37,.54,.68])
      break
    case 'C-05':
      for(let i=0;i<6;i++){
        const y=(i-2.8)*.17
        body([-.23,y,0],[.79-i*.033,.078,.53],i<3?blue:teal,0,.86)
        for(const sign of [-1,1])
          body([-.23+sign*(.65-i*.024),y+.069,0],[.25,.091,.27],i<3?blue:teal,0,.94,sign*.45)
      }
      for(let i=0;i<8;i++)dot([.5+rnd()*.54,rnd()*1.22-.57,(rnd()-.5)*.61],.07+rnd()*.077,gold,1)
      body([0,.99,0],[1.24,.035,.68],rose,2,.48,0,'box')
      dot([.58,.89,0],.18,gold,2,.77);scatter(13,.21,.038,teal,2,[.58,1.23,0])
      break
    case 'C-06':{
      const mitochondrion=(x:number,y:number,z:number,size:number,g:number)=>{
        body([x,y,z],[size,.49*size,.51*size],rose,g,.22)
        body([x,y,z],[.916*size,.416*size,.425*size],gold,g,.28)
        for(let i=-3;i<=3;i++){
          const edge=Math.sqrt(1-(i*.221/.916)**2)*size
          const side=i%2?1:-1
          body([x+i*.221*size,y+side*.12*edge,z],[.055*size,.304*edge,.334*edge],'#bf573e',g===2?2:1,.92,i*.032)
        }
      }
      mitochondrion(0,0,0,1.16,0)
      mitochondrion(-.61,.89,-.12,.54,2);mitochondrion(.49,-.83,.1,.43,2)
      break
    }
    case 'C-07':
    case 'C-12':
      shell(1.29);n(0,0,-.61,.46)
      for(let i=0;i<4;i++){
        const x=i%2?.53:-.53,y=i<2?.49:-.49,org=id==='C-07'
        if(org||i===0)dot([x,y,.05],.433,[gold,blue,rose,teal][i],i,org?.39:.76)
        if(org&&i===1)dot([x,y,.05],.365,blue,i,.29)
        if(org||i)scatter(i===1?39:17,.344,!org&&i===1?.04:i===2?.12:.073,[rose,ink,org?'#815349':blue,org?teal:'#925035'][i],i,[x,y,.05])
      }
      break
    case 'C-08':
      shell(1.26);n()
      for(let i=0;i<19;i++){
        const a=tau*i/19
        fiber(Math.sin(a)*1.17,Math.cos(a)*1.17,.14*Math.sin(3*a),.022,.27,teal,0,Math.PI/2-a)
        fiber(Math.sin(a)*.56,Math.cos(a)*.56,-.08,.039,.17,gold,1,Math.PI/2-a)
        fiber(Math.sin(a)*.66,Math.cos(a)*.66,.18*Math.cos(4*a),.037,.49,blue,2,-a)
      }
      break
    case 'C-09':
      for(const dir of [-1,1]){
        body([dir*.62,0,0],[.58,1.02,.53],pink,-1,.25,0,'box');n(dir*.69,-.25,0,.28)
        for(let i=0;i<3;i++){
          const y=.88-i*.42
          body([dir*.075,y,0],[.079,.085,i===2?.21:.55],[teal,blue,gold][i],i,.93,0,'box')
          if(i)for(let j=0;j<4;j++)fiber(dir*.33,y+(j-2)*.061,(j-2)*.12,.022,.3,ink,i,Math.PI/2+dir*(j-1.5)*.25)
        }
        body([dir*.62,-1.01,0],[.36,.065,.4],teal,3,1,0,'box')
      }
      body([0,-1.1,0],[1.29,.045,.63],ink,3,.74,0,'box')
      break
    case 'C-10':
      for(let i=0;i<3;i++){
        body([(i-1)*.87,-.54,0],[.43,.5,.51],pink,-1,.63,0,'box');n((i-1)*.87,-.64,0,.23)
        const count=[8,4,5][i]
        for(let k=0;k<count;k++)for(let j=-1;j<=1;j++){
          const h=[.196,.53,.23+rnd()*.43][i],x=(i-1)*.87+(k-(count-1)*.5)*(.74/count)
          fiber(x,h-.05,j*.21,i?.046:.036,h,i===1?blue:teal,i,i===2?(rnd()-.5)*.29:0)
        }
      }
      break
    case 'C-11':
      if(index===5)for(const sign of [-1,1]){dot([sign*.67,0,0],.66,pink,-1,.25);n(sign*.67,0,0,.34)}
      else{
        shell(1.23)
        if(!index)n(0,0,0,.67)
        else if(index===4){n(-.59);n(.59)}
        else for(let i=0;i<8;i++){
          const side=i%2?1:-1,x=index===1?rnd()*1.2-.6:index===2?0:side*.56,y=(i-3.5)*.188,z=(rnd()-.5)*.62
          for(const sign of [-1,1])fiber(x,y,z,.039,.16,ink,index,sign*.93)
          if(index>1)fiber((x+side*.91)*.5,y*.5,z,.012,Math.hypot(side*.91-x,y)*.5,teal,-1,Math.atan2(side*.91-x,y),.47)
        }
      }
      break
    case 'L-03':
    case 'E-10':{
      const acinus=(x:number,z:number,s:number)=>{
        for(let i=0;i<10;i++){
          const a=i*tau/10,X=x+s*.64*Math.cos(a),Z=z+s*.64*Math.sin(a)
          body([X,0,Z],[s*.26,s*.54,s*.26],i%2?pink:blue,i%2,.48)
          body([X,-.2*s,Z],[.11*s,(i%2?.065:.15)*s,.12*s],ink,i%2)
          scatter(8,.16*s,s*(i%2?.085:.044),i%2?teal:gold,i%2,[X,.2*s,Z])
          if(id==='L-03')body([x+.91*s*Math.cos(a),0,z+.91*s*Math.sin(a)],[.08,.36,.08],rose,2,.86)
        }
      }
      if(id==='E-10'&&index===3){acinus(-.62,0,.64);acinus(.62,0,.64);acinus(0,.76,.53)}
      else acinus(0,0,1)
      if(id==='E-10')fiber(0,.69,0,.24,.68,teal,2,0,.58)
      break
    }
    case 'L-04':
      if(index===2){shell();dot([0,0,0],.96,gold,2,.35);body([.88,.21,0],[.089,.26,.115],ink,2)}
      else{
        body([0,0,0],[1.3,.38,.35],pink,index,.47,.21)
        body([0,0,0],[.39,.16,.12],ink,index,1,.21)
        if(index)for(let i=0;i<7;i++)fiber(0,-.19+.06*i,.19,.018,1.08,teal,1,1.77)
      }
      break
    case 'L-05':
    case 'T-09':{
      const r=id==='L-05'?.56:[.53,.49,.75,.23,.82][index]
      const wall=id==='L-05'?.41:[.48,.33,.17,.04,.052][index]
      fiber(0,0,0,r+wall,1,rose,2,0,.24)
      for(let i=0;i<(index===0?6:3);i++)fiber(0,0,0,r+wall*(i+1)/7,1.01,i%2?gold:pink,2,0,.11)
      fiber(0,0,0,r,1.08,blue,0,0,.22)
      for(let i=0;i<16;i++){
        const a=i*tau/16
        body([r*Math.sin(a),rnd()*1.8-.9,r*Math.cos(a)],[.057,.26,.056],ink,0)
        if(id==='L-05'&&i%3===0)body([.72*Math.sin(a),rnd()-.5,.72*Math.cos(a)],[.1,.37,.097],teal,1,.94,a)
      }
      if(id==='L-05'||index!==4)for(let j=0;j<6;j++)body([rnd()*.2-.1,j*.34-.84,rnd()*.2-.1],[.16,.054,.16],'#bd3c48',-1,.85,rnd())
      break
    }
    case 'L-06':
      shell()
      for(let i=0;i<(index?2:3);i++)n((i-(index?.5:1))*.41,i%2?.087:-.087,0,.26)
      scatter(index===0?98:68,.91,index===0?.036:.091,[rose,'#cf4835',ink][index],index)
      break
    case 'L-07':
      shell(index===0?.85:1.06);n(index===2?-.39:0,0,0,[.71,.61,.45][index])
      if(index===2){dot([.24,.13,.05],.22,'#fffce3',2);for(let i=0;i<10;i++)body([.33,i*.115-.54,-.24],[.41,.038,.42],blue,2,.47)}
      if(index===1)scatter(12,.43,.077,ink,1)
      break
    case 'L-08':
      shell(index===3?1.31:1.05)
      if(index===3)for(let i=0;i<9;i++)n(Math.sin(i*.71)*.82,Math.cos(i*.71)*.82,0,.221)
      else{
        for(let i=-2;i<=2;i++)dot([-.46+.059*i*i,i*.18,0],.22,ink,index)
        scatter(index===2?52:21,.85,index===2?.185:.081,index===2?'#fff8df':blue,index)
      }
      break
    case 'L-09':
      if(index)nerve(0,-.12,0,.38,11)
      else{shell();n();scatter(112,.92,.1,'#704399',0)}
      break
    case 'L-10':
      if(index===3){shell(1.28);for(let i=0;i<5;i++)n(Math.sin(i*1.256)*.49,Math.cos(i*1.256)*.49,0,.345)}
      else if(index===2){body([0,0,0],[.48,.2,.42],blue,2,.7);scatter(11,.24,.056,ink,2)}
      else{body([0,0,0],[1,.34,1],'#cb4457',index,.89,0,'disc')
        if(index)for(let i=0;i<7;i++)fiber(0,.185,i*.12-.36,.022,.62,ink,1,1.57)}
      break
    case 'E-01':
      if(!index)fiber(0,0,0,.68,.95,teal,-1,0,.19)
      for(let i=0;i<24;i++){
        const a=tau*(i%8)/8
        const x=index===1?(i%6-2.5)*.39:Math.cos(a)*.75
        const y=index===1?0:(Math.floor(i/8)-1)*.68
        const z=index===1?(Math.floor(i/6)-1.5)*.49:Math.sin(a)*.75
        body([x,y,z],index===1?[.23,.071,.27]:[.31,.38,.18],pink,-1,index===2?.29:.45)
        dot([x,y,z],.078,ink)
      }
      break
    case 'E-02':
      if(index){
        dot([0,0,0],.72,rose,-1,.53)
        for(let j=0;j<85;j++){
          const y=1-2*(j+.5)/85,d=Math.sqrt(1-y*y),x=d*Math.cos(j*2.4),z=d*Math.sin(j*2.4)
          dot([x*.9,y*.9,z*.9],.214,pink,-1,.38);dot([x,y,z],.068,ink)
        }
      }else tube(0,0,.65,1,4)
      break
    case 'E-04':
    case 'E-05':
    case 'E-06':
    case 'E-07':{
      const pseudo=id==='E-04',stretch=id==='E-07'&&index
      const layers=pseudo?1:id==='E-06'?2:stretch?3:5
      const width=stretch?1.35:1.15
      body([0,-.88,0],[width,.031,.61],teal,-1,.84,0,'box')
      for(let j=0;j<layers;j++)for(let i=0;i<6;i++)for(let k=-1;k<=1;k++){
        const x=(i-2.5)*width/3,z=k*.39
        const top=j===layers-1
        let h=pseudo?.78:stretch?.16:.83/layers
        const y=pseudo?-.08:-.85+(j*2+1)*h
        const g=pseudo?(i%3===1?1:i%3===2?2:0):-1
        if(id==='E-05'&&top)h=.066
        if(id==='E-06'&&top&&index)h=.54
        if(id==='E-07'&&top&&!index)h=.31
        if(g===1)h=.34
        const center=g===1?-.51:y
        body([x,center,z],[width/5.81,h,.2],g===2?blue:top&&index?gold:pink,g,.41,0,pseudo||id==='E-07'?'egg':'box')
        if(!(id==='E-05'&&index&&top))body([x,center-h*(g===2?.66:.22),z],[.081,Math.min(h*.6,.113),.085],ink,g)
        if(g===0)for(let q=0;q<6;q++)fiber(x+(q-2.5)*.054,.804,z,.016,.146,teal,0,-.17)
        if(g===2)scatter(9,.125,.059,teal,2,[x,.379,z])
      }
      break
    }
    case 'E-09':
      fiber(0,.68,0,.24,.6,rose,2,0,.63)
      for(const dir of [-1,1]){
        fiber(.36*dir,-.18,0,.214,.6,blue,0,dir*.8,.68)
        for(let i=0;i<29;i++){
          const a=i*.57
          dot([dir*.74+Math.sin(a)*.28,-.48-i*.022,Math.cos(a)*.26],.147,teal,1,.78)
        }
      }
      break
    case 'E-11':
      if(index===2)tube(0,0,.69,.53,2)
      else for(let i=0;i<40;i++){
        const x=index===1?rnd()*1.46-.73:(i%5-2)*.418
        const y=index===1?rnd()*1.5-.75:(Math.floor(i/5)-3.5)*.26
        const z=index===1?rnd()-.5:Math.sin(i)*.16
        dot([x,y,z],.209,pink,index,.44);n(x,y,z,.078)
      }
      for(let i=-2;i<=1;i++)fiber(i*.418+.209,0,0,.053,1.13,rose,3)
      break
    case 'T-02':
    case 'T-03':
      if(id==='T-03'&&index===3)body([0,0,0],[1.1,.055,.84],teal,-1,.64,0,'box')
      else for(let i=0;i<49;i++){
        const a=index===0?rnd()*.083:rnd()*3.14
        const x=rnd()*1.38-.69,y=rnd()-.5,z=rnd()*1.13-.57
        fiber(x,y,z,index===0?.056:.027,.95,index===2?ink:index===1&&id==='T-03'?gold:rose,-1,a,.79)
        if(i%4===0)body([x,y,z],[.048,.18,.05],ink,-1,1,a)
      }
      break
    case 'T-04':
      for(let i=0;i<9;i++){
        const x=(i%3-1)*.74,y=(Math.floor(i/3)-1)*.74,z=rnd()*.27-.13
        dot([x,y,z],.407,gold,-1,.18)
        if(index===1)scatter(14,.29,.111,gold,1,[x,y,z])
        body([x+(index===1?0:.32),y,z],[.067,.14,.076],ink,-1)
      }
      if(index===2)body([.36,0,0],[.058,1.12,.53],rose,2,.57,0,'box')
      if(index===3)fiber(-.385,0,0,.089,1.2,'#ad414e',3)
      break
    case 'T-05':
    case 'T-07':
      body([0,0,0],[1.12,1,.58],id==='T-05'?blue:pink,-1,.19,0,'box')
      for(let j=0;j<5;j++)for(let k=-2;k<=2;k++){
        const x=k*.427+rnd()*(index===2?.07:.32)-.12,y=j*.39-.8,z=rnd()*.74-.37
        dot([x,y,z],.185,'#b1d4e0',-1,.39)
        body([x,y,z],[.123,index===2?.066:.116,.103],ink)
      }
      if(id==='T-07'||index)for(let i=-6;i<=6;i++)fiber(i*.163,id==='T-07'?-.72:0,.08,id==='T-07'?.063:.02,id==='T-07'?.44:1,id==='T-07'?rose:gold,-1,index===2?0:rnd()*.41)
      break
    case 'T-06':
      if(index===1)for(let i=0;i<20;i++)fiber(rnd()*1.8-.9,rnd()-.5,rnd()-.5,.093,.74,rose,-1,rnd()*3.14,.8)
      else{
        for(let i=0;i<5;i++){
          const r=1-i*.17
          fiber(0,0,0,r,1,rose,-1,0,.13)
          for(let j=0;j<12;j++){
            const a=tau*(j+rnd()*.41)/12
            body([Math.sin(a)*r,rnd()*1.86-.93,Math.cos(a)*r],[.052,.089,.047],ink,3)
          }
        }
        fiber(0,0,0,.173,1.03,teal,2)
      }
      break
    case 'T-08':
      if(index)body([0,0,0],[.99,1,.49],pink,-1,.21,0,'box')
      for(let i=0;i<65;i++){
        const x=rnd()*2-1,y=rnd()*2-1,z=index?rnd()-.5:0
        if(!index&&i%8)body([x,y,z],[.11,.035,.11],rose,-1,.83,0,'disc')
        else dot([x,y,z],.124,i%4?ink:rose,-1,.8)
      }
      if(index>=2)fiber(0,0,0,.18,1.26,index===3?blue:gold,3,-.49,.65)
      break
    case 'M-01':
    case 'M-02':
    case 'M-03':
    case 'M-06':{
      const nerve=id==='M-06',smooth=id==='M-01',heart=id==='M-03'
      const count=heart?3:9
      for(let k=0;k<count;k++){
        const x=(k%3-1)*.577,z=heart?0:(Math.floor(k/3)-1)*.577
        if(smooth)body([x,0,z],[.254,1.24,.247],rose,-1,.51,.041)
        else fiber(x,0,z,.269,1.04,nerve?blue:rose,nerve?1:-1,0,.32)
        if(nerve)fiber(x,0,z,.117,1.1,gold,0)
        else if(!smooth)for(let i=-7;i<=7;i++)fiber(x,i*.131,z,.268,i===1&&heart?.035:.011,heart&&i===1?teal:gold,heart&&i===1?2:-1,0,.55)
        body([x+(smooth||heart?0:.216),rnd()*.8-.4,z],[.072,.22,.077],ink,heart?1:nerve?1:-1)
      }
      if(heart)for(const s of [-1,1])fiber(.31*s,.33,0,.171,.48,rose,0,-s*.81,.72)
      if(nerve||index===2)fiber(0,0,0,1.1,1.09,teal,nerve?2:-1,0,.114)
      if(nerve&&index===3)fiber(0,0,0,1.21,1.16,rose,3,0,.11)
      break
    }
    case 'M-04':
    case 'M-05':
      if(id==='M-05'&&index===3){
        for(let i=0;i<6;i++){const x=(i-2.5)*.4
          body([x,0,0],[.21,.58,.21],pink,-1,.5);n(x,0,0,.115)
          for(let j=-2;j<=2;j++)fiber(x+j*.057,.72,0,.019,.17,teal)
        }
      }else{
        nerve(0,-.235,0,id==='M-04'?.41:.29,id==='M-04'?7:[11,5,8][index])
        if(id==='M-04')scatter(34,.37,.039,blue,1,[0,-.235,0])
        else if(index===1)for(const sign of [-1,1])fiber(sign*.84,0,0,.12,.81,blue,1)
      }
      break
    case 'M-07':
      for(let j=0;j<4;j++){
        const x=(j%2-.5)*1.07,y=(Math.floor(j/2)-.5)*1.04
        dot([x,y,0],.398,rose,-1,.47);n(x+(index?.135:0),y,0,.169)
        for(let i=0;i<(index?7:12);i++)dot([x+Math.sin(i*.524)*.432,y+Math.cos(i*.524)*.432,0],.069,ink)
      }
      if(index===2)for(const sign of [-1,1])fiber(0,sign*1.09,0,.139,1.09,pink,-1,1.57)
      break
    case 'S-02':
    case 'S-06':
      body([0,0,0],[1.15,1,.72],pink,-1,.19,0,'box')
      if(id==='S-06')body([1.16,0,0],[.018,1,.72],teal,-1,.9,0,'box')
      for(let i=0;i<7;i++){
        const x=i*.29-.91,y=.42*Math.sin(i*1.44),z=.42*Math.cos(i*.96)
        body([x,y,z],[.19,.42,.218],i===6?ink:rose,-1,.81,.5*i)
      }
      break
  }
  return list
}
export const hasVolume=(id:StudyID)=>/^[CLETM]-/.test(id)||id==='S-02'||id==='S-06'
