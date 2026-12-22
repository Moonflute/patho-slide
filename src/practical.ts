import {random} from './anatomy.ts'
import type {StudyID} from './foundations.ts'

// Coordinates are in teaching units. Each closed solid is used both for the
// interactive 3D view and for tracing the physical intersection with a plane.
export type XYZ=[number,number,number]
export type Body={warp?:'muscle'|'matrix';axis?:XYZ[];label?:string;shape:'egg'|'epithelium'|'box'|'tube'|'disc'|'segmented'|'bilobed'|'folded'|'membrane'|'mitochondrion'|'crista'|'cisterna';p:XYZ;r:XYZ;tilt:number;color:string;alpha:number;group:number}
const ink='#624278',rose='#dd7e91',pink='#f5bac3',blue='#5f96b3',teal='#249996',gold='#e6a347'
const tau=Math.PI*2
export function practical(id:StudyID,index:number){
  const list:Body[]=[]
  const rnd=random(7919+Number(id.slice(2))*5)
  function body(p:XYZ,r:XYZ,color:string,group=-1,alpha=1,tilt=0,shape:Body['shape']='egg',label?:string){
    list.push({p,r,color,group,alpha,tilt,shape,label})
  }
  const dot=(p:XYZ,r:number,color:string,group=-1,a=1)=>body(p,[r,r,r],color,group,a)
  const shell=(r=1.16)=>body([0,0,0],[r,r,r],'#8ce2f2',-1,.23,0,'membrane')
  function n(x=0,y=0,z=0,r=.4){
    const detailed=r>=.27,plasma=id==='L-07'&&index===2
    body([x,y,z],[r,r*.94,r*.92],id==='L-07'&&!index?'#623883':'#8954b3',-1,detailed?.74:.91,0,'egg','핵')
    if(!detailed||id!=='L-07'||index===1)
      body([x+r*.26,y+r*.15,z+r*.32],[r*.23,r*.21,r*.24],'#42254f',-1,1,0,'egg','핵소체')
    if(detailed){
      // Coarse peripheral heterochromatin, with a radial arrangement in plasma cells.
      const count=plasma?9:id==='L-07'&&index===0?56:28
      for(let i=0;i<count;i++){
        const a=plasma?i*tau/count:i*2.4,h=plasma?.12:(2*rnd()-1)
        const d=Math.sqrt(1-h*h)*r*(.68+.15*rnd()),u=r*(.077+.073*rnd())
        body([x+d*Math.cos(a),y+d*.94*Math.sin(a),z+h*.74*r],
          [plasma?.23*r:u*1.4,u,u],'#4f225f',-1,1,a,'egg','이질염색질')
      }
    }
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
  // r stores start / end radii and the chord length. The
  // spline itself is in world coordinates so each child shares its branch point.
  function strand(axis:XYZ[],base:number,tip:number,color:string,group:number,label:string,alpha=1){
    const [a,b,c]=axis[0],[x,y,z]=axis[axis.length-1]
    list.push({axis,shape:'tube',p:[(a+x)/2,(b+y)/2,(c+z)/2],r:[base,tip,Math.hypot(x-a,y-b,z-c)],
      color,group,label,tilt:0,alpha})
  }
  function nerve(x:number,y:number,z:number,r:number,arbor:number){
    const neuron=id==='M-04',group=neuron?0:index
    body([x,y,z],[r,r*.92,r*.89],'#ed908d',group,.51,-.45,'membrane','세포체')
    body([x,y,z],[r*.52,r*.47,r*.49],'#9255bb',group,.83,0,'egg','핵')
    body([x+r*.1,y+r*.16,z+r*.29],[r*.17,r*.15,r*.17],'#432857',group,1,0,'egg','핵소체')
    if(neuron)for(let i=0;i<67;i++){
      const a=i*2.4,d=r*(.62+rnd()*.2),t=2*rnd()-1,q=d*Math.sqrt(1-t*t)
      body([x+q*Math.cos(a),y+d*t,z+q*Math.sin(a)],[.018,.052,.022],'#6486d8',1,1,tau*rnd(),'egg','니슬소체')
    }
    function branch(start:XYZ,a:number,grade:number,w:number,len:number,depth:number,axon=false){
      const [u,v,h]=start
      const side=(rnd()-.5)*len*.4
      function point(t:number,offset:number):XYZ{
        return [u-Math.sin(a)*t*len+Math.cos(a)*offset,v+Math.cos(a)*t*len+Math.sin(a)*offset,
          h+grade*len*t+offset*.77]
      }
      const end=point(1,0),g=neuron?(axon?2:3):index
      const color=neuron?(axon?'#ffb96c':'#d47686'):index===2?'#67a2d9':'#42a7a2'
      strand([start,point(.29,side*.51),point(.58,side),point(.83,side*.33),end],w,w*(depth?.33:.17),color,g,
        neuron?(axon?'축삭':'가지돌기'):id==='L-09'?'수지상 돌기':'아교세포 돌기')
      if(depth>0){
        for(const sign of [-1,1]){
          branch(end,a+sign*(.28+.49*rnd()),grade*.63+(rnd()-.5)*1.15,w*.42,len*(.42+.3*rnd()),depth-1,axon)
        }
      }else if(axon||id==='M-05'&&index===0)dot(end,axon?.024:.019,color,g)
    }
    for(let i=0;i<arbor;i++){
      const a=(i+.44*(rnd()-.5))*tau/arbor
      const axon=neuron&&i===0,grade=(rnd()-.5)*1.32
      const start:XYZ=[x-Math.sin(a)*r*.54,y+Math.cos(a)*r*.54,z+grade*r*.54]
      branch(start,a,grade,axon?.057:neuron?.111:.043+rnd()*.034,
        axon?1.02:(.37+rnd()*.28)*(Math.cos(a)<-.5?.82:1.08),axon?1:2,axon)
    }
  }
  switch(id){
    case 'C-04':
      shell(1.35);n(-.12,-.17,-.33,.49)
      for(let j=0;j<5;j++){
        const y=-.6+j*.235
        body([-.53,y,.31],[.59,.055,.4],blue,0,.88,-.22,'cisterna','거친면소포체 막')
        for(let i=0;i<15;i++){
          const x=(rnd()-.5)*.9
          dot([x-.53,y+.056-x*.22+.49*x*x,.31+(rnd()-.5)*.46],.033,ink,0)
        }
        const side=j%2?-1:1
        strand([[.63-.31*side,y,.1],[.54,y+.043,.22*side],[.68,y-.048,.03],[.63+.31*side,y,.1],
          [.63+.37*side,y+.127,.065],[.63+.31*side,y+.235,.1]],.065,.056,teal,1,'매끈면소포체 관')
      }
      scatter(30,.4,.043,ink,2,[.37,.54,.68])
      break
    case 'C-05':
      for(let i=0;i<6;i++){
        const y=(i-2.8)*.17
        body([-.22,y,0],[.98-i*.036,.069,.61],i<3?'#7e99f2':'#48c7c1',0,.96,0,'cisterna')
        for(const sign of [-1,1]){
          const x=-.22+sign*(.93-i*.036)
          dot([x,y+.161,.03],.08+rnd()*.038,i<3?blue:teal,0)
          dot([x+.078*sign,y+.23,-.11],.048+rnd()*.027,gold,1)
        }
      }
      for(let i=0;i<8;i++)dot([.5+rnd()*.54,rnd()*1.22-.57,(rnd()-.5)*.61],.07+rnd()*.077,gold,1)
      body([0,.99,0],[1.24,.035,.68],rose,2,.48,0,'box')
      dot([.58,.89,0],.18,gold,2,.77);scatter(13,.21,.038,teal,2,[.58,1.23,0])
      break
    case 'C-06':{
      const mitochondrion=(x:number,y:number,z:number,size:number,g:number)=>{
        body([x,y,z],[size,.49*size,.51*size],'#ffa379',g,.223,0,'mitochondrion','외막')
        body([x,y,z],[.916*size,.416*size,.425*size],'#f5ad49',g,.157,0,'mitochondrion','내막')
        for(let i=-5;i<=5;i++){
          const edge=Math.sqrt(1-(i*.152/.916)**2)*size
          const side=i%2?1:-1
          body([x+i*.152*size,y+side*.081*edge+i*i*.0035*size,z],[.049*size,(.31+rnd()*.055)*edge,.359*edge],i%2?'#e56537':'#ef9441',g===2?2:1,1,i*.019,'crista','미토콘드리아 능선')
        }
      }
      mitochondrion(0,0,0,1.36,0)
      if(index===2){mitochondrion(-.61,.98,-.12,.54,2);mitochondrion(.49,-.91,.1,.43,2)}
      for(let j=0;j<47;j++){
        const x=rnd()*2-1,y=rnd()*.62-.31
        dot([x,y,(rnd()-.5)*.42],.014+rnd()*.023,'#f6be67',1)
      }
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
        body([dir*.62,0,0],[.602,1.02,.53],pink,-1,.275,0,'epithelium','상피세포')
        n(dir*.69,-.25,0,.28)
        for(let k=0;k<7;k++){
          const z=.34-k*.11
          strand([[dir*.15,-.92,z],[dir*.28,-.609,z],[dir*.38,-.24,z],[dir*.19,.52,z]],
            .017,.011,'#da8b6c',3,'중간섬유')
          body([dir*(.68+rnd()*.25),-.77+rnd()*.16,z],[.044,.095,.042],'#ec9a57',-1,.94,rnd(),'mitochondrion','미토콘드리아')
        }
        for(let i=0;i<3;i++){
          const y=.88-i*.42
          const color=[teal,blue,gold][i],name=['밀착연접','부착연접','데스모좀'][i]
          body([dir*.078,y,0],[.055,.086,i===2?.23:.51],color,i,.91,0,'epithelium',name)
          const count=i===2?5:11
          for(let j=0;j<count;j++){
            const z=(j-(count-1)*.5)*.081
            body([dir*.024,y+Math.sin(z*23)*.024,z],[.055,.026,.026],color,i,1,dir*.28,'egg',name)
            if(i)strand([[dir*.11,y,z],[dir*.33,y+(j%2?.03:-.03),z*.85],
              [dir*.52,y+z*.42,z*.51],[dir*.78,y+z*.81,z*.77]],.017,.008,ink,i,i===2?'중간섬유':'액틴 미세섬유')
          }
        }
        body([dir*.62,-1.01,0],[.36,.065,.4],teal,3,1,0,'box')
      }
      body([0,-1.1,0],[1.29,.045,.63],ink,3,.74,0,'box')
      break
    case 'C-10':
      for(let i=0;i<3;i++){
        const cx=(i-1)*.87
        body([cx,-.54,0],[.444,.5,.51],pink,-1,.34,0,'epithelium','상피세포')
        n(cx,-.64,0,.23)
        const count=[8,5,6][i]
        for(let k=0;k<count;k++)for(let j=-2;j<=2;j++){
          const h=[.33+rnd()*.064,.83+rnd()*.069,.49+.69*k/count+rnd()*.097][i]
          const x=cx+(k-(count-1)*.5)*(.702/count)+rnd()*.024,z=j*.154+.024*rnd()
          const sway=i===1?.15*Math.sin(4*x+z)+.131:i===2?(rnd()-.5)*.26:.017*rnd()
          const color=[teal,'#589bbb','#49a599'][i]
          strand([[x,-.127,z],[x,-.016,z],[x+sway*.24,h*.42,z+.034],[x+sway*.81,h*.78,z+.051],
            [x+sway,h,z+.026]],i?.049:.034,i?.029:.023,color,i,['미세융모','운동섬모','부동섬모'][i])
          if(i===1)body([x,-.128,z],[.043,.086,.041],'#bd7d42',i,1,0,'egg','기저소체')
        }
      }
      break
    case 'C-11':
      if(index===5)for(const sign of [-1,1]){dot([sign*.67,0,0],.66,pink,-1,.25);n(sign*.67,0,0,.34)}
      else{
        shell(1.23)
        if(!index){
          n(0,0,0,.67)
          for(let i=0;i<31;i++){
            const t=i*2.4,z=rnd()*1.52-.76,q=Math.sqrt(.95*.95-z*z)
            body([q*Math.sin(t),q*Math.cos(t),z],[.106,.044,.047],'#dd9154',-1,1,-t,'mitochondrion','미토콘드리아')
          }
        }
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
    case 'L-06':{
      shell(1.19)
      const shape=index===0?'segmented':index===1?'bilobed':'folded'
      body([0,0,0],[1.08,1.08,1.08],index===2?'#bf7ab4':'#9356c6',-1,1,-.18,shape,index===0?'분엽핵':index===1?'두 엽으로 나뉜 핵':'굽은 핵')
      const centers:XYZ[]=[]
      const count=[340,205,164][index]
      // Limit crowding in the cytoplasm, preserving the central nuclear volume.
      for(let i=0;i<5000&&centers.length<count;i++){
        const x=rnd()*2.2-1.1,y=rnd()*2.2-1.1,z=rnd()*2.2-1.1
        const size=[.035,.078,.097][index]*(.61+.63*rnd())
        if(Math.hypot(x,y,z)>1.119-size||Math.hypot(x,y,z*1.48)<.82+size&&Math.hypot(x,y)>.17)continue
        if(centers.some(([a,b,c])=>(x-a)**2+(y-b)**2+(z-c)**2<3.2*size*size))continue
        centers.push([x,y,z])
        const palette=[['#ef9f97','#dfb4bc','#ffa685'],['#eb5936','#f58043','#ff9a57'],['#6523a1','#824ac2','#54258d']][index]
        body([x,y,z],[size,size*(.97+rnd()*.46),size],palette[i%3],index,1,tau*rnd(),'egg',['호중성 과립','호산성 과립','호염기성 과립'][index])
      }
      break
    }
    case 'L-07':
      shell(index===0?.85:1.06);n(index===2?-.39:0,0,0,[.71,.61,.45][index])
      if(index===2){dot([.24,.13,.05],.22,'#fffce3',2);for(let i=0;i<10;i++)body([.33,i*.115-.54,-.24],[.41,.038,.42],blue,2,.47)}
      if(index!==2)for(let i=0;i<(index===1?67:26);i++){
        const t=i*2.4,v=rnd()*2-1,d=(index===1?.81:.741),q=d*Math.sqrt(1-v*v)
        body([q*Math.sin(t),q*Math.cos(t),v*d],[.018,.045,.025],i%4?'#a7aecb':'#df8963',-1,1,-t,'egg',
          i%4?'세포질 과립':'미토콘드리아')
      }
      break
    case 'L-08':
      shell(index===3?1.31:1.05)
      if(index===3)for(let i=0;i<9;i++)n(Math.sin(i*.71)*.82,Math.cos(i*.71)*.82,0,.221)
      else{
        body([-.12,0,0],[.99,1.06,.96],'#8850a9',index,1,.2,'folded')
        scatter(index===2?52:21,.85,index===2?.185:.081,index===2?'#fff8df':blue,index)
      }
      break
    case 'L-09':
      if(index)nerve(0,-.12,0,.38,11)
      else{shell();n();scatter(112,.92,.1,'#704399',0)}
      break
    case 'L-10':
      if(index===3){
        shell(1.28)
        body([0,0,0],[1.12,1.12,1.18],ink,3,1,.21,'segmented','분엽핵')
        scatter(93,1.14,.039,rose,3)
      }
      else if(index===2){body([0,0,0],[.48,.2,.42],blue,2,.7);scatter(11,.24,.056,ink,2)}
      else{body([0,0,0],[1,.34,1],'#cb4457',index,.89,0,'disc')
        if(index)for(let i=0;i<19;i++){
          const a=tau*i/19,x=.67*Math.sin(a),z=.67*Math.cos(a)
          strand([[x,.25,z],[x*.59+.12,.22,z*.62],[x*.21,.153,z*.26+.12],
            [Math.sin(a+1.5)*.66,.255,Math.cos(a+1.5)*.66]],.021,.014,ink,1,'그물 물질')
        }}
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
        const x=(i-2.5)*width/3+(rnd()-.5)*.045,z=k*.39+(rnd()-.5)*.042
        const top=j===layers-1
        let h=pseudo?.78:stretch?.16:.83/layers
        const y=pseudo?-.08:-.85+(j*2+1)*h
        const g=pseudo?(i%3===1?1:i%3===2?2:0):-1
        if(id==='E-05'&&top)h=.066
        if(id==='E-06'&&top&&index)h=.54
        if(id==='E-07'&&top&&!index)h=.31
        if(g===1)h=.34
        const center=g===1?-.51:y
        body([x,center,z],[width/5.14,h*1.11,.219],g===2?blue:top&&index?gold:pink,g,.41,0,'egg')
        if(!(id==='E-05'&&index&&top))body([x,center-h*(g===2?.66:.22),z],[.081,Math.min(h*.6,.113),.085],ink,g)
        if(g===0)for(let q=0;q<6;q++)fiber(x+(q-2.5)*.054,.804,z,.016,.146,teal,0,-.17)
        if(g===2)scatter(9,.125,.059,teal,2,[x,.379,z])
      }
      break
    }
    case 'E-09':
      strand([[0,1.23,0],[-.06,.75,.03],[.04,.43,.04],[0,.18,0]],.22,.193,rose,2,'도관',.53)
      for(const dir of [-1,1]){
        strand([[0,.29,0],[dir*.31,.038,.04],[dir*.49,-.225,-.07],[dir*.74,-.5,0]],.179,.123,blue,0,'분지관',.73)
        const axis:XYZ[]=[[dir*.74,-.43,0]]
        for(let i=0;i<38;i++){
          const a=i*.52
          axis.push([dir*.74+Math.sin(a)*.269,-.48-i*.018,Math.cos(a)*.26])
        }
        strand(axis,.116,.119,teal,1,'감긴 분비부',.83)
        for(const [x,y,z] of axis)body([x,y,z+.084],[.033,.043,.032],ink,1)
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
        else if(!smooth){
          const offset=rnd()*.114
          for(let l=0;l<12;l++){
            const a=l*2.4,d=Math.sqrt((l+.5)/12)*.212
            fiber(x+Math.cos(a)*d,0,z+Math.sin(a)*d,.041,1.036,l%3?'#c64f6d':'#f89d89',-1,0,.41)
          }
          for(let i=-8;i<=7;i++){
            const disc=heart&&i===1-k
            fiber(x,i*.126+offset,z,.268,disc?.028:.009,disc?'#6a325c':'#f9bdac',disc?2:-1,0,disc?.94:.169)
          }
        }
        body([x+(smooth||heart?0:.216),rnd()*.8-.4,z],[heart?.114:.072,.22,heart?.124:.077],ink,heart?1:nerve?1:-1,1,0,'egg','핵')
      }
      if(heart)for(const sign of [-1,1]){
        const h=sign*.28
        const axis:XYZ[]=[[.012,h-.46,0],[.098*sign,h-.21,.083],[.30*sign,h+.023,.12],
          [.475*sign,h+.21,.067],[.577*sign,h+.46,0]]
        strand(axis,.193,.135,rose,0,'심근 분지',.73)
        for(let j=0;j<4;j++){
          const offset:XYZ[]=axis.map(([x,y,z])=>[x+(j-1.5)*.049,y,z+.042])
          strand(offset,.022,.014,'#d2646f',0,'근원섬유',.84)
        }
      }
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
        if(id==='M-05'&&index===1)for(const sign of [-1,1])fiber(sign*.84,0,0,.12,.81,blue,1)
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
    case 'I-01':
    case 'I-02':
    case 'I-03':
    case 'P-01':
    case 'P-08':{
      const adapt=id==='I-01',injury=id==='I-02',death=id==='I-03',atypia=id==='P-01'
      const number=adapt&&index===3?5:3
      for(let i=0;i<number;i++)for(let j=0;j<number;j++){
        const x=(i-(number-1)/2)*2.15/number,y=(j-(number-1)/2)*2.15/number,z=(rnd()-.5)*.23
        const s=adapt?[.334,.21,.411,.206,.361][index]:injury&&index===1?.415:.351
        const pyknosis=death&&index===1,fracture=death&&(index===2||index===4)
        const offset=injury&&index===3||id==='P-08'&&index>=3?s*.62:0
        const color=id==='P-08'?['#cedfe9',rose,blue,'#ede4d4',pink][index]:pink
        body([x,y,z],[s,s*(adapt&&index===4?.56:.94),s],color,-1,.32,rnd()*.48)
        if(fracture)scatter(index===2?15:6,s*.72,index===2?.036:.075,ink,index,[x,y,z])
        else{
          const r=atypia?[.12,.245,.087+.157*rnd(),.152,.169][index]:pyknosis?.082:.137
          const dark=pyknosis||atypia&&index===3
          body([x-offset,y,z],[r*(offset?.46:1),r,r],dark?'#3d145b':ink,index,death&&index===3?.19:1,rnd()*1.3,
            atypia&&index===4?'folded':'egg')
          if(atypia&&index===4)scatter(18,.122,.05,ink,index,[x,y,z])
        }
        if(injury&&index===2)scatter(17,.25,.066,'#fffbea',index,[x,y,z])
        if(offset)dot([x+s*.26,y,z],s*.63,id==='P-08'&&index===4?rose:gold,index,.67)
        if(id==='P-08'&&index===2)scatter(17,.265,.081,teal,index,[x,y,z])
      }
      break
    }
    case 'I-06':
    case 'I-07':
    case 'I-08':
    case 'I-09':{
      if(id==='I-08'){
        const necrosis=index===2
        for(let i=0;i<72;i++){
          const z=1-2*(i+.5)/72,d=Math.sqrt(1-z*z),x=d*Math.cos(i*2.4),y=d*Math.sin(i*2.4)
          body([x,y,z],[.212,.204,.205],pink,-1,.39);dot([x,y,z],.097,ink)
        }
        if(!index)scatter(54,.73,.161,rose,0)
        if(index===1){
          dot([0,0,0],.752,gold,-1,.29)
          for(let i=0;i<11;i++)dot([.51*Math.cos(i*.41),.52*Math.sin(i*.41),.21],.122,ink,1)
        }
        if(necrosis)scatter(206,.63,.132,'#ead08e',2)
        break
      }
      const repair=id==='I-09',acute=id==='I-06'
      for(let i=0;i<(repair&&index===3?87:28);i++){
        const x=rnd()*2-1,y=rnd()*1.4-.7,z=rnd()-.5
        fiber(x,y,z,.021,.61,rose,-1,1.5+(rnd()-.5)*(repair&&index===3?.27:1.3),.53)
        if(repair&&index===2)body([x,y,z],[.19,.041,.05],ink,2,.93,.18)
      }
      if(repair){
        if(index<2)for(let i=0;i<(index?10:5);i++){
          const x=rnd()*1.85-.92,z=rnd()*.95-.47
          fiber(x,0,z,.058,.81,'#d4524d',index,rnd()*.55-.27)
        }
      }else{
        for(let i=-3;i<=3;i++)for(let j=-1;j<=1;j++){
          if(acute&&index===5&&Math.abs(i)<2)continue
          const y=.739+(!acute&&index===4?Math.sin(i)*.24:0)
          body([i*.33,y,j*.33],[.18,.299,.173],pink,-1,.49);dot([i*.33,y-.094,j*.33],.075,ink)
        }
        if(acute&&index===2)body([0,-.27,0],[1,.5,.46],blue,index,.31)
        else if(acute&&index===3)for(let i=0;i<40;i++)fiber(rnd()*1.6-.8,rnd()-.55,rnd()-.5,.021,.6,gold,index,rnd()*3)
        else if(index)for(let i=0;i<(acute&&index===4?62:18);i++){
          const x=(rnd()-.5)*(acute&&index===4?.73:1.93),y=rnd()*.98-.65,z=rnd()-.5
          dot([x,y,z],.135,blue,-1,.26)
          if(acute){
            for(let l=0;l<3;l++)dot([x+(l-1)*.047,y+(l===1?.031:-.014),z],.043,ink,index)
          }else if(index===3)body([x,y,z],[.133,.133,.118],ink,index,1,i,'folded')
          else dot([x+(index===2?.044:0),y,z],index===2?.067:.095,ink,index)
        }
      }
      break
    }
    case 'V-01':
    case 'V-02':
    case 'V-03':
    case 'V-05':
    case 'P-10':{
      const artery=id==='V-05',plug=id==='V-03',thrombus=id==='V-02'
      if(id==='P-10'&&index===2){
        body([0,0,0],[1.16,.83,.76],blue,-1,.26)
        scatter(102,.78,.072,ink)
        scatter(36,.31,.109,rose,2,[.57,.23,0]);break
      }
      if(id==='V-01'&&index<2){
        for(let j=0;j<3;j++)for(let i=0;i<3;i++){
          const x=(i-1)*.71,y=(j-1)*.71
          body([x,y,0],[.412,.389,.473],rose,-1,.23)
          if(index)dot([x,y,-.095],.307,blue,1,.55)
        }
        break
      }
      const r=id==='V-01'&&index===3?.87:.67
      fiber(0,0,0,r+.18,1.09,rose,-1,0,.23)
      fiber(0,0,0,r,1.12,artery?gold:blue,-1,0,.21)
      for(let j=0;j<37;j++){
        const a=j*2.4
        body([r*Math.sin(a),rnd()*1.9-.95,r*Math.cos(a)],[.036,.145,.034],ink,-1,.92,rnd()*.155,'egg','혈관 내피세포 핵')
      }
      for(let j=0;j<28;j++){
        const a=tau*rnd(),d=r*.81*Math.sqrt(rnd())
        body([d*Math.sin(a),rnd()*2-1,d*Math.cos(a)],[.12,.047,.12],'#d44152',-1,1,rnd()*2,'disc')
      }
      if(artery&&index){
        if(index===4)fiber(0,0,0,r-.12,1.07,pink,4,0,.57)
        else{
          body([-.399,0,0],[.34,.93,.45],gold,index,.86)
          if(index===2)body([-.284,0,0],[.266,.89,.47],pink,2,.61)
          if(index===3)scatter(37,.286,.078,ink,3,[-.25,0,0])
        }
      }else if(thrombus){
        if(!index)scatter(47,.46,.087,'#dc4144',0,[.89,-.22,0])
        else{
          for(let i=-4;i<=4;i++)fiber(0,i*.109,0,.566,.055,i%2?rose:'#b7424b',1,0,.64)
          if(index>1)for(let i=0;i<9;i++)fiber(rnd()*.6-.3,0,rnd()*.6-.3,index===3?.067:.023,.77,index===3?teal:gold,index,.16)
        }
      }else if(plug&&index){
        dot([0,.18,0],.586,'#ae3454',index)
        if(index>1)scatter(59,.63,.146,index===2?'#be3358':'#edd3be',index,[0,-.76,0])
      }else if(id==='P-10'){
        if(index)for(let i=0;i<53;i++)dot([.89*Math.cos(i*.41),rnd()-.5,.89*Math.sin(i*.41)],.103,ink,index)
        else scatter(33,.45,.13,ink,index)
      }else if(id==='V-01')scatter(48,.52,.089,'#a83352',2)
      break
    }
    case 'P-02':
    case 'P-03':
    case 'P-04':
    case 'P-05':
    case 'P-06':
    case 'P-07':{
      if(id==='P-04'){
        const r=[.41,.33,.39,.215,.39][index]
        const count=index===3?3:2
        for(let i=0;i<count;i++)for(let j=0;j<count;j++){
          const x=(i-(count-1)/2)*(index===2?.618:index===3?.61:1.03),z=(j-(count-1)/2)*(index===3?.61:1.06)
          tube(x,z,r,.896,3)
          if(index===4)scatter(17,.24,.071,gold,4,[x,0,z])
        }
      }else if(id==='P-05'){
        for(const dir of [-1,0,1]){
          const x=dir*.77,h=index===1?.41:index===2?1.18:.82
          if(index!==1)fiber(x,0,0,.092,h,rose,0)
          tube(x,0,.224,h,5)
          dot([x,h,0],.222,pink,-1,.67)
        }
      }else if(id==='P-07'){
        for(let i=0;i<84;i++){
          const x=rnd()*2-1,y=rnd()*2-1,z=rnd()-.5
          const tilt=[.58,Math.atan2(y,x)+1.57,Math.atan2(y,x),y>0?.72:-.72][index]
          body([x,y,z],[.258,.051,.05],rose,-1,.68,tilt);body([x,y,z],[.097,.026,.026],ink,index,1,tilt)
        }
      }else if(id==='P-06'){
        if(index===1)for(let j=-1;j<=1;j++)scatter(26,.337,.106,ink,index,[j*.722,j%2*.48,0])
        else if(index===3)tube(0,0,.57,.551,3)
        else for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
          const x=i*.322,y=j*.314+(index===2?.126*Math.cos(i):0)
          body([x,y,0],[.155,index===4?.229:.161,.16],pink,-1,.51)
          body([x,y,0],[.071,index===4?.152:.076,.07],ink,index)
          if(index===2&&i===0)fiber(0,y-.145,0,.024,1,teal,2,1.57)
        }
      }else{
        const invasion=id==='P-03'
        body([0,-.23,0],[1.31,.025,.68],teal,-1,.65,0,'box')
        const layers=!invasion&&index===2?3:1
        for(let i=-3;i<=3;i++)for(let z=-1;z<=1;z++)for(let j=0;j<layers;j++){
          const x=i*.343,h=.46/layers,y=(2*j+1)*h-.19
          body([x,y,z*.367],[.195,h,.19],pink,-1,.41)
          dot([x,y+h*(!invasion&&index===1?rnd()*1.43-.72:-.44),z*.367],.097,ink)
          if(!invasion&&index===3)dot([x,y+.19,z*.367],.082,ink,3)
          if(!invasion&&index===4&&i%2===0)for(const sign of [-1,1])fiber(x,y+.23,z*.36,.031,.148,ink,4,sign*.82)
        }
        if(invasion){
          scatter(41,.45,.112,ink,index,[0,index===2?.29:.48,0])
          if(index===1)body([0,.02,0],[.53,.071,.51],rose,1)
          if(index>=3)for(let j=0;j<5;j++)scatter(9,.17,.089,ink,index,[.3*Math.cos(j),-.14*j,-.23+j*.11])
          if(index===4)for(let j=0;j<24;j++)fiber(rnd()*2-1,-.7,rnd()-.5,.024,.41,rose,index,rnd()*3)
        }
      }
      break
    }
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
  // Use one continuous displacement field across a tissue. Adjacent
  // nuclei, bands and sheaths must follow the same contour in a cut.
  if(['M-01','M-02','M-03','M-06','T-02','T-03','L-05','T-09','V-01','V-02','V-03','V-05','P-10'].includes(id)){
    for(const part of list)part.warp=id==='T-02'||id==='T-03'?'matrix':'muscle'
  }
  return list
}
export const hasVolume=(id:StudyID)=>/^[CLETM]-|^I-0[1236789]$|^V-0[1235]$|^P-(?:0[1-8]|10)$/.test(id)||id==='S-02'||id==='S-06'
