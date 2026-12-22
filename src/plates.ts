import {random} from './anatomy.ts'
import type {StudyID} from './foundations.ts'

// Vector teaching plates, drawn in a common 600 x 450 field. A stable seed
// keeps the comparison focused on the selected structure or reaction.
export function plate(c:CanvasRenderingContext2D,id:StudyID,k:number,density:number){
  const family=id[0],n=Number(id.slice(2)),r=random(n*342+family.charCodeAt(0))
  const purple='#542e74',blue='#397ca2',pink='#e7a1b9',red='#bc4864',pale='#f7dbe1',ink='#824982',rose='#ca7595'
  const amount=density/100
  function oval(x:number,y:number,w:number,h:number,color:string,a=0,line='',width=1.4){
    c.beginPath();c.ellipse(x,y,Math.max(.2,w),Math.max(.2,h),a,0,Math.PI*2);c.fillStyle=color;c.fill()
    if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke()}
  }
  function path(points:number[],color:string,w=2){
    c.beginPath()
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    c.lineWidth=w;c.strokeStyle=color;c.stroke()
  }
  function ring(x:number,y:number,u:number,v:number,col:string,w=2,a=0){oval(x,y,u,v,'transparent',a,col,w)}
  function nucleus(x:number,y:number,s:number,col=purple,a=0){
    oval(x,y,s,.82*s,col,a,ink,.8)
    oval(x-s*.21,y+s*.12,.29*s,.22*s,'#e2aff455')
    oval(x+s*.26,y-s*.28,.19*s,.22*s,'#2d194599')
  }
  function points(x:number,y:number,w:number,h:number,num:number,s:number,color:string){
    for(let i=0;i<num;i++){
      const t=r()*6.283,d=Math.sqrt(r())
      oval(x+w*Math.cos(t)*d,y+h*Math.sin(t)*d,(.4+r())*s,(.4+r())*s,color)
    }
  }
  function wave(x:number,y:number,len:number,amp:number,col:string,size:number,phase=0){
    const p=[]
    for(let i=0;i<=len;i+=4)p.push(x+i,y+amp*Math.sin(i/28+phase)+amp*.26*Math.sin(i/13))
    path(p,col,size)
  }
  function bundle(j:number){
    for(let i=0;i<48;i++){
      const y=i*11-20
      c.save();c.translate(300,y)
      c.rotate(j===0?.035:j===1?r()*1.2-.6:j===2?.4:-.17)
      wave(-390,0,780,5+amount*17,j===2?purple:i%3?pink:rose,j===2?1.6:5+r()*4,i*.13)
      if(i%2===0)oval(r()*550-275,5,14,2.7,purple,-.21)
      c.restore()
    }
  }
  function cell(x:number,y:number,s:number,t=0){
    const color=t===1?'#dde3f2':t===2?'#ec91ac':t===3?'#fff8f1':'#f4bdcb'
    oval(x,y,s,s*.95,color,0,'#c67091',1.8)
    nucleus(x-(t===3?.65:.14)*s,y+s*.1,s*(t===1?.57:.32))
  }
  function duct(x:number,y:number,s:number,lumen=.48,layers=1,fill='#fffaf9',col=pink){
    oval(x,y,s,s*.87,col,0,ink,2)
    for(let j=0;j<layers;j++){
      const rad=lumen+(1-lumen)*(j+.5)/layers
      for(let i=0;i<Math.ceil(s*.28);i++){
        const t=i*6.283/Math.ceil(s*.28)+j*.14
        oval(x+s*rad*Math.cos(t),y+s*.87*rad*Math.sin(t),s*.07,s*.039,purple,t)
      }
    }
    oval(x,y,s*lumen,s*lumen*.87,fill,0,rose)
  }
  function blood(x:number,y:number,size:number){
    oval(x,y,size,size*.82,'#d96579',r()*.4)
    oval(x,y,size*.51,size*.39,'#f3adb1')
  }
  function vessel(x:number,y:number,s:number,thickness:number,filled=true){
    for(let j=0;j<=thickness;j++)ring(x,y,s+j*5,s*.8+j*5,j%3?rose:ink,5.1)
    oval(x,y,s,s*.8,'#fff1ee')
    if(filled)for(let j=0;j<s*.45;j++){
      const t=r()*6.283,h=Math.sqrt(r())*(s-12)
      blood(x+h*Math.cos(t),y+.8*h*Math.sin(t),10)
    }
  }
  function epithelium(rows:number,height:number,flag:number){
    for(let j=0;j<rows;j++)for(let i=-1;i<13;i++){
      const x=i*52+25,y=334-(j+.5)*height+Math.sin(i)*6
      const basal=j===0
      const top=j===rows-1
      const shift=flag===4&&!basal?(r()-.5)*50:0
      oval(x,y,flag===7&&top?42:28,height*.55,top?'#f0b6c8':'#d69aba',0,rose)
      if(flag===4&&i%4===0)oval(x,y-4,18,height*.36,'#fff8ec')
      oval(x,y+(top?height*.16:0)+shift,flag===7&&top?14:9,Math.min(height*.21,16),purple,r()*.42)
      if(flag===4&&top)for(let a=-24;a<25;a+=5)path([x+a,y-height*.47,x+a+3,y-height*.47-18],ink,1.7)
    }
    wave(-5,337,615,5,purple,4)
  }
  const bg=id==='H-09'||(id==='H-10'&&k>0)?'#0c1531':id==='H-11'?'#e5e4df':'#fff5f4'
  c.lineJoin=c.lineCap='round';c.fillStyle=bg;c.fillRect(0,0,600,450)
  c.save()
  c.translate(300,225);c.scale(.8+amount*.65,.8+amount*.65);c.translate(-300,-225)
  if(family==='C'){
    oval(300,223,245,176,'#f9d9df',0,rose,4)
    points(300,223,236,167,520,1.8,'#d38dab88')
    if(n<9&&n!==6)nucleus(190,225,74,ink)
    if(n===4||n===5){
      if(n===4&&k===2)points(368,222,116,110,173,3.8,purple)
      else for(let i=0;i<6;i++){
        const yy=115+i*36
        wave(279+i*3,yy,151,18,n===4?blue:rose,13,i*.15+.3)
        wave(279+i*3,yy,151,18,'#fff4ed',6,i*.15+.3)
        if(n===4&&!k)for(let j=4;j<150;j+=11)oval(279+i*3+j,yy+18*Math.sin(j/28+i*.15+.3)+18*.26*Math.sin(j/13)-9,3.7,3.7,purple)
        if(n===5&&k)oval(464+i%2*25+(k===2&&i===3?74:0),yy,10,10,rose,0,ink)
      }
      if(n===5&&k===2)points(564,215,23,26,26,3,ink)
    }else if(n===6){
      if(k===2)nucleus(300,220,73)
      for(let i=0;i<(k===2?9:1);i++){
        const t=i*6.283/9,s=k===2?.22:1
        c.save();c.translate(300+(k===2?156*Math.cos(t):0),225+(k===2?110*Math.sin(t):0));c.rotate(t+.3);c.scale(s,s)
        oval(0,0,175,82,'#e48079',0,'#94364d',5);ring(0,0,163,70,'#ffe4b9',5)
        if(k)for(let j=-135;j<=135;j+=34){const d=Math.sqrt(1-(j/155)**2)*66;path([j,-d,j,19,j+12,25,j+17,-d+6],'#ffe4b9',6)}
        c.restore()
      }
    }else if(n===7){
      oval(352,220,79,79,'#f1a494',0,ink,4)
      if(k===1)ring(352,220,87,87,ink,3)
      if(k===3)oval(352,220,41,20,blue,.65)
      points(352,220,63,64,k===2?18:78,k===2?12:4,k===2?'#87503a':purple)
    }else if(n===8){
      for(let j=0;j<36;j++){
        const t=j*.1745
        if(!k)ring(300,225,215+r()*25,145+r()*21,rose,1.7)
        else if(k===1)ring(193,224,81+r()*45,70+r()*26,ink,1.4,t)
        else path([293,210,300+214*Math.cos(t),225+160*Math.sin(t)],blue,3)
      }
    }else if(n===9||n===10){
      for(let i=0;i<4;i++){
        c.fillStyle=pink;c.fillRect(86+i*108,153,99,195)
        nucleus(137+i*108,281,29)
      }
      path([70,356,530,356],ink,7)
      if(n===9)for(let i=0;i<3;i++){
        const x=190+i*108,y=[165,202,254,349][k]
        path(k===3?[x-82,y,x-25,y]:[x-10,y,x+9,y],blue,k===2?25:10)
        if(k>0)for(let j=-2;j<3;j++)path(k===3?[x-53,y,x-48+14*j,y-41]:[x-66,y+11*j,x,y,x+66,y-11*j],ink,2)
      }
      else for(let i=0;i<422;i+=[5,10,8][k]){const len=[22,55,74+34*r()][k];path([86+i,156,86+i+8*k,155-len*.5,86+i+(k===1?3:r()*13),155-len],ink,k?3:4)}
    }else if(n===11){
      if(!k)nucleus(300,226,97)
      else if(k===5){cell(191,222,99);cell(409,222,99)}
      else for(let j=0;j<9;j++){
        const x=k===1?225+r()*150:300,y=107+j*28
        for(const sign of [-1,1]){
          const x1=x+sign*[0,3,5,72,110][k]
          path([117+(sign+1)*183,225,x1,y],'#b680a5',1.3)
          path([x1+13*sign,y-9,x1-7*sign,y,x1+15*sign,y+9],purple,6)
        }
      }
      if(k===4){ring(190,221,53,131,ink,4);ring(410,221,53,131,ink,4)}
    }else{
      nucleus(188,224,66)
      points(365,220,95,92,k===1?245:24,[24,3,17,7][k],['#fffdf4','#aa297d','#9cd6e4','#704127'][k])
    }
  }else if(family==='L'){
    if(n===5)vessel(300,223,94,[1,4,11][k])
    else if(n===10){
      if(k===3){cell(300,222,127);points(300,224,76,82,12,27,purple)}
      else for(let i=0;i<23;i++){const x=60+r()*480,y=52+r()*351;if(k===2)nucleus(x,y,7);else{blood(x,y,33);if(k===1)points(x,y,23,18,19,2,blue)}}
    }else for(let i=0;i<6;i++){
      const x=126+i%3*174,y=136+Math.floor(i/3)*176
      if(n===4&&k!==2){oval(x,y,84,18+k*9,rose,-.65);oval(x,y,25,7,purple,-.65);continue}
      if(n===9&&k===1)for(let j=0;j<13;j++){const a=j*.483;path([x,y,x+88*Math.cos(a),y+90*Math.sin(a)],rose,6)}
      if(n===7){cell(x,y,k===0?38:65,1);if(k===2){oval(x+18,y,24,24,pale);nucleus(x-25,y+13,31)}continue}
      if(n===3&&k===2){duct(x,y,57);ring(x,y,65,55,blue,6);continue}
      if(n===4){cell(x,y,72,3);continue}
      oval(x,y,66,64,n===6?'#f6dded':pink,0,rose,2)
      if(n===6){
        const count=[4,2,2][k]
        for(let j=0;j<count;j++)nucleus(x+27*Math.cos(j*6.28/count),y+26*Math.sin(j*6.28/count),k?22:18)
        points(x,y,57,56,117,[1.2,3.5,5][k],[ink,'#e75e3c',purple][k])
      }else if(n===8){
        nucleus(x-15,y,26);if(k===0)oval(x,y-8,15,15,pink)
        if(k===2)points(x,y,52,52,34,9,'#fff6e7')
        if(k===3)for(let j=0;j<7;j++)nucleus(x+40*Math.sin(j*.9),y+40*Math.cos(j*.9),13)
      }else{
        nucleus(x,y+(n===3?33:0),23)
        points(x,y-(n===3?18:0),50,n===3?32:53,98,n===3&&k===1?8:4,n===9?purple:k?'#fff8f5':ink)
      }
    }
  }else{
    function grid(spacing:number,draw:(x:number,y:number,i:number)=>void){
      let i=0
      for(let y=12;y<500;y+=spacing*.87)for(let x=0;x<680;x+=spacing){
        draw(x+r()*6+Math.round((y-12)/(spacing*.87))%2*spacing/2,y+r()*7,i++)
      }
    }
    function fibres(cx:number,cy:number,branches:number){
      for(let i=0;i<branches;i++){
        const a=i*6.28/branches
        for(const side of [-1,1]){
          const x=cx+Math.cos(a)*52,y=cy+Math.sin(a)*52
          path([cx,cy,x,y,x+43*Math.cos(a+side*.57),y+43*Math.sin(a+side*.57)],rose,5)
        }
      }
    }
    function alveoli(liquid=false){
      grid(108,(x,y)=>{oval(x,y,54,45,liquid?'#f4becaa1':'#fffefa',r()*.5,rose,4);nucleus(x+46,y,6)})
    }
    if(family==='E'){
      if(n===1){
        if(k===0)vessel(300,216,146,1)
        if(k===1)epithelium(1,19,0)
        if(k===2)alveoli()
      }else if(n===2||n===6){
        grid(n===2&&k?213:130,(x,y)=>duct(x,y,n===2&&k?94:61,n===6?(k?.27:.46):k?.77:.56,n===6?2:1,n===2&&k?pink:'white'))
      }else if(n<=7){
        if(n===5&&k)for(let j=0;j<7;j++)wave(0,70+j*6,600,6,rose,5,j)
        if(n===4){
          epithelium(1,167,4)
          for(let i=0;i<12;i++)nucleus(i*52+22,[200,323,240][k],k===1?11:8,blue)
        }else epithelium(n===5?5:k?2:4,n===5?45:k?32:51,n===7?7:0)
      }else if(n===9){
        const pts=[300,444,300,245]
        if(k===1)for(let i=0;i<380;i++)pts.push(303+Math.cos(i/16)*(9+i*.38),216+Math.sin(i/16)*(9+i*.38))
        else pts.push(123,122,98,56)
        for(const w of [52,32]){
          path(pts,w===52?ink:pale,w)
          if(k!==1)path([300,245,450,112,503,54],w===52?ink:pale,w)
          if(k===2)path([300,245,313,60],w===52?ink:pale,w)
        }
      }else if(n===10){
        grid(98,(x,y)=>duct(x,y,44,[.11,.22,.6,.15][k],1,'white',k===1?pale:rose))
        if(k===3)for(let j=0;j<3;j++)wave(-5,145*j,620,22,'white',12)
      }else{
        if(k===2)grid(131,(x,y)=>duct(x,y,59,.71,1,pink))
        else for(let i=0;i<8;i++){
          if(k===1){points(93+i%4*138,93+Math.floor(i/4)*214,56,66,53,13,pink);points(93+i%4*138,93+Math.floor(i/4)*214,52,60,39,6,purple)}
          else {for(let j=0;j<10;j++)cell(i*87+16*Math.sin(j*.7),j*49,24);wave(0,i*75,620,19,red,k===3?9:3)}
        }
      }
    }else if(family==='T'){
      if(n===2)bundle(k)
      if(n===3){if(k===3)epithelium(1,87,0);else {bundle(k);if(k===2)for(let i=0;i<70;i++)path([i*11,0,i*11-136,451],purple,1.4)}}
      if(n===4){
        grid(94,(x,y)=>{cell(x,y,46,3);if(k===1){points(x,y,37,37,30,8,pink);nucleus(x,y,7)}})
        if(k===2)wave(0,200,600,24,rose,32)
        if(k===3)vessel(300,220,78,3)
      }
      if(n===5){
        c.fillStyle='#cbbada';c.fillRect(-80,-50,760,550)
        if(k)bundle(k===1?2:0)
        grid(100,(x,y)=>{oval(x,y,35,22,'#efe3f2',.2);nucleus(x-12,y-2,10);nucleus(x+14,y+3,10)})
      }
      if(n===6){
        if(k===1){for(let i=0;i<6;i++)wave(-10,80*i,620,48,rose,29,i)}
        else grid(k===0?172:360,(x,y)=>{
          for(let a=1;a<8;a++){
            ring(x,y,a*12,a*12,rose,6)
            for(let j=0;j<4;j++)oval(x+a*12*Math.cos(j*1.57+a),y+a*12*Math.sin(j*1.57+a),k===3?10:5,3,purple,a+1.57)
          }
          vessel(x,y,11,1,false)
        })
      }
      if(n===7){
        if(!k){points(302,220,320,220,178,7,purple);for(let i=0;i<7;i++)wave(-5,i*73,619,34,rose,21,i)}
        else for(let i=0;i<10;i++)for(let j=0;j<10;j++){
          if(j<7){oval(59*i+30,39*j+30,23,9+j,ink);oval(59*i+30,39*j+30,18,7+j,pale)}
          else path([i*59+20,300,i*59+r()*40,425],k===1?rose:blue,21)
        }
      }
      if(n===8){
        for(let i=0;i<190;i++){const x=r()*600,y=r()*450;if(r()>.75-k*.15)cell(x,y,14,1);else blood(x,y,13)}
        if(k===2)for(let i=0;i<4;i++)wave(0,110*i,600,53,rose,19,i)
        if(k===3)vessel(270,207,106,2)
      }
      if(n===9)vessel(300,225,[84,83,154,29,120][k],[20,14,5,1,2][k],k!==4)
    }else if(family==='M'){
      if(n<4){
        if(k===1&&n<3)grid(76,(x,y)=>{oval(x,y,36,31,rose);nucleus(x+(n===2?21:0),y,7)})
        else for(let j=0;j<8;j++){
          const y=j*63
          wave(0,y,605,6,pink,56)
          if(n>1)for(let i=0;i<600;i+=10){const h=y+6*Math.sin(i/28);path([i,h-26,i,h+27],rose,3)}
          for(let i=50;i<600;i+=124)oval(i,y+(n===2?18:0),15,6,purple)
          if(n===3){
            if(k===1)for(let i=50;i<600;i+=124)ring(i,y,21,11,blue,2)
            path([130,y,212,y+53],pink,25);path([330+j%2*74,y-26,332+j%2*74,y+27],ink,k===2?8:3)}
          if(k===2&&n!==3&&j===3)wave(0,y,600,14,ink,10)
        }
      }else if(n===6){
        grid(69,(x,y)=>{ring(x,y,25,23,ink,k===1?12:5);nucleus(x,y,k===0?12:6)})
        if(k>1)ring(300,224,251,181,rose,k===3?25:11)
      }else if(n===7)grid(k===2?117:176,(x,y)=>{
        cell(x,y,k===2?37:62)
        for(let j=0;j<14;j++)if(!k||r()>.4)nucleus(x+58*Math.sin(j*.45),y+54*Math.cos(j*.45),7)
      })
      else if(n===5&&k===3)epithelium(1,84,4)
      else if(n===5)grid(145,(x,y)=>{fibres(x,y,[12,4,7][k]);nucleus(x,y,[17,24,10][k])})
      else{
        fibres(218,216,k===3?16:7)
        path([215,218,347,223,401,232,463,211,600,229],k===2?blue:rose,k===2?13:7)
        cell(218,216,77)
        if(k===1)points(218,216,66,66,70,5,ink)
      }
    }else if(family==='S'){
      if(n===2||n===3){
        c.save();c.translate(300,230);c.rotate(n===2&&k===0?-.46:.02)
        const count=n===2&&k===1?5:1
        for(let i=0;i<count;i++){
          const x=(i-(count-1)/2)*63
          c.fillStyle=n===3&&k<2?(k?'#e5c088':'#c2e8f1'):'#d9e9ed';c.strokeStyle='#73919e'
          c.fillRect(x-117,-111,234,222);c.strokeRect(x-117,-111,234,222)
          if(n===3&&!k){path([x-117,-65,x+117,-65],blue,2);c.fillStyle='#fff8';c.fillRect(x-117,-111,234,46)}
          if(n===3&&k===1){c.strokeStyle='#ad8143';c.lineWidth=5;c.strokeRect(x-93,-85,186,170)}
          oval(x,0,k===2?41:80,63,n===3&&k<3?'#ac8162':pink)
          if(n===2||k>=3)points(x,0,k===2?38:70,57,38,3.5,purple)
          if(n===3&&k===4)ring(x,0,102,92,blue,3)
        }
        c.restore()
      }else{
        const width=n===4?[80,360,221,58,142][k]:440
        c.save();c.beginPath();c.ellipse(300,224,width,178,.15,0,6.283)
        if(!(n===4&&k===3))c.clip()
        grid(76,(x,y)=>n===4&&k===3?cell(x,y,19):duct(x,y,36,.33,1,'white',n===5&&k===5?pale:pink))
        c.restore()
        if(n===5){
          if(k===0)wave(0,210,610,61,'#65286bbd',48)
          if(k===1)path([0,200,211,148,278,205,371,181,602,283],bg,26)
          if(k===2)for(let j=0;j<17;j++)path([j*32,0,j*32+85,450],'#fff8',15)
          if(k===3)for(let j=0;j<78;j++)oval(170+r()*230,120+r()*184,35,3,purple,.52)
          if(k===4)points(314,329,275,105,322,13,'#914161af')
          if(k===5)points(301,218,288,184,411,17,'#fff3efe8')
          if(k===6)points(118,60,76,41,76,8,ink)
        }
        if(n===6){
          path([15,385,606,398],blue,14)
          path([[0,266,589,293],[287,29,287,446],[0,366,613,377],[0,69,510,398]][k],purple,5)
        }
      }
    }else if(family==='H'){
      if(n===3)grid(143,(x,y)=>{duct(x,y,59);points(x,y,32,28,k===3?9:37,7,[blue,red,'#bf2288','#bf2288'][k])})
      if(n===4){bundle(k);if(!k)for(let i=0;i<8;i++)wave(-10,i*60,620,12,blue,22);if(k===1)for(let i=0;i<8;i++)fibres(i*82,225,9);if(k===2)vessel(300,228,112,13)}
      if(n===5||n===6)grid(85,(x,y)=>{
        cell(x,y,38)
        const color=(n===5?[blue,'#df583a','#f5413a','#362734']:[purple,'#292228',red,'#b60088'])[k]
        if(n===5)points(x,y,36,31,k===1?6:15,k===1?19:6,color)
        else if(k%2)path([x-22,y+14,x+4,y-19,x+12,y+6,x+29,y-22],color,4)
        else for(let j=0;j<9;j++)oval(x+r()*54-27,y+r()*54-27,k?6:2,2,color,r()*3)
      })
      if(n===7||n===8)grid(74,(x,y,i)=>{
        const positive=n===7?k!==4||i%5===0:k===4?i%3!==1:k===5?x<110:(i%4===k)
        cell(x,y,34,1)
        if(!positive)return
        const stain='#905128'
        if(n===7?k===0||k===4:k>=4)nucleus(x-5,y+3,19,stain)
        else if(n===7?k===1:k===1)ring(x,y,33,33,stain,6)
        else if(n===7?k===2:k===0||k===3){oval(x,y,30,29,stain);nucleus(x,y,12)}
        else points(x,y,29,27,28,4,stain)
      })
      if(n===9){
        if(k===2)wave(-5,218,615,24,'#61e59b',8)
        else for(let j=0;j<13;j++){
          const x=300+118*Math.sin(j*.485),y=220+104*Math.cos(j*.485)
          if(!k)ring(x,y,54,49,'#4cef9cb0',5)
          else for(let l=0;l<25;l++)oval(x+54*Math.cos(l*.25),y+49*Math.sin(l*.25),3,3,'#3fff85')
        }
        points(300,226,280,183,150,4,'#5575ea')
      }
      if(n===10)grid(80,(x,y,i)=>{
        nucleus(x,y,29,k?'#434ebb':i%4?ink:'#502815')
        if(k){points(x,y,20,16,k===2?12:2,3,'#ff5347');points(x,y,20,16,2,3,'#4cff86')}
      })
      if(n===11){
        if(k===1){ring(300,225,142,142,'#555',8);for(let i=0;i<9;i++)for(const j of [0,.16])ring(300+101*Math.cos(i*.698+j),225+101*Math.sin(i*.698+j),10,10,'#222',5);for(const sign of [-1,1])ring(300+sign*14,225,10,10,'#333',6)}
        else{for(const y of [202,242])wave(-4,y,610,7,'#666',9);if(!k)for(let i=0;i<19;i++)oval(34*i,158,14,42,'#808080');else for(let i=0;i<7;i++)path([75*i,195,75*i+34,45],'#444',5)}
      }
      if(n===12)grid(k===0?42:82,(x,y,i)=>k===0&&i%7?blood(x,y,18):cell(x,y,k===1?35:22,k===1?1:2))
    }else if(family==='I'){
      if(n<=3||n===5||n===12){
        const s=n===1?[41,26,55,27,36][k]:n===2&&k===1?48:n===12&&k===2?24:38
        if(n===1&&k===4)epithelium(4,51,0)
        else grid(n===1&&k===3?56:89,(x,y)=>{
          if(n===3){
            oval(x,y,s,s,pink)
            if(k===2||k===4)points(x,y,24,24,k===4?5:14,k===4?8:3,purple)
            else nucleus(x,y,k===1?8:14,[ink,'#1f173e',ink,'#e6aec8'][k])
          }else{
            cell(x,y,s,n===2&&k===3?3:0)
            if(n===2&&k===2)points(x,y,27,24,15,6,'#fff9fb')
            if(n===5||n===12)points(x,y,32,29,17,k===0?11:5,(n===5?[pink,purple,'#a8662b','#673a36','#39303d']:['#eee1b3','#47425c',pale])[k])
          }
        })
      }else if(n===4){
        grid(82,(x,y)=>{oval(x,y,36,35,pink);if(x<98||x>486)nucleus(x,y,14)})
        if(k===1||k===2)points(300,220,200,212,k===1?1120:680,k===1?9:18,k===1?'#ddb1ca':'#f4d4ab')
        if(k===3)grid(95,(x,y)=>ring(x,y,43,38,purple,6))
        if(k===4)vessel(300,225,84,16)
      }else if(n===8||n===11&&k===1){
        points(300,222,198,171,548,11,pink)
        for(let i=0;i<142;i++){const a=r()*6.28,d=92+76*r();nucleus(300+Math.cos(a)*d,222+Math.sin(a)*d,6)}
        if(k===1){oval(292,227,95,67,rose);points(292,227,79,45,21,10,purple)}
        if(k===2)points(290,223,81,68,110,18,'#f0d4bc')
      }else if(n===9){
        bundle(k===3?0:1)
        if(k<2)for(let i=0;i<(k===1?14:6);i++)vessel(52+478*r(),40+370*r(),28,1)
        if(k===2)for(let j=0;j<89;j++)oval(r()*600,r()*450,22,4,purple,.6)
      }else if(n===10){
        vessel(309,229,134,7)
        if(k)for(let j=0;j<78;j++){const a=r()*6.28,d=149+(k===3?54:21)*r();nucleus(309+d*Math.cos(a),229+d*.87*Math.sin(a),k===2?3:8,k===2?blue:purple)}
      }else{
        grid(129,(x,y)=>duct(x,y,n===7&&k===4?r()*64+10:49))
        if(n===6&&k===2)points(300,222,210,190,165,29,'#d6ebfaab')
        else if(n===6&&k===3||n===11&&k===3)for(let i=0;i<12;i++)wave(72,123+i*17,463,26,n===6?red:purple,4,i*.46)
        else if(n===6&&k===5)points(296,16,211,123,220,18,bg)
        else if(n===13){
          if(k===1)epithelium(2,36,0)
          if(k===2)points(382,176,147,126,75,22,ink)
          if(k>=3)grid(k===3?34:83,(x,y)=>k===3?nucleus(x,y,14):duct(x,y,39,.11))
        }else if(k||n===11){
          const small=n===7?k!==3:true
          for(let i=0;i<(small?93:27);i++){
            const x=300+(r()-.5)*(n===6&&k===4?148:362),y=229+(r()-.5)*202
            if(n===7&&k===2)cell(x,y,16,1)
            else if(n===11&&k===2){nucleus(x,y,17);oval(x,y,7,7,red)}
            else if(n===6||n===11)points(x,y,6,6,3,4,purple)
            else cell(x,y,small?9:28,1)
          }
        }
      }
    }else if(family==='V'){
      if(n===1&&k<2)alveoli(!!k)
      else if(n===4){
        if(!k)grid(121,(x,y)=>duct(x,y,57,.6,1,pale))
        if(k===1){grid(74,(x,y)=>cell(x,y,33));vessel(300,225,78,2)}
        if(k===2)epithelium(1,115,0)
        points(284,203,165,126,166,17,'#ffc4c4bb')
      }else{
        vessel(300,223,n===1&&k===3?194:145,n===5&&k===4?13:6)
        if(n===1||n===2&&!k)for(let j=0;j<183;j++){
          const a=r()*6.28,d=n===1?r()*141:181+r()*85
          blood(300+Math.cos(a)*d,223+.8*Math.sin(a)*d,11)
        }
        if(n===2&&k){
          oval(290,223,132,106,red)
          for(let j=0;j<8;j++)wave(193,153+j*19,193,6,k===1?pink:rose,k===1?6:14,j)
          if(k===3)for(let j=0;j<5;j++)vessel(237+r()*124,186+71*r(),17,1)
        }
        if(n===3&&k){
          oval(300,220,139,117,'#8f355d')
          if(k>1)points(528,202,168,209,300,14,k===2?red:'#f5d4c1')
        }
        if(n===5&&k>0){
          oval(236,216,96,107,k===4?pink:'#e9bf86')
          if(k===2)ring(236,216,96,107,rose,17)
          if(k===3)points(228,212,79,88,40,11,purple)
        }
      }
    }else{
      if(n===1||n===8)grid(83,(x,y)=>{
        if(n===1){
          cell(x,y,39)
          if(k===4)points(x,y,12,13,7,11,purple)
          else nucleus(x,y,[14,29,r()*23+9,18][k],k===3?'#251038':ink)
        }else{
          oval(x,y,38,36,['#fffefe','#e78398','#b8dcf1',pale,pink][k],0,rose)
          if(k===3)oval(x,y,30,30,'white')
          if(k===4)oval(x-10,y,24,25,red)
          nucleus(x+(k===3?27:k===4?19:0),y,12)
        }
      })
      if(n===2){
        epithelium(k===2?3:1,k===2?63:155,0)
        if(k===1||k===3)points(303,234,312,81,k===1?26:110,10,ink)
        if(k===4)for(let i=0;i<6;i++)fibres(i*110,185,4)
      }
      if(n===3){
        epithelium(1,69,0)
        points(290,k===1?205:243,111,k===1?51:77,k?205:38,10,ink)
        if(k>=3){points(395,377,94,38,53,12,purple);if(k===4)for(let i=0;i<6;i++)wave(5,368+i*10,609,11,rose,6)}
      }
      if(n===4){
        if(k===3){points(300,210,204,158,430,19,ink);grid(87,(x,y)=>{if(x>153&&x<458&&y>108&&y<319)oval(x,y,19,24,'#fffcf3')})}
        else grid([158,122,102,127,153][k],(x,y)=>{duct(x,y,62);if(k===4)points(x,y,28,23,26,7,'#93648b')})
      }
      if(n===5)for(let j=0;j<6;j++){
        oval(45+101*j,231,45,k===1?66:162,rose)
        if(k!==1){oval(45+101*j,242,28,133,pale);path([42+101*j,363,46+101*j,k===2?121:191],red,6)}
      }
      if(n===6){
        if(k===0)grid(36,(x,y)=>cell(x,y,18))
        else if(k===2)for(let j=0;j<9;j++)for(let i=0;i<12;i++)cell(i*57,37+j*49+11*Math.sin(i),19)
        else grid(118,(x,y)=>duct(x,y,51,k===3?.22:.033,k===4?2:1,k===3?'white':rose))
      }
      if(n===7){
        if(!k)bundle(1)
        else grid(28,(x,y)=>oval(x,y,23,4,ink,k===3?Math.floor(y/52)%2?.69:-.69:Math.atan2(y-225,x-300)+(k===1?1.36:0)))
      }
      if(n===9){
        if(k===0||k===2)for(let j=0;j<19;j++)ring(300,219,6+8*j,5+7*j,k===0?rose:purple,6)
        if(k===1){cell(211,228,77);cell(390,228,77);for(let j=0;j<8;j++)path([260,183+12*j,342,183+12*j],ink,3)}
        if(k===3){oval(316,216,209,153,'#c7daec');points(285,245,81,61,34,13,ink)}
      }
      if(n===10||n===11){
        if(n===10&&k===0)vessel(300,225,132,4)
        if(n===10&&k===1){grid(77,(x,y)=>ring(x,y,31,31,rose,5));ring(300,222,131,99,ink,5)}
        if(n===10&&k===2||n===11&&k===4)points(300,225,192,151,700,5,ink)
        if(n===11&&k===0)path([41,39,67,417],blue,19)
        if(n===11&&k===2)bundle(1)
        if(n===11&&k===3)points(304,207,161,141,221,26,pink)
        points(n===10&&k===1?448:227,201,n===11&&k===1?53:78,69,86,10,purple)
      }
    }
  }
  c.restore()
  for(let i=0;i<1400;i++)oval(r()*600,r()*450,.9,.9,'#662d580d')
}
