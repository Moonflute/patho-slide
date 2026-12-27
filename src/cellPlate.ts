import {random} from './anatomy.ts'

// Offline sectional illustrations, complementary to the raw FIB-SEM series.
// Coordinates are teaching positions on a 600 × 450 artboard, never microns.
// Line weight, colour and local magnification vary with the structure of interest.
type Pt=readonly [number,number]
type Paint=string|CanvasGradient
type Trio=[string,string,string]
const tau=Math.PI*2
const {sin,cos,abs,sqrt,max}=Math
const amber:Trio=['#fff2c4','#e6a965','#944744']
const plum:Trio=['#ead8ed','#987293','#4d354e']
const blue:Trio=['#e9f7ef','#86bbc4','#3d5a7e']
const rose:Trio=['#ffeada','#ed998f','#ab535d']
const aqua:Trio=['#e9f9ec','#67b5ad','#245571']
const ochre:Trio=['#fff5c6','#ebb954','#a4642e']
const dark='#392c50'
export function cellPlate(c:CanvasRenderingContext2D|OffscreenCanvasRenderingContext2D,n:number,k:number){
  const r=random(31+n*768+119*k)
  const delta=(a:number)=>a*(r()*2-1)
  const sign=()=>r()<.5?1:-1
  const around=(a:number,d:number):Pt=>[cos(a)*d,sin(a)*d]
  function paint(col:Paint,line='',w=1){
    c.fillStyle=col;c.fill()
    if(line){c.lineWidth=w;c.strokeStyle=line;c.stroke()}
  }
  function stroke(col:Paint,w:number){
    c.lineWidth=w;c.strokeStyle=col;c.stroke()
  }
  function dot(x:number,y:number,a:number,b:number,col:Paint,t=0,line='',w=1){
    c.beginPath();c.ellipse(x,y,a,b,t,0,tau);paint(col,line,w)
  }
  function shade(x:number,y:number,a:number,p:Trio){
    const g=c.createRadialGradient(x-.32*a,y-.4*a,.02*a,x,y,a*1.02)
    g.addColorStop(0,p[0]);g.addColorStop(.63,p[1]);g.addColorStop(1,p[2]);return g
  }
  function band(y0:number,y1:number,...p:string[]){
    const g=c.createLinearGradient(0,y0,0,y1)
    p.forEach((col,i)=>g.addColorStop(i/(p.length-1),col));return g
  }
  function local(x:number,y:number,t:number,fn:()=>void,s=1){
    c.save();c.translate(x,y);c.rotate(t);c.scale(s,s);fn();c.restore()
  }
  function clip(fn:()=>void){
    c.save();c.clip();fn();c.restore()
  }
  function line(points:Pt[],col:Paint,w:number){
    c.beginPath();c.moveTo(...points[0])
    for(let j=1;j<points.length;j++)c.lineTo(...points[j])
    stroke(col,w)
  }
  // A continuous asymmetric contour, reused for clipping and membrane outlines.
  function contour(x:number,y:number,a:number,b:number,rough=.06,bend=0){
    const phase=tau*r(),w=sin(phase*8)
    const pts:Pt[]=[]
    for(let i=0;i<=144;i++){
      const t=i*tau/144,q=1+rough*(.51*sin(t*3+phase)+.4*sin(t*4-w)+.27*cos(t*7+phase)+.2*sin(t*11+phase))
      pts.push([x+a*q*cos(t),y+b*(q*sin(t)+bend*(.5-cos(t)**2))])
    }
    return pts
  }
  function shape(pts:Pt[]){
    c.beginPath();c.moveTo(...pts[0])
    for(let j=1;j<pts.length;j++)c.lineTo(...pts[j])
    c.closePath()
  }
  function texture(x:number,y:number,a:number,b:number,count:number,size:number,col:string){
    c.fillStyle=col
    for(let j=0;j<count;j++){
      const t=r()*tau,d=sqrt(r()),s=size*(.2+.9*r()**2)
      c.beginPath();c.ellipse(x+a*cos(t)*d,y+b*sin(t)*d,s,s*(.5+.53*r()),t*.62,0,tau);c.fill()
    }
  }
  function haze(base:string,light:string){
    c.fillStyle=base;c.fillRect(-3,-3,606,456)
    for(let j=0;j<260;j++){
      const x=r()*600,y=r()*450,s=12+r()*112
      const g=c.createRadialGradient(x,y,0,x,y,s)
      g.addColorStop(0,r()<.68?light:'#65436a11');g.addColorStop(1,'#faf0e600')
      c.fillStyle=g;c.fillRect(x-s,y-s,2*s,2*s)
    }
  }
  function cytosol(){
    haze('#ecd0bc','#fff6d93d')
    for(let j=0;j<300;j++){
      const x=r()*600,y=r()*450,rad=r()*6
      dot(x,y,.7+rad,.65+rad*.8,'#fff4d853',delta(3),'#8054743c',1.3)
      if(j%2===0)texture(x,y,12,9,36,1.45,'#69325e55')
    }
    texture(300,225,396,346,13000,1.55,'#6133634a')
    texture(300,225,396,346,7800,1.7,'#fffff4ad')
  }
  function capsule(x:number,y:number,s:number,p:Trio,b=1,t=0){
    const d=s>.9?max(.48,.07*s):.3
    dot(x+.08*s,y+.21*s,s*1.07,b*s*1.06,'#5033473c',t)
    dot(x,y,s,b*s,shade(x,y,s,p),t,p[2],d)
    if(s>3)dot(x-s*.22,y-.55*b*s,s*.36,s*.12,'#fffbe997',-.38)
  }
  function ribosome(x:number,y:number,s:number,t=0){
    dot(x+.16*s,y+.3*s,s*1.1,s*.94,'#502d4f57',t)
    dot(x,y,s,s*.8,dark,t)
    dot(x-.46*s*sin(t),y+.46*s*cos(t),s*.63,s*.58,'#65446d',t)
    dot(x-.15*s,y-.47*s,s*.36,s*.14,'#e1cdddab',t)
  }
  function ribosomes(count:number,s:number){
    for(let j=0;j<count;j++){
      const x=r()*618,y=r()*466,t=tau*r(),n=3+Math.floor(6*r()),w=s*n*.52
      for(let i=0;i<n;i++){
        const a=t+i*5.63/n,d=w*(.78+r()*.26)
        ribosome(x+d*cos(a),y+d*sin(a)*.78,s*(.68+r()*.36),a)
      }
    }
  }
  function envelope(pts:Pt[],w:number,outer:string,mid='#f9e5d9'){
    line(pts,outer,w*1.6);line(pts,mid,w*.84)
    line(pts,'#fff3df81',w*.34)
  }
  function nucleus(x:number,y:number,a:number,b:number,t=0,nucleolus=true){
    local(x,y,t,()=>{
      const pts=contour(0,0,a,b,.066)
      shape(pts);paint(shade(0,0,a,['#f3ddeb','#b6a1bb','#7f668c']))
      clip(()=>{
        texture(0,0,a,b,a*b*.32,1.9,'#58355758')
        texture(0,0,a,b,a*b*.12,2.6,'#fceef7ac')
        for(let j=0;j<(a+b)*.65;j++){
          const t=tau*r(),d=j%3?.86+r()*.15:sqrt(r()),u=cos(t)*a*d,v=sin(t)*b*d,s=a*(.03+.11*r())
          shape(contour(u,v,s,.69*s,.48));paint('#5230534b')
          texture(u,v,s,s,s*6,2.23,'#492d5382')
        }
        if(nucleolus){
          const u=a*.21,v=-b*.27,s=b*.19
          shape(contour(u,v,s,s,.2));paint(shade(u,v,s,['#aa809f','#673f70','#442a4a']))
          texture(u,v,s,s,317,s*.105,'#efbfbba8')
          for(let i=0;i<7;i++)dot(u+delta(s*.6),v+delta(s*.6),s*.16,s*.13,'#f7cbc579')
        }
      })
      const lw=Math.min(6,max(2,b*.036))
      envelope(pts,lw,'#503756','#cfadbc')
      for(let j=0;j<142;j+=6+Math.floor(6*r())){
        const [u,v]=pts[j]
        capsule(u,v,lw*1.37,plum,.7,j*tau/144)
      }
    })
  }
  // The crista lumen communicates with the intermembrane space. Alternate
  // origins and vary length and direction without closing off the matrix.
  function mitochondrion(x:number,y:number,scale:number,t:number,folds=13){
    local(x,y,t,()=>{
      const a=210,b=97,bend=.45+delta(.32),offset=(u:number)=>bend*b*(.5-(u/a)**2)
      const outer=contour(0,0,a,b,.059,bend)
      const inner=outer.map(([u,v]):Pt=>[u*.942,v*.88])
      line(outer,'#65334546',19)
      shape(outer);paint('#f8c38e','#823b4b',4)
      stroke('#ffd7b7',1.5)
      shape(inner);paint(band(-b,b,'#8f4255','#c7635d','#ec9380','#b45058'),'#7d3549',5)
      stroke('#ffa280',2)
      clip(()=>{
        texture(0,0,a,b*1.4,3600,2,'#6026437a')
        texture(0,0,a,b*1.4,2600,1.65,'#ffd291cc')
        for(let j=0;j<128;j++){
          const u=delta(a),v=delta(b)+offset(u)
          dot(u,v,1+r()*2,1+r()*2,'#6326429b')
          if(j%7===0)capsule(u,v,3+r()*4,plum)
        }
        for(let j=0;j<folds;j++){
          const u=(j/(folds-1)-.5)*340+delta(3.3),d=sqrt(1-(u/196)**2)*87
          const z=j%2?1:-1,to=offset(u)-z*d*(.19+.6*r()),from=offset(u)+z*d*1.29
          const twist=delta(8),pts:Pt[]=[]
          for(let h=0;h<=32;h++){
            const q=h/32
            pts.push([u+q*twist+2.6*sin(6*q+j*.62)+1.45*cos(13*q),from+(to-from)*q])
          }
          line(pts,'#6b3348',15);line(pts,'#fb956d',10.4)
          line(pts,'#ffde9c',5.3);line(pts,'#f8c388',2.7)
          for(let h=2;h<32;h+=2){
            const [px,py]=pts[h]
            for(const w of [-1,1])dot(px+w*7.6,py,1.8,1.47,'#683343d7')
          }
        }
      })
    },scale)
  }
  function droplets(count:number,s=1){
    for(let j=0;j<count;j++){
      const x=600*r(),y=450*r(),radius=(3+14*r()**2)*s
      capsule(x,y,radius,r()<.72?blue:amber,.88+r()*.12)
    }
  }
  function cisterna(x:number,y:number,length:number,t:number,bow:number,breadth:number,p:Trio,rough=false){
    local(x,y,t,()=>{
      const l=length*.5,arc=(u:number)=>bow*((u/l)**2-.4)+4*sin(u*.041+t*3)+2.6*cos(u*.094)
      const pts:Pt[]=[],lower:Pt[]=[]
      for(let j=-l;j<=l;j+=1.45){
        const w=breadth*(.48+.081*sin(j*.08)+.16*cos(.033*j)+.41*(j/l)**6)
        pts.push([j,arc(j)-w]);lower.push([j,arc(j)+w])
      }
      const wrap=(x:number,dir:number)=>{
        const h=.5*abs(pts.at(x)![1]-lower.at(x)![1])
        return Array.from({length:20},(_,j):Pt=>[pts.at(x)![0]+h*dir*sin(j*Math.PI/20),arc(pts.at(x)![0])-h*dir*cos(j*Math.PI/20)])
      }
      const total=[...pts,...wrap(-1,1),...lower.slice().reverse(),...wrap(0,-1)]
      shape(total);stroke('#522d4650',12)
      paint(band(-22+Math.min(0,bow),22+Math.max(0,bow),p[1],p[0],p[1]),p[2],4.9)
      stroke(p[1],1.7)
      clip(()=>{texture(0,0,l*1.4,25+abs(bow),3*l,1.4,p[2]+'8a')})
      if(rough)for(const side of [-1,1]){
        for(let j=4;j<pts.length-4;j+=5+Math.floor(r()*3)){
          if(r()<.13)continue
          const [u,v]=(side===1?lower:pts)[j]
          ribosome(u,v+side*(4+delta(.76)),3.29,.34*sin(u*.056))
        }
      }
    })
  }
  function erg(){
    ribosomes(70,1.83);droplets(k===2?9:56);nucleus(-103,92,213,279,.16)
    if(!k){
      mitochondrion(452,50,.44,.32)
      mitochondrion(139,400,.5,.7)
      for(let j=0;j<8;j++)cisterna(306+7*j,83+41*j,338+delta(117),.24+j*.031,22+j*1.38,15.75,blue,true)
    }else if(k===1){
      mitochondrion(515,10,.56,-.67)
      mitochondrion(67,424,.49,.36)
      for(let layer=0;layer<4;layer++){
        const pts:Pt[][]=[]
        for(let j=0;j<12;j++){
          const x=116+435*r(),y=77+311*r(),t=tau*r()
          const path:Pt[]=[]
          for(let h=0;h<=50;h++){
            const q=h/50-.5,u=q*189,v=14*sin(q*9+t)+29*q*q
            path.push([x+cos(t)*u-sin(t)*v,y+sin(t)*u+cos(t)*v])
          }
          pts.push(path)
          if(j%3===0){
            const [u,v]=path[23]
            pts.push([[u,v],[u+11,v-18],[u+19,v-24],[u+31,v-28],[u+53,v-30]])
          }
        }
        for(const [col,w] of [['#63385538',32],['#29516e',22],['#88a9bc',17],['#cfebe4',11],['#f1f8e9',4]] as const)
          for(const path of pts)line(path,col,w)
        if(layer<3){c.fillStyle='#efcea952';c.fillRect(0,0,600,450)}
      }
    }else{
      mitochondrion(471,7,.45,.36)
      cisterna(135,139,355,-1.21,24,17,blue,true)
      for(const [x,y,j,s] of [[360,209,13,12],[473,323,9,9],[527,133,7,8],[193,352,14,7],[362,402,6,9],[282,51,7,7],[143,67,6,6],[572,230,5,6]]){
        const pts:Pt[]=[]
        for(let i=0;i<=160;i++){
          const t=i/160*tau*1.36-.16,d=s*(3.3+5.73*i/160)
          pts.push([x+d*cos(t),y+d*sin(t)*.78])
        }
        line(pts,'#5f495b',2.3)
        for(let i=0;i<j;i++){
          const ix=Math.round(9+i*147/j),[u,v]=pts[ix],t=tau*i/j
          c.beginPath();c.moveTo(u,v);c.bezierCurveTo(u+s,v-13,u+delta(41),v+delta(36),u+delta(43),v+delta(52));stroke('#a6604ccc',2.24)
          ribosome(u,v,s*(.9+r()*.24),t)
        }
      }
    }
  }
  function secretory(x:number,y:number,s:number,density:number){
    capsule(x,y,s,amber)
    shape(contour(x,y,s*.71,s*.72,.09))
    paint(density>.58?'#803951d9':'#e28461be')
    texture(x,y,s*.73,s*.72,s*4,s*.15,'#5934549a')
    texture(x,y,s*.71,s*.74,s*3,s*.14,'#fff6c59e')
  }
  function golgi(){
    ribosomes(45,1.79)
    if(k===2){
      // Continuity of the apical membrane and vesicle lumen at exocytosis.
      const rim:Pt[]=[]
      for(let x=-6;x<257;x+=2)rim.push([x,125+7*sin(x*.049)+5*sin(x*.11)])
      for(let j=0;j<=72;j++){
        const a=-2.20-j*(tau-1.263)/72
        rim.push([300+73*cos(a),185+73*sin(a)])
      }
      for(let x=343;x<609;x+=2)rim.push([x,125+4*sin(x*.068)+3*sin(x*.089)])
      shape([[-8,-7],...rim,[610,-7]])
      paint(band(0,146,'#d4e5e9','#f7f7ee'))
      envelope(rim,7,'#365770')
      for(let j=0;j<360;j++){
        const x=r()*600,y=2+r()*91
        dot(x,y,1.1,1.1,'#45617873')
      }
      for(let j=0;j<170;j++){
        const p=r()**.85
        const y=209-p*204,x=300+delta(1)*(25+97*p**3)
        capsule(x,y,1.1+3*r(),j%3===0?amber:plum)
      }
      for(const [x,y,s] of [[100,240,60],[510,207,67],[353,324,51],[244,443,62],[566,378,71],[86,397,54],[222,289,40],[419,463,49]])
        secretory(x,y,s,1)
    }else{
      nucleus(190,625,264,227,.3)
      mitochondrion(18,237,.41,1.01)
      const cx=k?201:291,cy=k?258:224
      for(let i=0;i<7;i++)cisterna(cx+delta(20),cy+100-33*i,(k?193:295)+delta(45),.03,-35-i*3.3,13+1.3*sin(i*1.85),i<2?blue:i<5?aqua:amber)
      for(let j=0;j<90;j++){
        let x=cx+(k?125:178)*sign()+delta(42)
        const y=cy+delta(136)-39
        if(j%6===0)x=cx+delta(126)
        if(abs(x-cx)<(k?109:152)&&y>cy-134&&y<cy+84)continue
        capsule(x,y,4+9*r(),y<cy-48?amber:blue)
      }
      if(!k)cisterna(316,368,264,.18,-28,11,blue,true)
      else{
        const vesicles=[[413,284,32],[562,380,47],[547,211,37],[522,93,43],[394,106,39],[318,31,22],[480,359,23],[437,185,31],[165,35,29]]
        for(const [x,y,s] of vesicles)secretory(x,y,s,r())
      }
    }
  }
  function mito(){
    ribosomes(96,1.73);droplets(64)
    if(k===2){
      nucleus(249,237,108,117,-.51)
      for(let i=0;i<7;i++)cisterna(343,108-i*14,85+delta(24),.36,-16,5,i<4?blue:aqua)
      const mitochondria=[[462,291,.46,-1.24],[378,215,.22,1.28],[357,391,.35,.4],[157,62,.35,-.17],[83,196,.39,1.12],[559,139,.28,1.2],[33,21,.16,.45],[565,313,.17,1.81],[82,422,.45,.24],[514,425,.32,-.24],[428,17,.32,.49],[9,317,.3,1.39],[477,92,.16,1.17],[223,376,.13,.53]]
      for(const [x,y,s,t] of mitochondria)mitochondrion(x,y,s,t,9+Math.round(s*6))
    }else{
      cisterna(531,32,401,.16,-51,14,blue,true)
      cisterna(86,437,403,.26,-19,12,blue,true)
      mitochondrion(36,-17,.65,-.29,10)
      mitochondrion(635,421,.53,-1)
      mitochondrion(300,206,k?1.78:1.27,.39,k?16:11)
    }
  }
  function degradation(){
    ribosomes(69,1.64);droplets(50)
    cisterna(32,255,385,-1.23,-58,19,blue,true)
    cisterna(505,373,304,-.6,62,14,blue,false)
    mitochondrion(579,100,.5,.82)
    const shell=contour(306,215,155,147,k===2?.19:.063)
    shape(shell);paint(shade(284,184,188,k===3?aqua:k===1?amber:plum))
    clip(()=>{
      texture(298,223,160,163,3700,2.24,'#3a2a4859')
      texture(306,223,163,163,2800,1.8,'#fff2c689')
      if(!k){
        for(let i=0;i<62;i++){
          const t=i*2.4,d=18+106*sqrt(i/62)
          const x=315+d*cos(t),y=212+d*sin(t)
          if(r()<.45)capsule(x,y,7+r()*16,r()>.4?plum:amber)
          else texture(x,y,22,21,117,4,'#3a1e4290')
        }
        // Intraluminal membrane whorl.
        for(let i=0;i<5;i++){
          const q=29-i*5
          line(contour(250,220,q,.77*q,.17),'#492e48',2.6)
        }
      }else if(k===1){
        mitochondrion(319,182,.44,.19,8)
        cisterna(273,270,112,.51,-18,13,blue,true)
        cisterna(263,290,85,.51,-17,9,blue,true)
        capsule(205,217,23,blue)
        for(let j=0;j<12;j++)capsule(342+delta(24),259+delta(23),2+r()*7,plum)
      }else if(k===2){
        for(let j=0;j<28;j++){
          const t=2.4*j,d=9+112*sqrt(j/27)
          const u=299+d*cos(t),v=215+d*sin(t),s=17+24*r()
          shape(contour(u,v,s,.71*s,.35));paint(shade(u,v,s,['#c09479','#5f353b','#352037']))
          texture(u,v,s,.71*s,200,3.32,'#ffd48170')
        }
        for(const [u,v,s] of [[338,245,64],[238,169,44],[240,289,27]]){
          for(let j=s;j>4;j-=6){
            const p=contour(u,v,j,j*.8,.12)
            shape(p);paint(j>20?'#e9be89':'#7e4548','#47213c',3.3)
          }
        }
      }else{
        for(let j=0;j<83;j++){
          const a=tau*r(),d=124*r(),x=306+d*cos(a),y=219+d*sin(a)
          texture(x,y,14,9,34,2.2,'#17375299')
        }
      }
    })
    envelope(shell,6.2,'#513556')
    if(k===1)envelope(shell.map(([x,y]):Pt=>[(x-306)*1.103+306,(y-215)*1.103+215]),6.2,'#513556')
  }
  function centriole(x:number,y:number,t:number,s:number){
    local(x,y,t,()=>{
      for(let j=0;j<5;j++){
        const u=4.2*j
        line([[-21,u],[21,u]],'#533952',5)
        line([[-21,u],[21,u]],'#db9b62',3)
        line([[-21,u-1],[20,u-1]],'#fcda94',1.1)
      }
      capsule(21,8,9.1,amber,.56,1.57)
      dot(22,8,2.8,6,'#613448')
    },s)
  }
  function cytoskeleton(){
    // Broad peripheral cell profile with three distinct filament systems.
    const wall=contour(293,227,267,192,.137)
    haze('#f6f0e8','#fffdf6b5')
    shape(wall)
    clip(()=>{
      cytosol();ribosomes(33,1.19)
      for(let i=0;i<5;i++)cisterna(412,168+i*17,104+delta(50),.34,-22,6,i<3?blue:amber)
      for(const [x,y,t] of [[279,79,.36],[457,276,-.92],[179,349,-.24],[93,135,-.81],[344,355,2.62]])
        mitochondrion(x,y,.21,t,9)
      nucleus(224,209,107,98,.13)
      if(!k){
        for(let j=0;j<860;j++){
          const i=Math.floor(r()*143),count=2+Math.floor(r()*17),d=.72+.27*r()
          const f=j%4?.94+r()*.1:.83
          const [x,y]=wall[i],[u,v]=wall[(i+count)%144]
          const a=293+(x-293)*d,b=227+(y-227)*d,h=293+(u-293)*f,l=227+(v-227)*f
          line([[a,b],[h,l]],j%3?'#b138487d':'#963846a8',1+r()*1.25)
          if(j%2===0){
            for(let j=0;j<=8;j++)dot(a+(h-a)*j/8,b+(l-b)*j/8,1.37,1.12,'#fda084')
          }
        }
      }else if(k===1){
        for(let j=0;j<64;j++){
          const t=tau*j/64,p=t+.48+1.25*r(),f=1.03+r()*.43
          const a=106*f,b=91*f
          const pt=wall[Math.round(p/tau*142+delta(23)+144)%144]
          c.beginPath();c.moveTo(224+cos(t)*a,209+sin(t)*b)
          c.bezierCurveTo(224+cos(t+.41)*a,209+sin(t+.41)*b,224+cos(p)*a,209+sin(p)*b,...pt)
          stroke('#62415d9d',4);stroke('#71618c',2.85);stroke('#c7bddacc',.8)
        }
      }else{
        const x=354,y=218
        for(let j=0;j<48;j++){
          const [u,v]=wall[j*3],p=j<24?1:-1
          c.beginPath();c.moveTo(x+delta(17),y+delta(12))
          if(u<238)c.bezierCurveTo(357,y+p*152,u+45,211+166*p,u,v)
          else c.quadraticCurveTo(x+(u-x)*.58+delta(55),y+(v-y)*.44+delta(57),u,v)
          stroke('#295270bb',3.7);stroke('#70bdc7',2.2);stroke('#daf2e6c4',.7)
        }
        centriole(x-11,y-7,-.44,.73);centriole(x+8,y+3,1.21,.81)
      }
    })
    envelope(wall,4.32,'#743952','#e8a786')
  }

  function keratin(x:number,y:number,t:number,s:number){
    local(x,y,t,()=>{
      for(let j=0;j<18;j++){
        const end=delta(170),a=delta(50),b=delta(78)
        c.beginPath();c.moveTo(0,a)
        c.bezierCurveTo(67,a*.53,95,b,249,end)
        stroke('#5f3b5aa4',4.9);stroke('#aa7790',2.9);stroke('#f8bfb2b8',1.13)
      }
    },s)
  }
  function microvillus(x:number,y:number,t:number,s:number,len:number){
    local(x,y,t,()=>{
      const pts:Pt[]=[]
      // The apical membrane is continuous around the tip, open at the base.
      c.fillStyle='#ecd0bc';c.fillRect(-11,-7,22,18)
      for(let j=0;j<=42;j++){
        const a=j/42*Math.PI
        pts.push([-10*cos(a),-len-10*sin(a)])
      }
      pts.unshift([-18,1],[-12,-4],[-10,-12]);pts.push([10,-12],[12,-4],[18,1])
      shape(pts);paint(band(-len,0,'#ecc291','#f6dac1'))
      line(pts,'#78486a',5);line(pts,'#f5c085',2.8)
      for(let j=-2;j<=2;j++){
        line([[j*2.9,-len],[j*2.9+delta(1),3],[j*3.2+delta(8),34]],'#a54258',1.82)
        for(let i=-len+2;i<-5;i+=9)dot(j*2.9,i,.72,.71,'#ffebbe')
      }
      for(let j=0;j<8;j++){
        const a=j*Math.PI/8
        line([[-12*cos(a),-len-12*sin(a)],[-(16+r()*6)*cos(a),-len-(17+r()*8)*sin(a)]],'#7d6669a8',1.42)
      }
    },s)
  }
  function junctions(){
    // All views are perpendicular to the interface. In the basal view the
    // lower compartment is matrix, in the lateral views it is the opposing cell.
    ribosomes(30,1.86)
    if(k===3){
      nucleus(235,-106,207,188,.25)
      mitochondrion(509,98,.37,-.62)
      const basal=(x:number)=>235+3*sin(x*.055)-3*cos(x*.042)
      const rim:Pt[]=Array.from({length:307},(_,i)=>[(i-3)*2,basal((i-3)*2)])
      shape([...rim,[610,466],[-6,466]]);paint(band(235,451,'#faf4e8','#d7dbe4','#eec9c3'))
      for(let j=0;j<143;j++){
        const x=r()*664-31,y=308+r()*153,t=delta(1.41)
        const a=12+r()*68
        local(x,y,t,()=>{
          const p:Pt[]=Array.from({length:41},(_,i)=>[(i-20)*a/20,6*sin(i*.133+j)])
          line(p,j%4?'#a5638296':'#5c597e66',3+r()*3);line(p,'#ffd8cfab',1.32)
        })
      }
      for(let j=0;j<13;j++)line(rim.map(([x,y]):Pt=>[x,y+48+j*1.5+2*sin(.11*x+j)]),j%2?'#46548196':'#a06384c9',3.9)
      for(const x of [85,297,505]){
        keratin(x,195,-1.57,.69)
        const y=basal(x)
        line([[x-63,y-29],[x+61,y-29]],'#633b57',17)
        line([[x-47,y-13],[x+53,y-13]],'#90576a',13)
        for(let i=-42;i<52;i+=15){
          line([[x+i,y-23],[x+i,y+15],[x+i-5,y+24],[x+i-6,y+48]],'#986039',5.7)
          line([[x+i,y-23],[x+i,y+15],[x+i+4,y+26],[x+i+6,y+48]],'#d5844a',3.86)
          line([[x+i-6,y+48],[x+i+delta(31),y+83]],'#6e526a',3.05)
        }
      }
      envelope(rim,6.9,'#523351')
      for(let x=43;x<600;x+=15)if(abs((x-23)%210-67)<53)capsule(x,basal(x),6.3,ochre,.79)
      return
    }
    const mid=(y:number)=>300+2*sin(y*.082)+3.8*cos(y*.04)
    const gap=(y:number)=>k===0&&y<278?4+9*(1+sin(y*.087)):24+.052*max(0,abs(y-219)-82)
    const a=k?0:99
    const sides=[-1,1]
    const fluid:Pt[]=[]
    for(const d of sides){
      const rim:Pt[]=Array.from({length:203},(_,i)=>[mid(a+2.3*i)+d*gap(a+2.3*i),a+2.3*i])
      if(!k){
        rim.unshift([300+328*d,83],[300+161*d,83],[300+62*d,83],[mid(a)+d*(gap(a)+7),85])
      }
      if(d===-1)fluid.push(...rim)
      else fluid.push(...rim.reverse())
      if(k===1){
        for(let j=0;j<43;j++){
          const x=300+78*d,t=delta(45)
          c.beginPath();c.moveTo(x,221+t)
          c.bezierCurveTo(x+51*d,231+delta(35),x+128*d,160+delta(145),x+262*d,219+delta(212))
          stroke('#903144ac',3.02);stroke('#e26c6c',1.87);stroke('#ffcea8',.58)
        }
      }else if(k===2)keratin(300+87*d,226,d===-1?3.14:0,1.13)
      else{
        mitochondrion(300+243*d,288,.36,1.54)
        for(let j=0;j<35;j++){
          const y=192+delta(64)
          c.beginPath();c.moveTo(300+d*40,y)
          c.quadraticCurveTo(300+155*d,146+delta(68),300+342*d,172+delta(21));stroke('#a4465b7d',1.7)
        }
      }
      cisterna(300+d*156,419,d===1?158:139,.12*d,42,12,blue,true)
    }
    if(!k)fluid.push([650,-12],[-17,-12])
    shape(fluid);paint(band(0,450,'#fffbf0','#e6ebed'))
    for(const d of sides){
      const rim:Pt[]=Array.from({length:203},(_,i)=>[mid(a+2.3*i)+d*gap(a+2.3*i),a+2.3*i])
      if(!k){
        rim.unshift([300+328*d,83],[300+161*d,83],[300+62*d,83],[mid(a)+d*(gap(a)+7),85])
        for(let j=0;j<9;j++)microvillus(300+d*(61+31.3*j),83,delta(.08),.84,55+delta(7))
      }
      envelope(rim,6.3,'#613852')
      if(k){
        const x=300+d*65
        if(k===2){
          line([[x,143],[x,304]],'#532f4f',24);line([[x,146],[x,301]],'#7d4764',15)
          line([[x-22*d,138],[x-22*d,313]],'#793559',13)
          line([[x+17*d,159],[x+17*d,288]],'#3b3858',9)
        }
        for(let j=0;j<12;j++){
          const y=143+j*14.54,u=mid(y)+24*d
          const target=mid(y)-d*1
          line([[x+23*d,y],[x,y],[u,y],[u-11*d,y+2],[target,y-3]],k===2?'#974946':'#a06033',5.8)
          line([[x+23*d,y],[x,y],[u,y],[u-11*d,y+2],[target,y-3]],'#fbd494',1.93)
          capsule(u,y,6,k===1?blue:amber)
          capsule(x,y,7.1,k===1?rose:plum)
          capsule(target,y-2,5.1,ochre)
        }
      }
    }
    if(!k){
      for(const y of [126,199,271]){
        const x=mid(y)
        for(const d of sides){
          capsule(x+d*24,y+1,14,blue,.87)
          capsule(x+d*7,y,9.2,amber,1.22)
        }
      }
    }
  }
  function apical(){
    const boundary=k===0?186:306
    shape([[-10,-5],[611,-5],[611,boundary],[-10,boundary]])
    paint(band(2,boundary,'#dae6ea','#faf6e7'))
    line([[-11,boundary],[616,boundary]],'#7b4966',6)
    line([[-11,boundary],[616,boundary]],'#ffc99a',2.8)
    for(let j=0;j<35;j++){
      const x=600*r(),y=boundary+12+52*r()
      c.beginPath();c.moveTo(x-146,y)
      c.bezierCurveTo(x-80,y-32,x+44,y+36,x+156,y);stroke('#a448608e',1.7)
    }
    if(k===1){
      for(let i=-1;i<=8;i++){
        const x=i*78,d=delta(15),length=223+delta(15)
        const pts:Pt[]=[],paths:Pt[]=[]
        for(let j=0;j<=68;j++){
          const f=j/68
          paths.push([x+f*f*(d+34)+13*sin(f*tau)*f,boundary-length*f])
        }
        for(const z of [-1,1]){
          const p=paths.map(([u,v]):Pt=>[u+22*z,v])
          if(z===-1)pts.push(...p)
          else pts.push(...p.reverse())
        }
        const [u,v]=paths[68]
        for(let h=0;h<=30;h++){
          const t=h*Math.PI/30
          pts.splice(69+h,0,[u-22*cos(t),v-22*sin(t)])
        }
        c.fillStyle='#ecd0bc';c.fillRect(x-21,boundary-5,42,12)
        shape(pts);paint('#e7ceaf');line(pts,'#714261',4);line(pts,'#ffcfa3',1.65)
        for(let j=-2;j<=2;j++){
          line(paths.map(([u,v]):Pt=>[u+7*j,v+2]),'#396678',4.1)
          line(paths.map(([u,v]):Pt=>[u+7*j-1,v+2]),'#a3e4e1',1.7)
        }
        centriole(x+9,boundary+29,1.57,1.12)
        line([[x,boundary+50],[x-19,boundary+130]],'#8d4a57',3.43)
      }
    }else{
      const spacing=k?29:32
      for(let j=-1;j<=600/spacing+1;j++){
        const x=j*spacing
        microvillus(x,boundary,k?.12+delta(.063):delta(.023),k?.83:.94,k?210+90*sin(j*.31)+delta(14):124+delta(9))
      }
      mitochondrion(126,boundary+117,.43,-.4)
      mitochondrion(522,boundary+89,.39,.24)
      nucleus(285,556,110,182,.03)
      cisterna(35,boundary+193,287,.04,17,9,blue,true)
      cisterna(487,boundary+211,219,-.41,42,12,blue,true)
    }
    // Insets are transverse teaching sections at a different scale.
    const x=451,y=295,s=117
    dot(x,y+5,s+5,s+5,'#602f5252')
    dot(x,y,s+5,s+5,'#fcfcf9',0,'#516376',2)
    dot(x,y,s-6,s-6,shade(x,y,s,['#fff3d9','#f6d7b3','#e8ad8b']),0,'#7a4262',5)
    stroke('#eaa67c',2)
    if(k===1){
      for(let j=0;j<9;j++){
        const t=tau*j/9
        local(x,y,t,()=>{
          line([[30,0],[62,0]],'#95696e',3.46)
          line([[74,12],[62,27],[59,36]],'#725364',3.54)
          line([[66,-8],[53,-17],[51,-26]],'#843d55',4.85)
          line([[81,-4],[89,-13],[86,-21]],'#843d55',4.41)
          dot(78,11,10,10,'#eff5d9',0,'#305671',4.3)
          dot(73,-7,11,11,'#e4f3e3',0,'#305671',5)
          stroke('#68a3b2',2.5)
        })
      }
      dot(x,y,28,23,'#fff7dab0',0,'#93696d',2)
      for(const z of [-12,12]){
        dot(x+z,y,9.4,9.4,'#d4e9dd',0,'#27566d',5)
        stroke('#72a6b2',2.2)
      }
    }else{
      for(let j=0;j<9;j++){
        const a=tau*j/9
        line([[x+61*cos(a),y+61*sin(a)],[x+107*cos(a+.21),y+107*sin(a+.21)]],'#8e6359',5.25)
      }
      for(let j=-4;j<5;j++)for(let l=-4;l<5;l++){
        const u=17*l+j%2*8.5,v=14.7*j
        if(u*u+v*v>68**2)continue
        capsule(x+u,y+v,6.4,rose)
      }
    }
  }
  function chromosome(x:number,y:number,t:number,side:number,s:number){
    local(x,y,t,()=>{
      const path:Pt[]=[]
      for(let j=-12;j<=12;j++){
        const q=j/12
        path.push([side*(abs(q)**1.36*14+sin(13*q)),q*24+delta(.7)])
      }
      line(path,'#371a45',8.38);line(path,'#724279',6.34)
      for(const [u,v] of path){
        dot(u+delta(.69),v,3.91,1.86,'#65336f',delta(.86),'#46244a',.63)
        dot(u-1.1,v-.81,1.97,.62,'#cfa0c4',-.35)
      }
      capsule(-side*3.7,.36,2.98,amber)
    },s)
  }
  function division(){
    // Five replicated chromosomes in the drawing are a reduced teaching count.
    // Sisters separate at the centromere; each daughter gets the same count.
    haze('#f6eee6','#ffefd5ac')
    const wall:Pt[]=[]
    for(let j=0;j<=240;j++){
      const t=tau*j/240,u=cos(t)
      const indent=k===4?1-.58*Math.exp(-11*u*u):1
      const a=k>=3?271:k===2?231:207
      const b=k>=3?164:194
      wall.push([300+a*u*(1+.012*sin(8*t)),225+b*sin(t)*(k===4?1.23*indent:1)+4*sin(t*7)])
    }
    if(k===5){
      for(const side of [-1,1]){
        const x=300+side*142
        const pts=contour(x,225,131,158,.087)
        shape(pts);clip(()=>{
          cytosol()
          nucleus(x,224,64,78,-.25*side)
          for(let i=0;i<7;i++){
            const t=tau*i/7
            mitochondrion(x+94*cos(t),225+109*sin(t),.114,t+1.5,8)
          }
          centriole(x-76*side,211,1.53,.58)
          for(let i=0;i<4;i++)cisterna(x+61*side,263+i*10,77,-.81*side,12,5,blue)
        })
        envelope(pts,5.63,'#844561')
      }
      return
    }
    shape(wall)
    clip(()=>{
      cytosol();ribosomes(50,1.1)
      for(let i=0;i<16;i++){
        const t=tau*i/16+.08
        if(k===4&&Math.abs(cos(t))<.19)continue
        const radial=k>=3?230:k===2?206:166
        mitochondrion(300+radial*cos(t),225+(k>=3?138:162)*sin(t),.11+r()*.045,t+1.55,7)
      }
      if(!k){
        nucleus(288,214,114,107,.29)
        for(let j=0;j<5;j++)cisterna(353+7*j,321+11*j,85+delta(40),-.26,-16,5,blue)
        centriole(427,207,.08,.81);centriole(407,189,1.58,.79)
      }else{
        if(k===1){
          nucleus(298,225,117,112,.23,false)
          for(const [u,v,t] of [[251,182,-.33],[326,156,.65],[321,224,-.25],[364,260,.55],[260,274,-1.24]]){
            for(const d of [-1,1])chromosome(u+d*3,v,t,d,1.29)
          }
        }
        for(const d of [-1,1]){
          const x=300+d*(k===1?133:k===2?154:195),y=225+d*(k===1?61:0)
          for(let i=0;i<54;i++){
            const t=tau*i/54,len=11+31*r()
            const [u,v]=around(t,len)
            line([[x,y],[x+u,y+v]],'#416880bf',1.19)
          }
          if(k===2||k===3||k===4){
            for(let j=0;j<40;j++){
              c.beginPath();c.moveTo(x,y)
              c.quadraticCurveTo(300-38*d,228+delta(k===4?54:151),300-d*(44+120*r()),226+delta(76))
              stroke('#3992a26c',1.33)
            }
            for(let j=0;j<5;j++){
              const yp=225+(j-2)*(k===2?56:k===3?47:29)
              const xp=300+d*(k===2?4:k===3?82:137)+d*delta(k===2?3:14)
              for(let i=0;i<7;i++){
                c.beginPath();c.moveTo(x+delta(8),y+delta(10))
                c.bezierCurveTo(x-d*32,yp+4+delta(64),xp+d*43,yp+delta(33),xp,yp);stroke('#3163829d',1.67)
              }
              if(k!==4)chromosome(xp,yp,.07*sin(j*32),-d,(k===2?.93:.84)-.12*(j%3))
            }
          }
          centriole(x+6,y-7,1.23,.66);centriole(x-8,y+3,-.29,.63)
        }
        if(k===4){
          for(const d of [-1,1])nucleus(300+d*127,224,67,98,.044,false)
          for(const d of [-1,1])for(let j=0;j<7;j++){
            c.beginPath();c.moveTo(229,225+d*(106+delta(15)))
            c.quadraticCurveTo(300,225+d*(53+delta(9)),371,225+d*(105+delta(15)))
            stroke('#a83553b7',2.1)
          }
        }
      }
    })
    envelope(wall,5.49,'#88455e')
  }
  function inclusions(){
    ribosomes(57,1.64)
    if(k===2){
      nucleus(289,413,128,52,-.15)
      for(let i=0;i<6;i++)cisterna(510,288+i*22,153,-.59,20,7,blue,true)
      for(let i=0;i<5;i++)cisterna(73,307+i*23,174,.51,19,8,blue,true)
      mitochondrion(178,338,.32,.84)
      mitochondrion(432,337,.26,-1.21)
      const area=contour(291,46,240,234,.16)
      shape(area);paint('#faffea','#7d9dad',3)
      clip(()=>{
        for(let j=-1;j<8;j++)for(let l=0;l<9;l++){
          const x=49+j*67+delta(17),y=l*42+delta(14)
          const s=28+r()*21
          shape(contour(x,y,s,s*.85,.12))
          paint(shade(x,y,s,['#fbfbf2','#c3e7e0','#76afc3']),'#6b98a8',1.87)
          texture(x,y,s*.8,s*.7,71,1.94,'#447b9375')
        }
      })
    }else if(!k){
      nucleus(82,284,55,126,.43)
      mitochondrion(108,100,.31,-.84)
      mitochondrion(595,268,.41,1.19)
      mitochondrion(382,433,.29,.33)
      for(const [x,y,s] of [[212,383,43],[572,98,71],[196,163,60],[507,365,47],[245,-12,70],[381,192,169],[265,339,28]]){
        // Neutral lipid core with a single phospholipid monolayer.
        const g=shade(x,y,s,['#fffdef','#fce4a1','#e9ac52'])
        dot(x,y,s,s,g,0,'#8a502e',2.7)
        texture(x,y,s,s,1102,s*.017,'#e0a45140')
        c.beginPath();c.arc(x,y,s*.883,3.34,4.48);stroke('#fffad898',s*.06)
      }
    }else{
      nucleus(29,223,106,121,-.3)
      for(let j=0;j<4;j++)cisterna(240,48+j*21,195,-.11,-23,7,blue,true)
      mitochondrion(539,107,.39,.71)
      mitochondrion(213,424,.33,.37)
      mitochondrion(530,385,.29,-.48)
      if(k===1){
        for(let i=0;i<113;i++){
          const a=i*2.3999,d=198*sqrt(i/113)
          const x=352+d*cos(a)+delta(11),y=264+d*sin(a)*.73+delta(12)
          for(let j=0;j<9;j++){
            const t=tau*j/9,r0=6+5*r(),u=x+r0*cos(t),v=y+r0*sin(t)
            line([[x,y],[u,v]],'#64344bb9',1.77)
            capsule(u,v,2.69+r()*1.6,plum)
          }
          capsule(x,y,3.9,plum)
        }
      }else{
        for(let i=0;i<140;i++){
          const x=338+delta(185),y=252+delta(126)
          local(x,y,delta(3),()=>{
            const s=6+13*r()
            shape(contour(0,0,s,.49*s,.14))
            paint(band(-s*.48,s*.52,'#9a603e','#472833','#251a25'),'#321f27',1.92)
            texture(0,0,s*.94,s*.44,77,1.88,'#ffd58d57')
          })
        }
      }
    }
  }
  if(n!==8&&n!==11)cytosol()
  if(n===4)erg()
  else if(n===5)golgi()
  else if(n===6)mito()
  else if(n===7)degradation()
  else if(n===8)cytoskeleton()
  else if(n===9)junctions()
  else if(n===10)apical()
  else if(n===11)division()
  else if(n===12)inclusions()
}
