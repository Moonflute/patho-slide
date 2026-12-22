import {brushes,smear} from './microscopy.ts'
import {random} from './anatomy.ts'
import type {StudyID} from './foundations.ts'

// Vector teaching plates, drawn in a common 600 x 450 field. A stable seed
// keeps the comparison focused on the selected structure or reaction.
export function plate(c:CanvasRenderingContext2D,id:StudyID,k:number,density:number){
  const family=id[0],n=Number(id.slice(2)),r=random(n*342+family.charCodeAt(0))
  const purple='#542e74',blue='#397ca2',pink='#e7a1b9',red='#bc4864',pale='#f7dbe1',ink='#824982',rose='#ca7595'
  const tau=Math.PI*2
  if(family==='L'&&n>=6)return smear(c,id,k)
  const amount=density/100
  function oval(x:number,y:number,w:number,h:number,color:string,a=0,line='',width=1.4){
    if(w+h>21&&family!=='S')contour(x,y,w,h,a,w+h>200?.028:.084)
    else{c.beginPath();c.ellipse(x,y,Math.max(.2,w),Math.max(.2,h),a,0,Math.PI*2)}
    c.fillStyle=color;c.fill()
    if(line){c.strokeStyle=line;c.lineWidth=width;c.stroke()}
  }
  function path(points:number[],color:string,w=2){
    c.beginPath()
    for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
    c.lineWidth=w;c.strokeStyle=color;c.stroke()
  }
  function ring(x:number,y:number,u:number,v:number,col:string,w=2,a=0){oval(x,y,u,v,'transparent',a,col,w)}
  const {nucleus,stroma,contour,fill,stipple,shade,rbc:blood,acinus:duct}=brushes(c,900+n+family.charCodeAt(0))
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
    for(let i=0;i<97;i++){
      const y=i*5+r()*6-20
      c.save();c.translate(300,y)
      c.rotate(j===0?.035:j===1?r()*1.2-.6:j===2?.4:-.17)
      for(let k=0;k<4;k++)wave(-390,k*1.6,780,4+amount*17+r()*3,j===2?purple:i%3?pink:rose,j===2?.81:1+r()*3,i*.054+.035*k)
      if(i%2===0)oval(r()*550-275,5,14,2.7,purple,-.21)
      c.restore()
    }
  }
  function cell(x:number,y:number,s:number,t=0){
    const color=t===1?'#b6accf':t===2?'#e98496':t===3?'#fffbfd':'#df8eaa'
    const radius=s*(.93+.19*r())
    const rot=r()*6.28
    contour(x,y,radius,radius*(.82+.23*r()),rot,.135)
    fill(shade(x,y,radius,t===3?'#fffefe':'#f2bdc9',color,t===3?'#ecd0d3':'#d788a0'),'#9f476143',1.1)
    if(t!==3)stipple(x,y,s*.89,s*.83,s*1.8,1.57,'#97316e58')
    if(t===3)nucleus(x-.78*s,y+s*.17,s*.24,purple,1.53,.33)
    else nucleus(x+(r()-.6)*.51*s,y+(r()-.4)*.41*s,s*(t===1?.59:.33),purple,rot)
  }
  function vessel(x:number,y:number,s:number,thickness:number,filled=true){
    for(let j=thickness;j>=0;j--){
      const radius=s+j*5
      oval(x,y,radius+4,radius*.8+4,j%2?'#dd8d9c':'#d47792',0,'#84396299',.9)
      for(let i=0;i<radius*.32;i++){
        const a=tau*r()
        nucleus(x+radius*Math.cos(a),y+radius*.8*Math.sin(a),2.5+4*r(),ink,a+1.57,.33,false)
      }
    }
    oval(x,y,s,s*.8,'#fff8f4',0,rose)
    for(let i=0;i<s*.38;i++){
      const a=i*2.4
      nucleus(x+s*Math.cos(a),y+s*.8*Math.sin(a),6,purple,a+1.57,.26,false)
    }
    if(filled)for(let j=0;j<s*.45;j++){
      const t=r()*6.283,h=Math.sqrt(r())*(s-12)
      blood(x+h*Math.cos(t),y+.8*h*Math.sin(t),10)
    }
  }
  function epithelium(rows:number,height:number,flag:number){
    stroma(332,130)
    for(let j=0;j<rows;j++)for(let i=-1;i<18;i++){
      const x=i*37+17+(j%2)*16+r()*6,y=334-(j+.5)*height+Math.sin(x*.024)*11
      const top=j===rows-1
      const flat=rows>2&&top&&flag!==7
      const a=.2*r()-.1,w=flag===7&&top?26:20
      const h=height*(.52+.113*r())
      contour(x,y,w,h,a,.077)
      fill(j===0?'#cc789d':'#ea9aae','#f3c5c685',.81)
      stipple(x,y,w*.85,h*.89,53,1.3,'#87416866')
      nucleus(x+4*r()-2,y+(height*.32*(r()-.5))+(flag===4?height*.15:0),flat?12:10,purple,
        flat?a:1.57+a,flat?.31:.52+r()*.36)
      if(flag===4)for(let q=-17;q<18;q+=1.6){
        path([x+q,y-h*.94,x+q+3+r()*2,y-h-8-r()*9],ink,.87)
      }
    }
    wave(-5,337,615,5,purple,4)
  }
  const bg=id==='H-09'||(id==='H-10'&&k>0)?'#0c1531':id==='H-11'?'#e5e4df':'#fff5f4'
  c.lineJoin=c.lineCap='round';c.fillStyle=bg;c.fillRect(0,0,600,450)
  c.save()
  c.translate(300,225);c.scale(.8+amount*.65,.8+amount*.65);c.translate(-300,-225)
  if('ETMIVP'.includes(family)&&id!=='T-08'&&id!=='P-02'&&id!=='P-03'&&id!=='E-04'&&id!=='E-05'&&id!=='E-07'||id==='L-04'||id==='L-03'||id==='L-05')stroma()
  if(family==='C'){
    contour(300,223,260,183,.02,.077)
    fill(shade(300,223,244,'#fff0e5','#f9d8cd','#e49baf'),'#9e4e6e',2)
    for(let j=0;j<49;j++){
      const a=j*2.4,d=.59+r()*.34,x=300+244*d*Math.cos(a),y=221+174*d*Math.sin(a)
      oval(x,y,14,6,'#c96b80ba',a+1.7,'#9b4b6088',.67)
      stipple(x,y,8,4,7,1.1,'#72264da8')
    }
    stipple(300,223,244,170,1800,1.6,'#90307040')
    points(300,223,236,167,520,1.8,'#d38dab88')
    if(n<9&&n!==6)nucleus(190,225,74,ink)
    if(n===4||n===5){
      if(n===4&&k===2)points(368,222,116,110,173,3.8,purple)
      else for(let i=0;i<6;i++){
        const yy=115+i*36+r()*6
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
        stipple(0,0,157,65,760,2.12,'#83224273')
        for(let j=-138;j<=138;j+=23){
          const d=Math.sqrt(1-(j/155)**2)*66,dir=r()>.47?1:-1,end=dir*d*(.21+r()*.57)
          const fold=[j,-dir*d,j-4,0,j+3,end,j+8,end,j+10,0,j+12,-dir*d*.94]
          path(fold,'#853946',8);path(fold,'#ffc285',k?5:3)
        }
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
    else if(n===3){
      for(let i=0;i<14;i++){
        const x=42+i%4*175+Math.floor(i/4)%2*74,y=34+Math.floor(i/4)*147
        duct(x,y,87,k===1?.25:.139,1,'#fffafb',k===1?'#f3dce2':'#a66999')
        if(k===2)for(let j=0;j<7;j++)nucleus(x+83*Math.sin(j*.89),y+74*Math.cos(j*.89),14,purple,-.89*j,.24)
      }
    }else if(n===4){
      if(k===2)for(let i=0;i<40;i++)cell(i%7*93+28,Math.floor(i/7)*87,49,3)
      else for(let i=0;i<27;i++){
        const x=r()*640-15,y=r()*483-16
        c.save();c.translate(x,y);c.rotate(-.52+r()*.47)
        contour(0,0,85,k?15:9,0,.14);fill('#d7759f90')
        if(k)for(let j=-3;j<4;j++)wave(-69,j*2,129,2,'#ad345f97',1,j)
        nucleus(0,0,18,purple,0,.31);c.restore()
      }
    }
  }else{
    function grid(spacing:number,draw:(x:number,y:number,i:number)=>void){
      let i=0
      for(let y=15;y<502;y+=spacing*.86)for(let x=-spacing*.5;x<670;x+=spacing){
        const u=x+spacing*(.41*(r()-.5)+Math.round((y-15)/(spacing*.86))%2*.51)
        const v=y+spacing*(r()-.5)*.32
        c.save();c.translate(u,v);c.rotate(.32*(r()-.5));c.scale(.86+r()*.31,.86+r()*.31)
        c.translate(-u,-v);draw(u,v,i++);c.restore()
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
      grid(95,(x,y)=>{oval(x,y,53,46,liquid?'#f4becaa1':'#fffefa',r()*.5,rose,4);nucleus(x+46,y,6)})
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
        const ducts:number[][]=[]
        if(k===1){
          const coil=[]
          for(let i=0;i<480;i++){
            const t=i/24,r=24+t*9.37
            coil.push(300+r*Math.cos(t),217+r*Math.sin(t))
          }
          ducts.push(coil)
        }else{
          ducts.push([293,475,278,362,300,245,236,192,154,163,88,59,63,-25],
            [300,245,377,179,458,140,517,22])
          if(k===2)ducts.push([300,245,315,164,294,112,327,-16])
        }
        const d=k===1?.64:1
        for(const pts of ducts)path(pts,'#af5378',70*d)
        for(const pts of ducts)path(pts,'#e489a9',65*d)
        for(const pts of ducts){
          let next=0
          for(let i=2;i<pts.length;i+=2){
            const x=pts[i-2],y=pts[i-1],dx=pts[i]-x,dy=pts[i+1]-y
            const a=Math.atan2(dy,dx),h=Math.hypot(dx,dy)
            for(;next<h;next+=d*(9+r()*5)){
              for(const side of [-1,1]){
                const off=(21+r()*5)*side*d
                const u=x+(dx*next-dy*off)/h,v=y+(dy*next+dx*off)/h
                nucleus(u,v,(6+r()*2)*d,purple,a+1.3+r()*.54,.62)
              }
            }
            next-=h
          }
        }
        for(const pts of ducts)path(pts,'#fffbf3',23*d)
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
        if(k===1&&n<3){
          const smooth=n===1
          grid(smooth?42:76,(x,y)=>{
            const a=smooth?11+13*r():33+5*r()
            contour(x,y,a,a*(.78+.2*r()),tau*r(),.143)
            fill(shade(x,y,a,'#ec95ad','#e7899b','#c96382'),'#fde6db',1.7)
            stipple(x,y,a*.85,a*.76,55,1.2,'#9a295560')
            if(smooth?a>19:r()>.4)nucleus(x+(smooth?0:a*.75),y,smooth?6:8,purple,smooth?r()*tau:1.54,smooth?.92:.46)
          })
        }else{
          const smooth=n===1,heart=n===3
          c.save();c.translate(300,225);c.rotate(smooth?-.14:heart?.19:.074)
          if(heart&&k===1)c.scale(1.78,1.78)
          c.translate(-300,-225)
          const step=smooth?25:heart?49:61
          for(let j=-4;j<450/step+4;j++){
            const y=j*step+r()*6,phase=r()*.91+j*.37
            const base=(x:number)=>y+7*Math.sin(x/87+phase)+3*Math.sin(x/33+phase)
            const w=step*(.82+r()*.14)
            if(k===2&&!heart&&j===4)continue
            const stroke=(offset:number,tone:string,size:number)=>{
              const pts=[]
              for(let i=-110;i<720;i+=3)pts.push(i,base(i)+offset*(1+.065*Math.sin(i*.051+phase)))
              path(pts,tone,size)
            }
            stroke(0,j%3?'#ea8ba2':'#e48099',w)
            for(let l=0;l<33;l++)stroke(w*(r()-.5),l%2?'#ffd5c247':'#9c275336',.33+1.55*r())
            if(!smooth)for(let x=-70+r()*9;x<680;x+=6.8+r()*1.3){
              const h=base(x),b=w*(.43+r()*.06),f=r()*2
              path([x-1,h-b,x+f,h,x+1,h+b],heart?'#ac42785a':'#9b386b72',.91+r())
              path([x+2,h-b,x+3+f,h,x+4,h+b],'#fff5ea58',1)
            }
            for(let x=-50+r()*125;x<675;x+=96+r()*127){
              const h=base(x),v=n===2?h+w*(r()>.5?.4:-.4):h+r()*7-3
              if(heart){
                if(r()<(k===0?.74:.36))path([x-80,base(x-80),x-58,h+8,x-32,h+34,x-15,h+46],'#d86b8c',17)
                const u=x+54,g=base(u),q=w*.48
                path([u-4,g-q,u-5,g-7,u,g-6,u,g+9,u-2,g+9,u,g+q],'#823458',k===2?3.4:1.96)
                oval(x,v,24,10,'#f4b0b7')
                if(k===1)stipple(x,v,23,8,40,1.16,'#99454884')
              }
              nucleus(x,v,smooth?17:13+r()*5,purple,.1*Math.cos(x/61+phase),smooth?.19:heart?.41:.255)
            }
          }
          c.restore()
        }
      }else if(n===6){
        grid(69,(x,y)=>{ring(x,y,25,23,ink,k===1?12:5);nucleus(x,y,k===0?12:6)})
        if(k>1)ring(300,224,251,181,rose,k===3?25:11)
      }else if(n===7)grid(k===2?117:176,(x,y)=>{
        cell(x,y,k===2?37:62)
        for(let j=0;j<14;j++)if(!k||r()>.4)nucleus(x+58*Math.sin(j*.45),y+54*Math.cos(j*.45),7)
      })
      else if(n===5&&k===3)epithelium(1,84,4)
      else{
        // Neuropil, glial nuclei and tapering arborizations at different depths.
        c.fillStyle='#f0c2cc';c.fillRect(-20,-20,640,490)
        for(let i=0;i<1740;i++){
          const x=670*r()-47,y=r()*510-25,a=r()*tau
          c.save();c.translate(x,y);c.rotate(a)
          wave(-50,0,96,4+15*r(),i%3?'#fff6fa40':'#98366532',.46+1.46*r(),r()*tau)
          c.restore()
        }
        for(let i=0;i<(n===4?29:48);i++){
          const x=r()*600,y=r()*450
          oval(x,y,13,12,'#ffefe870')
          nucleus(x,y,5+r()*5,ink,r()*tau)
        }
        function branch(x:number,y:number,a:number,w:number,len:number,depth:number,col:string){
          for(let l=0;l<9;l++){
            a+=.46*(r()-.5)
            const u=x+Math.cos(a)*len/9,v=y+Math.sin(a)*len/9
            path([x,y,u,v],col,w*(1-l*.076))
            x=u;y=v
          }
          if(!depth)return
          for(const sign of [-1,1])branch(x,y,a+sign*(.18+.61*r()),w*.42,len*(.54+r()*.35),depth-1,col)
        }
        if(n===5)grid(155,(x,y)=>{
          const count=[11,4,6][k]
          for(let j=0;j<count;j++)branch(x,y,(j+r())*tau/count,[6,4,2.9][k],37+29*r(),2,'#79366eac')
          oval(x,y,18,16,k===1?'#fff7f3':'#d080a2')
          nucleus(x,y,[12,14,11][k],purple,r()*tau,k===2?.44:.92)
        })
        else{
          const x=226,y=218
          for(let i=0;i<6;i++)branch(x,y,.58+i*.94+r()*.31,32+r()*16,100+55*r(),3,k===3?'#773574':'#ad5b8a')
          path([x,y,295,226,339,232,410,216,477,222,523,219,564,224,620,219],k===2?'#693a92':'#bd7096',7)
          contour(x,y,76,65,-.34,.38);fill('#b0628f')
          stipple(x,y,65,52,470,2.3,'#66306894')
          for(let i=0;i<(k===1?126:77);i++){
            const a=r()*tau,d=32+r()*31
            oval(x+d*Math.cos(a),y+d*.85*Math.sin(a),3+5*r(),1+r()*2,'#51236dbe',a+1.55)
          }
          nucleus(x,y,32,'#e2b3d5',.2,.89,false)
          nucleus(x+6,y-2,8,'#3f194f',.2,.95,false)
        }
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
      if(n===5){
        if(k===1)grid(102,(x,y)=>{
          const count=6+Math.floor(r()*7)
          for(let i=0;i<count;i++)cell(x+17*Math.sin(tau*i/count),y+20*Math.cos(tau*i/count),15,1)
        })
        else for(let j=0;j<6;j++){
          c.save();c.translate(45+101*j,390);c.rotate((r()-.5)*.24)
          const h=193+142*r(),w=18+r()*11
          path([0,33,0,-h],pale,2*w)
          for(let i=0;i<h;i+=12)nucleus(w*(r()-.5),-i,4,ink,1.48,.44)
          path([3,28,6,-h*.47,-4,-h+15],red,5)
          for(let i=0;i<h;i+=17)blood(5-8*i/h,-i,4)
          for(const side of [-1,1])for(let i=-32;i<h;i+=12)cell(side*(w+r()*3),-i,13,k===2?0:1)
          for(let i=0;i<7;i++)cell(w*Math.cos(i*.49),-h-w*Math.sin(i*.49),13,k===2?0:1)
          c.restore()
        }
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
