import {loopRadius} from './renalLoops.ts'
import {cellProbe,nuclearDensity,smearSite,traitAt} from './cytology.ts'
import { D, H, W, clamp, random, section } from './anatomy.ts'
import { changeFor, organLabels, patterns, type TopicCode } from './atlasCatalog.ts'
import { allocateLayer, noise, type Drawing, type Layer } from './slide.ts'

// Teaching volumes, in the same 100 µm coordinate system as the colon.
// The upper bits identify the structure, the low byte specifies the stain
// response. Volume samples and arbitrary slide sections use the same field.
const clear=0, lining=1, collagen=2, muscle=3, lymph=4, plasma=5, red=6, mucus=7,
  gland=8, chief=9, parietal=10, capsule=11, nerve=12, bone=13, pigment=14, fat=15,
  hep=16, pale=17, cartilage=18, colloid=19
const part=(id:number,material:number)=>id*256+material
const sq=(x:number)=>x*x
const rand=random(71395)
const values=Float32Array.from({length:65536},rand)
const hash=(i:number)=>values[i&65535]
const wrap=(x:number)=>x-Math.round(x)
const dist=(x:number,z:number)=>Math.sqrt(x*x+z*z)

// Find the nearest two sites. The distance difference gives a shared wall,
// including at the junction of three sacs. No per-pixel object allocation.
function lobules(){
  let nearest=0,edge=0,key=0
  function sample(x:number,z:number){
    const i=Math.round(x),j=Math.round(z)
    let first=8,second=8
    for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){
      const k=a+b*349
      const d=sq(x-a-.77*(hash(k)-.5))+sq(z-b-.77*(hash(k+201)-.5))
      if(d<first){second=first;first=d;key=k}
      else if(d<second)second=d
    }
    nearest=Math.sqrt(first)
    edge=Math.sqrt(second)-nearest
  }
  return {sample,get r(){return nearest},get edge(){return edge},get seed(){return hash(key+444)}}
}

// Neighbouring alveoli and adipocytes meet along thin curved septa.
// Staggered rows in all three dimensions prevent a tube extending from
// one cut face to the other. Use squared distances until the final pair.
function chambers(){
  let edge=0,nearest=0,key=0
  function sample(x:number,y:number,z:number){
    let first=12,second=12
    const bottom=Math.floor(y)
    for(let j=bottom;j<=bottom+1;j++){
      const w=z-.47*(j&1),back=Math.floor(w)
      for(let k=back;k<=back+1;k++){
        const u=x-.5*((k+j)&1),left=Math.floor(u)
        for(let i=left;i<=left+1;i++){
          const index=i+j*419+k*5323
          const d=sq(u-i+.49*(hash(index+211)-.5))+sq(y-j+.53*(hash(index+95)-.5))+
            sq(w-k+.48*(hash(index+693)-.5))
          if(d<first){second=first;first=d;key=index}
          else if(d<second)second=d
        }
      }
    }
    nearest=Math.sqrt(first)
    edge=Math.sqrt(second)-nearest
  }
  return {sample,get r(){return nearest},get edge(){return edge},get seed(){return hash(key+444)}}
}

export function field(id:TopicCode,altered:boolean,disease=0){
  const type=patterns[id][0]
  const seed=Object.keys(patterns).indexOf(id)*.947
  const lob=lobules(),sacs=chambers()
  // A staggered array of bent tubes, varying radius between neighbours.
  let radius=0,wall=0,randomness=0
  function tube(x:number,z:number,period:number){
    // A bent centreline and independently offset neighbours break up repeated rows.
    const row=Math.round(z/period),u=x/period-(row%2)*.5
    randomness=hash(981+row*311+Math.round(u))
    const key=row*311+Math.round(u)
    radius=dist(wrap(u)-.105*(hash(key+39)-.5),z/period-row-.121*(hash(key+67)-.5))
    wall=.429+.14*(randomness-.5)
  }
  function adipose(x:number,z:number) {
    lob.sample(x*1.47,z*1.47)
    return lob.edge<.044?collagen:fat
  }
  // Select once per section, outside the voxel loop. Each subject owns
  // its geometry. The table must cover every solid topic in the catalogue.
  type Shape=(x:number,y:number,z:number,a:number,b:number,n:number,wave:number)=>number
  const anatomy:Record<Exclude<TopicCode,'HEM-02'>,Shape>={
    'GI-03':(x,y,z,a,b,n,wave)=>{
      const level=y-wave*.48
      if(level>1.42)return clear
      if(level<-1.36)return part(3,level<-1.48?muscle:collagen)
      tube(x+.053*Math.sin(y*4+z),z+.042*Math.sin(y*4+x),.626)
      const r=radius+.04*b+.02*n+Math.max(0,-level-1.17)
      if(altered&&r<.28&&randomness>.42)return part(4,lymph)
      if(r<.12+randomness*.05+Math.max(0,level-1.19)*.72)return part(2,clear)
      if(r<wall)return part(1,b>.08?mucus:lining)
      return b>.13?part(4,lymph):part(3,collagen)
    },
    'GI-04':(x,y,z,a,b)=>{
      // Rete ridges, ducts climbing from submucosal acini and a
      // continuous band of muscularis mucosae.
      const h=y+.18*sq(x*.65)+.19*Math.cos(3*x+z*.6)-.23*a
      if(h>1.41)return clear
      const duct=dist(wrap((x-.27*y)*.61)*1.72,wrap(z*.85)*1.14)
      if(duct<.096&&h>-.83)return part(3,duct<.037?clear:gland)
      if(h>.67+.15*Math.cos(x*8+z*2)+.16*b)return part(1,h>.87?lining:chief)
      if(h< -1.21||Math.abs(h+.088)<.087)return part(4,muscle)
      if(sq(duct)+sq((h+.757)*1.16)<.24){
        sacs.sample(x*3.76,y*4,z*4)
        if(sacs.r<.492)return part(3,sacs.r<.114?clear:mucus)
      }
      return part(2,collagen)
    },
    'GI-05':(x,y,z,a,b,n,wave)=>{
      const level=y-wave*.46,pit=level>.87+a*.42+b*.19
      if(level>1.47)return clear
      if(level<(altered?-.58:-1.42))return part(4,level<-1.48?muscle:collagen)
      tube(x+.067*Math.sin(y*5+z*4),z+.067*Math.sin(y*4+x),altered?.77:.485)
      const r=radius+.043*b+.018*n+Math.max(0,-level-1.21)*.85
      if(r<(pit?.157:.06)+randomness*.046+Math.max(0,level-1.24)*.74)return pit?part(1,clear):clear
      if(r>wall&&level<1.36)return part(4,collagen)
      if(pit)return part(1,mucus)
      return level<-.42+a*.61+b*.34+.086*Math.sin(x*5)?part(3,chief):part(2,b<-.24?gland:parietal)
    },
    'GI-06':(x,y,z,a,b,n,wave)=>{
      // Long funnel, short divided glands at the floor of the pit.
      const h=y-.29*Math.sin(2*x-z*.64)-wave*.34
      if(h>1.21)return clear
      if(h<(altered?-.73:-1.38))return part(4,collagen)
      tube(x+.09*Math.sin(y*3+z),z+.082*h,altered?1.13:.84)
      const funnel=radius-.17*Math.max(h-.78,0)
      if(h>-.22+b*.32){
        if(funnel<.169+.042*h)return part(1,clear)
        if(funnel<.347||h>1.07)return part(1,mucus)
        return part(4,collagen)
      }
      const split=.162*Math.sin(6*y+3*z)
      tube(x+split,z+.128*Math.cos(5*y+x*2),.44)
      if(radius>.45)return part(4,collagen)
      return part(h<-.69+.45*a?3:2,radius<.114?clear:radius<.25?mucus:gland)
    },
    'GI-07':(x,y,z,a,b)=>{
      // Broad leaf-like villi over crypts and glandular lobules.
      const h=y-.19*a-.11*Math.sin(z*2+x)
      if(h<-.85){
        sacs.sample(x*2.97,y*3.43,z*3.15)
        return part(4,sacs.edge<.054?collagen:sacs.r<.117?clear:mucus)
      }
      if(h<-.26){
        tube(x+.056*Math.sin(4*y+z),z,.396)
        return part(3,radius<.105?clear:radius<wall?gland:collagen)
      }
      tube((x+.11*y+.12*Math.sin(4*z+2*y))/.84,(z+.23*x)/1.87,1)
      const level=(h+.26)/(altered?.76:1.49)
      const d=radius+.34*sq(Math.max(0,level-.55)*2.05)+.115*level-.07*a
      if(d>.434&&level>.045)return clear
      return d>.30?part(1,b>.21?mucus:lining):part(2,Math.abs(z+.3*x)<.036?red:collagen)
    },
    'GI-08':(x,y,z,a,b,n,wave)=>{
      const h=y-wave*.46
      if(h<-.98)return part(4,sq(wrap(x/1.23)*2.3)+sq((h+1.49)*2)<1?lymph:collagen)
      if(h<-.42){
        tube(x+.025*Math.sin(7*y),z,.38)
        return part(3,radius<.101?clear:radius<wall?gland:collagen)
      }
      const tip=(h+.42)/((altered?.56:1.72)+.23*Math.sin(3*x+z+seed)+.16*a+.12*b)
      tube(x+Math.sin(y*3+z)*.09,z+.039*Math.sin(y*4),.762)
      const boundary=.392-.073*tip+.12*a-.33*sq(Math.max(0,tip-.78)*4.55)
      if(radius>boundary&&h>-.34)return clear
      if(radius>boundary-.131)return part(1,b>.205?mucus:lining)
      return part(2,radius<.073?pale:n>.29?red:collagen)
    },
    'GI-09':(x,y,z)=>{
      const r=dist(x*.87,z),phi=Math.atan2(z,x)
      const mucosa=.554+.087*Math.cos(5*phi+1.41*y)
      if(r<mucosa||r>1.85)return clear
      if(r<mucosa+.34){
        tube(phi*1.65,y,.36)
        return part(4,radius<.115?clear:radius<.39?gland:mucus)
      }
      const d=dist(wrap(phi*1.75+.11*y)*1.97,r-1.307)+.51*sq(wrap(y*.81))
      return d<.217?part(2,pale):d<.48?part(1,lymph):part(3,r>1.71?muscle:collagen)
    },
    'GI-10':(x,y,z,a,b)=>{
      const h=y-.36*Math.cos(1.82*x+.85*z)-.23*a
      if(h>1.15)return clear
      if(h<-.934)return part(4,Math.abs(wrap((x+z*.48)*2.37))>.425?collagen:muscle)
      if(x>1.038+.286*z+.13*a){
        if(h>.461+.134*Math.cos(8*x+z))return part(1,h>.643?lining:chief)
        return part(2,collagen)
      }
      tube(x-.123*h*Math.sin(1.82*x+.85*z),z+.059*y,.512)
      const r=radius-.83*Math.max(0,h-.93)+.71*Math.max(0,-.68-h)
      if(r<.145)return clear
      if(h>1.034)return part(1,lining)
      return r<wall?part(3,b<-.18?gland:mucus):part(2,collagen)
    },
    'GI-11':(x,y,z,a,b)=>{
      const h=z+.18*Math.cos(x*1.72)+.116*y
      const ganglion=dist(wrap(x*.717)*1.38,h*1.46)
      if(ganglion<.27||Math.abs(h)<.065+.07*b)return part(4,ganglion<.16?chief:nerve)
      lob.sample((h>0?x:y)*2.3,h*2.83)
      if(lob.edge<.083)return part(3,collagen)
      return lob.r<.26?part(2,muscle):part(1,parietal)
    },
    'GI-12':(x,y,z)=>{
      const h=z-.29*Math.sin(1.58*x+.68*y)+.16*sq(y)
      if(h< -1.22||h>1.06)return clear
      if(Math.abs(h+.08)>1.04)return part(4,lining)
      const v=dist(h-.23*Math.cos(1.55*x),Math.abs(y+.2*x)-.27)
      if(v<.145)return part(3,v<.114?red:muscle)
      sacs.sample(x*1.77,y*1.62,z*1.58)
      return sacs.edge<.079||Math.abs(h)<.073?part(2,collagen):part(1,fat)
    },
    'HPB-01':(x,y,z,a,b,n)=>{
      const u=x+.14*y,v=z+.19*Math.sin(y*1.5),r=dist(u,v)
      const vein=r+.061*b+.035*n-.039*Math.sin(4*x+5*z)
      if(vein<.297)return part(1,vein>.269?capsule:b>.27?red:clear)
      const portal=dist(Math.abs(u)-1.53,Math.abs(v)-.93)
      if(portal<.372){
        const duct=dist(Math.abs(u)-1.31,Math.abs(v)-.88)
        const arteriole=dist(Math.abs(u)-1.61,Math.abs(v)-1.159)
        return part(4,duct<.041?clear:duct<.104?gland:arteriole<.092?red:portal<.159?clear:collagen)
      }
      // Short, anastomosing sinusoidal segments. The local cell packing
      // forms the walls. Avoid a fan of spokes around the central vein.
      const theta=Math.atan2(v,u),path=theta*7+2.56*r+3.4*a+1.15*b
      sacs.sample((u+.092*b+.063*Math.cos(path))*4.37,y*4.26,(v-.083*a+.041*Math.sin(path))*4.91)
      const flow=Math.abs(Math.sin(path)+.61*b+.29*n)
      const branch=sacs.edge+.155*n-.16*b
      if(branch<.023+.138*clamp(1.24-flow*1.67)||flow<.127&&r<.59)
        return part(3,n+.4*a>.109?red:b+.42*n<-.165?capsule:plasma)
      if(altered&&sacs.r<.26+sacs.seed*.17+a*.18)return part(2,clear)
      return part(2,hep)
    },
    'HPB-02':(x,y,z,a,b)=>{
      // An acinar field between two terminal venules with a branching
      // portal tract running transversely down its long axis.
      const u=x-.19*y,v=z-.16*Math.sin(x*2+y)
      const vein=dist(Math.abs(u)-1.55,v+.2)
      if(vein<.276)return part(1,vein<.223?clear:capsule)
      const branch=dist(Math.abs(u)-.56*Math.max(0,v+.41),y+.25*Math.sin(z*3))
      if(branch<.365)return part(4,branch<.121?clear:branch<.182?capsule:u<0?gland:collagen)
      const sinus=Math.sin(17*v+4.3*a+Math.sin(5*x)+2*y+1.146*Math.cos(z*9+x*3))+.58*Math.sin(14*y+u*4)+.8*b
      if(Math.abs(sinus)<.274)return part(3,b>.125?red:plasma)
      sacs.sample(u*4.83,y*5.4,v*5.6)
      return part(2,altered&&sacs.r<.37?clear:hep)
    },
    'HPB-03':(x,y,z,a,b)=>{
      sacs.sample((x+.24*y)*.57,y*.69,(z+.21*x)*.69)
      if(sacs.edge<(altered?.22:.064)+b*.053)return part(4,collagen)
      const vessel=dist(wrap((x+.19*y)*.57+.21),wrap(z*.69))
      if(vessel<.096)return part(1,vessel<.063?clear:red)
      return Math.abs(Math.sin(sacs.r*32+y*2)+.51*b)<.18?part(3,plasma):part(2,hep)
    },
    'HPB-04':(x,y,z,a,b)=>{
      // Reticulated folds meet at branching ridges.
      const h=y+.24*Math.cos(x*1.5)-.146*a
      if(h<-.91)return part(4,b>.315?collagen:muscle)
      lob.sample((x+.15*h)*.88,(z+.27*Math.sin(x*2+y))*.66)
      const depth=.255+.562*lob.seed+.123*b-h*.17-lob.edge*2.53
      if(h>1.12+.48*a||h>-.637&&depth<0)return clear
      if(depth<.213||h>1.007+.48*a)return part(2,lining)
      return h>-.04?part(1,collagen):part(3,b>.26?red:pale)
    },
    'HPB-05':(x,y,z)=>{
      const axis=.697*Math.max(0,y+.18),u=Math.abs(x+.152*y)
      const r=dist(u-axis,z-.24*Math.cos(y*2+x)),d=r+.177*axis
      if(d<.482)return part(1,clear)
      if(d<.627)return part(2,lining)
      if(d>1.213)return clear
      sacs.sample(x*3.56,y*4,z*3.56)
      return d>.783&&sacs.r<.42?part(4,sacs.r<.138?clear:mucus):part(3,collagen)
    },
    'HPB-06':(x,y,z)=>{
      const v=z-.21*Math.sin(y*2)
      if(sq(x-.51)+sq(z+.316)+sq(y*.87)<.162)return part(4,pale)
      const duct=dist(x+.81-.38*Math.max(0,y),v-.43)
      if(duct<.267)return part(2,duct<.165?clear:lining)
      sacs.sample(x*2.97,y*2.43,z*2.97)
      const d=sacs.r+.1*(sacs.seed-.5)
      if(d>.469||sacs.edge<.02||Math.abs(wrap((v+x*.2)*.64))<.032)return part(3,collagen)
      return part(1,d<.094?clear:d<.286?parietal:chief)
    },
    'HPB-07':(x,y,z,a)=>{
      const core=sq((x-.28)*.87)+sq(z+.21)+sq(y*.87)
      const duct=dist(x+1.18+.12*y,z-.49)
      if(duct<.229)return part(2,duct<.116?clear:gland)
      if(core<1.024+.26*a){
        const cap=dist(wrap((x+.19*Math.sin(4*y+z))*2.23),wrap((z+.13*Math.cos(7*x-y))*2.02))
        if(cap<.134||Math.abs(y+.42*z)<.065&&Math.abs(x)<.11)return part(3,red)
        return part(4,core>.764?gland:pale)
      }
      sacs.sample(x*2.44,y*2.25,z*2.41)
      return part(1,sacs.edge<.09?collagen:sacs.r<.23?parietal:chief)
    },
    'CV-01':(x,y,z,a,b,n,wave)=>{
      const r=dist(x,z),phi=Math.atan2(z,x)
      const v=r+.031*Math.sin(17*phi+2*y)
      const intima=altered?.28+.209*Math.cos(phi):.064
      if(v<1-intima)return part(1,clear)
      if(v<1)return part(2,capsule)
      if(v<1.546)return part(3,Math.cos(v*61+wave*3)>.57?chief:muscle)
      return v<1.75?part(4,b>.24?red:collagen):clear
    },
    'CV-02':(x,y,z)=>{
      const u=x+.23*Math.sin(y*1.75)
      const r=dist(u*.73,z*1.22)-.147*Math.cos(y*2.35)
      const leaflet=Math.abs(Math.abs(z)-(.34-.388*y-.14*sq(u)))
      const thickness=altered?.24:.098
      if(r<.94&&!(leaflet<.044&&y>-.97&&y<.617))return part(1,clear)
      if(r<1.01)return part(2,capsule)
      if(r<1.01+thickness)return part(3,muscle)
      return r<1.296+thickness?part(4,collagen):clear
    },
    'CV-03':(x,y,z)=>{
      // Y-shaped muscle cells with offset intercalated discs.
      const u=x-.32*y+.12*Math.sin(3*y+z)
      const v=z+.25*Math.sin(1.83*y+x)
      if(dist(wrap((u+y*.36)*.87),wrap(v*.825))<.071)return part(4,red)
      tube(u,v,.543)
      const r=Math.min(radius,dist(wrap((u+.28*Math.sin(y*3+z))/.543),wrap((v+.154)/.543))+.22)
      if(r>.324)return part(3,collagen)
      return Math.abs(wrap(.82*y+.59*randomness+x*.17))<.042?part(1,chief):part(r<.264?2:1,r<.264?parietal:muscle)
    },
    'CV-04':(x,y,z,a)=>{
      // Curved valve cusp tapering from the annulus to a free edge.
      const t=clamp((x+2.24)/4.42)
      const h=y+.61*Math.cos(3.86*t)-.22*z+.183*sq(z)-.129*a
      const d=h/(.711-.566*t+.176*Math.exp(-sq((t-.936)*15)))
      if(Math.abs(d)>1||x>2.179-.19*sq(z)||Math.abs(z)>1.737)return clear
      return Math.abs(d)>.858?part(1,lining):d>.116?part(2,collagen):d>-.486?part(3,cartilage):part(4,parietal)
    },
    'CV-05':(x,y,z,a,b,n,wave)=>{
      const h=y+.153*sq(x)+.21*z+.16*wave
      if(h>1.072||h< -1.07-.45*a)return clear
      if(h>.98)return part(1,lining)
      if(h>.63)return part(2,collagen)
      if(h>.23)return part(3,Math.sin(h*41+z*.71)>0?capsule:collagen)
      if(dist(x+.35*Math.sin(2*z),h+.237)<.238)return part(4,red)
      sacs.sample(x*1.72,y*1.9,z*1.73)
      return part(4,sacs.edge<.056?collagen:fat)
    },
    'HEM-01':(x,y,z,a,b)=>{
      const u=x*.81,v=z+.39*sq(x*.72)-.33,r=Math.sqrt(sq(u)+sq(v)+sq(y*1.13))
      if(r>1.671)return clear
      if(r>1.568)return part(4,capsule)
      if(r>1.493)return part(3,plasma)
      const ring=dist(r-1.075-.42*a,wrap(Math.atan2(v,u)*1.58+.09*y+.134*a)*.74)+.57*sq(wrap(y*1.16))
      if(ring<.177)return part(2,pale)
      if(ring<.36)return part(1,lymph)
      if(r<.787){
        lob.sample(3.14*u+.38*y,2.72*v)
        return part(3,lob.edge<.118?plasma:lob.r>.39?lymph:chief)
      }
      return part(3,chief)
    },
    'HEM-03':(x,y,z,a,b)=>{
      const strut=Math.sin(x*3.18+y)*Math.cos(y*4)+Math.sin(4*y)*Math.cos(z*3.21)+Math.sin(z*3.21)*Math.cos(x*3.18)
      if(strut>1.063+.24*b)return part(3,bone)
      sacs.sample(x*1.83,y*1.81,z*1.83)
      if(sacs.seed>.62&&sacs.r<.46)return part(2,fat)
      if(sacs.seed<.09&&sacs.r<.296)return part(4,sacs.r<.178?chief:parietal)
      return part(1,b>.29?red:lymph)
    },
    'HEM-04':(x,y,z,a,b)=>{
      const h=z+.19*sq(x)+.094*y
      if(h< -1.24)return clear
      if(h< -1.109||Math.abs(wrap(x*.53+.14*y))<.038&&h<-.24)return part(4,capsule)
      const u=x+.18*Math.sin(3*y+z)
      tube(u,h,.981)
      if(dist(wrap(u/1.54+.12),wrap((z+.18*y)/1.42))<.069)return part(2,red)
      if(dist(wrap(u/1.54),wrap((z+.22*y)/1.42))<.237+.074*a+.063*Math.cos(3*y))return part(1,lymph)
      return part(3,radius<.11?plasma:b>.184?chief:red)
    },
    'HEM-05':(x,y,z,a,b)=>{
      const h=z+.12*sq(x)+.124*y
      if(h< -1.39)return clear
      if(h< -1.25)return part(4,capsule)
      lob.sample(x*.81+.23*y,(h+.19*Math.cos(4*y))*.643)
      if(lob.edge<.078&&h<1.04)return part(3,collagen)
      const medulla=lob.r+.125*b
      if(medulla<.258||h>1.229){
        const ring=dist(medulla,y*.68)
        return part(2,ring<.143?Math.cos(ring*97)>0?bone:parietal:pale)
      }
      return part(1,lymph)
    },
    'HEM-06':(x,y,z,a,b)=>{
      const h=z+.314*Math.cos(x*3.67+y*1.46)
      if(h< -1.19||h>1.04)return clear
      if(h<-.984)return part(4,b>.16?mucus:lining)
      const r=dist(wrap(x*.62+.13*y)*1.69,h+.21)+.88*sq(wrap(y*.67))
      if(r<.321)return part(2,pale)
      return r<.633?part(1,lymph):part(3,h<.62?chief:collagen)
    },
    'TH-01':(x,y,z,a,b)=>{
      const r=dist(x*.917,z)
      if(r<.928+.052*Math.sin(14*Math.atan2(z,x)+y))return part(1,clear)
      if(r<1.114)return part(2,b>.26?mucus:lining)
      const band=dist((r-1.462)*2.92,wrap((y+.145*x)*1.17)*1.79)
      if(band<.734&&z> -1.146)return part(4,cartilage)
      if(r>1.586)return clear
      return part(3,r<1.28||z< -1.1?muscle:collagen)
    },
    'TH-02':(x,y,z)=>{
      const d=Math.max(0,y+.536)
      const u=Math.abs(x-.146*y)-.612*d,v=z-.16*Math.sin(2*y+x)
      const r=dist(u,v)+Math.min(.215,.148*d)
      if(r<.538+.08*Math.cos(7*Math.atan2(v,u)+y))return part(1,clear)
      if(r<.693)return part(2,lining)
      if(r<.817)return part(3,muscle)
      sacs.sample(x*1.39,y*1.22,z*1.28)
      return part(4,sacs.edge<.084?collagen:clear)
    },
    'TH-03':(x,y,z,a,b,n)=>{
      // Rounded airspace contours, folded septa with uneven thickness,
      // local vascular profiles, and sparse cells free in the airspace.
      const size=altered?1.27:.773
      const f=noise(3.3*x+1.7*y+3,3.2*z-.71*y),g=noise(z*11-y*5,x*8+y*7)
      const sx=x+.218*a+.211*f+.079*g+.048*n
      const sy=y+.174*noise(4*z-y+9,x*3)+.063*b+.043*g+.015*n
      const sz=z+.195*f+.147*b+.064*g+.042*n
      sacs.sample(sx/size,sy/(size*.883),sz/size)
      const fold=.12+.139*b+.085*n+.089*f+.052*g+.146*Math.max(0,sacs.r-.46)
      const rim=sacs.edge-(altered?.53:1)*fold
      const bridge=a+.49*b-.29*f
      if(rim<0&&bridge<(altered?.205:.418)){
        const vessel=b-.57*g+.6*n
        if(vessel>.174&&rim<-.051)return part(3,vessel>.26?red:plasma)
        return part(2,n>.19||sacs.r>.64&&b>.004?chief:collagen)
      }
      if(rim<.054&&n+.5*g>.285&&sacs.r>.44&&bridge<.26)return part(2,gland)
      return sacs.r<.106+.051*b+.036*n&&sacs.seed>.68?part(4,chief):part(1,clear)
    },
    'TH-04':(x,y,z,a,b)=>{
      const focus=sq(x+.23*y-.36)+sq(z+.14)+sq(y*.85)
      sacs.sample(x*1.42,y*1.28,z*1.51)
      const margin=altered?.205:.074
      if(sacs.edge<margin+.047*b){
        if(b>.142&&sacs.edge<.044)return part(3,red)
        return part(2,collagen)
      }
      if(focus<1.578+a*1.12&&sacs.edge<margin+.368+.23*b)return part(4,sacs.r<.39?chief:lymph)
      return part(1,clear)
    },
    'TH-05':(x,y,z,a,b)=>{
      const h=y+.167*sq(x)+.263*z-.107*a
      if(h>1.176)return clear
      if(h>1.087)return part(1,lining)
      if(h>.86)return part(2,dist(h-.98,z+.29*Math.cos(2*x))<.088?red:collagen)
      if(h>.736)return part(3,capsule)
      sacs.sample(x*1.26,y*1.37,z*1.31)
      return part(4,sacs.edge<.09?b>.22?red:collagen:clear)
    },
    'TH-06':(x,y,z,a)=>{
      // Paired thymic lobes with lobules draining to a common medulla.
      const u=Math.abs(x+.28*y)-.981-.193*z
      const r=sq(u)+sq(z*.617)+sq(y*.74)
      if(r>1.024)return clear
      if(r>.859)return part(4,capsule)
      const septum=Math.abs(wrap(1.27*z+.243*y+u*.386))
      if(septum<.068&&Math.abs(u)>.197)return part(3,collagen)
      return Math.abs(u)<.157+.24*septum&&r<.712?part(2,pale):part(1,lymph)
    },
    'ENT-01':(x,y,z,a)=>{
      tube(x-.24*y,z+.07*y,.591)
      const mushroom=randomness>.808
      const h=y-.49+.086*sq(x)-.24*a
      const d=mushroom?dist(radius,h-.602)-.445:
        radius+.38*h-.412+.17*sq(Math.max(0,h-.473)*3)
      if(h>0&&d>0&&!(mushroom&&radius<.27&&h<.46))return clear
      if(d>-.145&&h>-.247||h>-.162&&radius>.29)return part(1,h>.48&&!mushroom?bone:lining)
      if(h>-.507)return part(2,collagen)
      if(Math.abs(h+.797)<.338&&Math.abs(wrap(x*.52))<.31){
        sacs.sample(x*3.82,y*3.4,z*3.7)
        if(sacs.r<.474)return part(3,sacs.r<.119?clear:mucus)
      }
      lob.sample((h< -1.35?z:x)*2.57,y*2.67)
      return lob.edge<.093?part(2,collagen):part(4,muscle)
    },
    'ENT-02':(x,y,z,a,b)=>{
      const r=dist(x*.891,z)+.064*Math.cos(5*Math.atan2(z,x))
      const crown=clamp(y+.75)
      if(r<.284+.224*crown&&y<.881-.24*Math.cos(5*x))return part(1,b>.17?red:pale)
      if(r<.891+.32*crown&&y<1.19-.16*Math.cos(4*x))return part(2,bone)
      if((y>-.273||r<1.298)&&r<1.472&&y<1.414-.206*Math.cos(4*x)*Math.cos(4*z))return part(3,capsule)
      return y<.22&&r<1.541?part(4,collagen):clear
    },
    'ENT-03':(x,y,z)=>{
      const u=x+.263*y
      const duct=dist(Math.abs(u)-.764*clamp(y+.69),z+.18*Math.sin(3*x))
      if(duct<.25)return part(2,duct<.121?clear:parietal)
      lob.sample(x*.66,z*.71)
      if(lob.edge<.078)return part(3,collagen)
      sacs.sample(x*2.23,(y+.42*x)*1.57,z*2.34)
      if(sacs.edge<.035)return part(3,collagen)
      if(lob.seed>.519&&sacs.r<.447)return part(4,sacs.r<.112?clear:mucus)
      return part(1,sacs.r<.084?clear:chief)
    },
    'ENT-04':(x,y,z,a,b)=>{
      const u=x+.198*Math.sin(z*3+y)
      const branch=Math.min(dist(u,z*.23),dist(Math.abs(u)-.89*z,z*.29))
      const h=Math.min(z+1.212+.224*Math.cos(3*x),branch-.32)
      if(h<0)return clear
      if(h<.181)return part(4,lining)
      sacs.sample((x+.217*y)*.81,y*.88,(z+.24)*.925)
      const d=sacs.r+.17*b
      return d<.248?part(2,pale):d<.473?part(1,lymph):part(3,chief)
    },
    'ENT-05':(x,y,z,a,b)=>{
      const u=x+.25*z
      const r=dist((u+.24*Math.sin(2*y))*.513,(y-.24*u)*.793)
      if(r>1.04||x>1.78&&y>0)return clear
      if(r>.931)return part(1,b>.22?mucus:lining)
      if(r<.353)return part(4,b>.31?collagen:bone)
      tube(u+.26*z,y,.533)
      if(radius<.251&&r<.707)return part(2,red)
      sacs.sample(x*3.23,y*3.14,z*2.76)
      return sacs.r<.397&&r>.66?part(3,mucus):part(2,collagen)
    },
    'ENT-06':(x,y,z)=>{
      const edge=1.89-.148*sq(z)-x
      const d=Math.abs(y+.167*Math.cos(2*z)+.163*x)
      const profile=.31+.307*edge-.96*sq(Math.max(0,.47-edge))
      if(d>profile||edge<0)return clear
      if(profile-d<.139||edge<.152)return part(1,lining)
      if(d<.246&&edge<2.97)return part(2,Math.sin(y*48+x*7)>.26?capsule:collagen)
      sacs.sample(x*3.27,y*3.69,z*3.96)
      return edge>2.27&&y>.49&&sacs.r<.437?part(3,mucus):part(4,muscle)
    },
    'ENT-07':(x,y,z)=>{
      const u=x+.48*Math.sin(1.39*y),v=z-.24*y
      const r=dist(u*.72,v*1.18)
      if(r<.903)return part(1,clear)
      if(r<1.007)return part(2,lining)
      if(r>1.451)return clear
      const phi=Math.atan2(v,u)
      const coil=dist(wrap(phi*1.93+.22*y),wrap(y*.96))
      return coil<.316&&Math.abs(r-1.227)<.167?
        part(4,Math.sin(coil*46+13*r)>0?gland:chief):part(3,collagen)
    },
    'GU-01':(x,y,z,a,b,n)=>{
      const u=x+.117,v=y*.926-.08*x,w=z-.081*y
      const glom=Math.sqrt(sq(u)+sq(w)+sq(v))
      const limit=.845+.08*a+.024*b
      if(glom<limit){
        const shell=limit-glom
        if(shell<.025+.014*n)return part(2,capsule)
        // Bowman's space widens between lobules and closes at the pole.
        const pole=u>.45&&sq(v)+sq(w)<.062
        const gap=.047+.075*b+.062*a+.035*n
        if(!pole&&shell<gap)return part(2,clear)
        if(altered)return part(1,a+.21*n>.19?capsule:b>.23?pale:collagen)
        if(pole&&u>.6){
          const d=dist(v-.042,w+.037)
          return part(1,d<.062?red:d<.09?muscle:gland)
        }
        const d=loopRadius(u+.047*Math.cos(10*w-9*v)+.054*b,v+.049*Math.sin(10*u+6*w),w+.049*Math.cos(10*v-6*u))+.243*n
        if(d<.67)return part(1,n-.21*b>.24?red:d<.326&&b<-.045?clear:plasma)
        if(d<.883)return part(1,capsule)
        if(shell<gap+.084&&d>1.373&&b+a<-.026)return part(2,clear)
        return part(1,d<1.12?chief:b>.208?pale:gland)
      }
      // Proximal profiles have a granular, narrow apical edge. Distal
      // profiles keep a paler wall and a more open lumen.
      const x1=x+.137*Math.sin(y*2.6+z*2)+.113*a+.075*Math.sin(x*3+y*2)
      const z1=z+.18*Math.sin(x*2.6-y*1.8)+.128*b+.068*Math.sin(3*z-y)
      lob.sample(x1*1.87,z1*1.63)
      const distal=lob.seed>.735,id=distal?4:3
      const gap=lob.edge+.057*b-.025*n
      if(gap<.054)return part(id,gap<.022?collagen:capsule)
      const d=.823*lob.r+.177*(.5-.5*lob.edge)+.073*b+.039*n
      if(distal)return part(4,d<.18+.063*a?clear:gland)
      const brush=d-.095*b-.182*n-.071*a
      return part(3,brush<.092?clear:brush<.181?lining:parietal)
    },
    'GU-02':(x,y,z,a,b,n)=>{
      const r=Math.sqrt(sq(x+1.487)+sq(y-.155)+sq(z+.518))
      if(r<.613)return r<.499?part(1,b>.077?red:chief):part(2,r<.567?clear:capsule)
      // Convoluted tubular profiles enter a bundle of straight limbs.
      const u=x-.23*Math.sin(y*3.3+2*z)
      const v=z+.29*Math.sin(y*3+x*2)
      tube(u,v,.723)
      const distal=randomness>.611
      const d=radius+(.18-randomness*.25)*b
      if(d>wall)return part(distal?4:3,d<wall+.038?capsule:collagen)
      return part(distal?4:3,d<(altered?.307:distal?.212:.093+.09*n)?clear:distal?gland:d<.17?chief:parietal)
    },
    'GU-03':(x,y,z,a)=>{
      const edge=sq((x+.274)*.716)+sq(z*.81)+sq(y*.68)-.47*a
      if(edge>(altered?1.642:.928)){
        tube(x+.21*y,z+.164*Math.sin(3*y),.46)
        return part(3,radius<.096?clear:radius<wall?gland:collagen)
      }
      sacs.sample(x*1.24,y*.97,z*1.34)
      if(sacs.edge<.043)return part(4,red)
      return sacs.edge<.114?part(2,capsule):part(1,sacs.r<.29?pale:mucus)
    },
    'GU-04':(x,y,z,a)=>{
      const r=dist(x+.177*y,z)
      const fold=.581+.449*Math.sin(Math.atan2(z,x+.177*y)*5+.71*y)+.091*a
      if(r<fold)return part(1,clear)
      if(r<fold+.171)return part(2,lining)
      if(r<1.543)return part(3,r<1.16?collagen:muscle)
      return r<1.801?part(4,collagen):clear
    },
    'GU-05':(x,y,z,a)=>{
      const crest=.435*Math.sin(4.115*x+1.48*z+.435*Math.sin(z*3))+.147*Math.cos(3*z-x)
      const h=y-crest-.138*a+.143*Math.cos(2*x+z*1.76)
      if(h>1.023)return clear
      if(h>.697)return part(1,h>.923?pale:chief)
      if(y>-.473+.47*crest){
        const v=dist(wrap(x*.854+.314*z),h*.731-.115)
        return v<.134?part(3,v<.09?red:capsule):part(2,collagen)
      }
      lob.sample((y< -1.042?x:z)*1.49,y*2.13)
      return part(4,lob.edge<.123?collagen:muscle)
    },
    'GU-06':(x,y,z)=>{
      const u=x-.27*y
      const r=dist(u*.823,z*1.33)
      const slit=dist(u*.592,(z-.163*Math.sin(3*u))*2.274)
      if(slit<.638)return part(1,clear)
      if(slit<.849)return part(2,lining)
      if(r>1.482)return clear
      sacs.sample(u*2.58,y*2.31,z*2.72)
      if(sacs.r<.46&&r<1.173)return part(4,sacs.r<.149?clear:mucus)
      return part(3,r>1.189?muscle:collagen)
    },
    'AND-01':(x,y,z,a,b)=>{
      const duct=dist(x+.33*y,z-.13*Math.sin(3*y))
      if(duct<.253)return part(2,duct<.161?clear:gland)
      lob.sample((x+.22*Math.cos(2*y+z))*.892,(z+.2*Math.sin(2*y+x))*1.13)
      const fold=lob.edge+.065*Math.cos(18*x+6*z)+.074*b
      if(fold<.113)return part(3,b<-.14?collagen:muscle)
      if(fold<.293)return part(1,fold<.17?chief:gland)
      const body=dist(lob.r,wrap(y*.81+lob.seed))
      if(body<.129)return part(4,Math.cos(body*83)>0?bone:parietal)
      return part(1,clear)
    },
    'AND-02':(x,y,z,a)=>{
      const h=y+.265*Math.sin(x*2+z*1.62)
      if(h<-.861)return part(4,muscle)
      lob.sample(x*.748+.194*y,z*.813+.167*Math.sin(3*y))
      const primary=lob.edge*2.26+h*.13
      lob.sample(1.664*x-.273*y,1.39*z+.22*y)
      const fold=Math.min(primary,lob.edge*1.56+h*.252+.168)
      if(h>1.17+.298*a||fold>.49&&h>-.684)return clear
      if(fold>.31||h>1.035+.298*a)return part(2,lining)
      return h>-.212?part(1,collagen):part(3,pale)
    },
    'AND-03':(x,y,z,a,b)=>{
      tube(x+.146*Math.sin(2*y+z),z+.114*Math.cos(2*y+x),1.438)
      if(radius<.141+.07*b)return part(1,clear)
      if(radius<wall)return part(2,radius<.21?chief:radius<.335?gland:lymph)
      return radius<wall+.029?part(3,capsule):part(4,a>.184?parietal:collagen)
    },
    'AND-04':(x,y,z,a,b,n)=>{
      // Oblique, coiled epididymal duct and a stereociliary border.
      const coil=.427*Math.sin(y*2.843+x*1.12)
      tube(x+.266*Math.cos(y*2.843+z),z+coil,.971)
      if(radius<.246+.07*n)return part(1,b>.284?chief:clear)
      if(radius<.363)return part(2,radius<.292?gland:lining)
      return radius<.443?part(3,muscle):part(4,collagen)
    },
    'AND-05':(x,y,z,a,b)=>{
      lob.sample((x+.17*y+.086*a)/.536,(z-.21*y+.07*b)/.536)
      return lob.edge<.065?part(2,capsule):lob.edge<.15?part(3,muscle):
        lob.edge<.213?part(4,collagen):part(1,a>.1?red:clear)
    },
    'GYN-01':(x,y,z,a,b)=>{
      const h=y+.32*Math.tanh(x*2)+.134*Math.cos(2*z)
      if(h>1.069)return clear
      if(h< -1.05)return part(4,b>.23?muscle:collagen)
      if(x<-.32+.22*z){
        if(h>.439+.114*Math.sin(9*x+z))return part(1,h>.596?lining:chief)
        return part(2,collagen)
      }
      tube(x+.138*Math.sin(y*3),z+.156*Math.cos(y*4+x),.76)
      const r=radius+.138*h-.093*Math.sin(5*y+x)
      if(r<.203)return part(3,clear)
      return r<.362||h>.918?part(3,mucus):part(2,collagen)
    },
    'GYN-02':(x,y,z,a,b)=>{
      const h=y-.176*Math.sin(2*x+z)
      if(h>1.323)return clear
      const phase=y*(altered?7.94:4.32)
      const bend=altered?.263:.127
      if(dist(wrap((x-.127*Math.sin(y*7))*.867+.36),wrap((z+.163*Math.cos(y*7))*.86+.105))<.064)return part(4,red)
      tube(x+bend*Math.sin(phase+z),z+bend*Math.cos(phase+x),.913)
      const r=radius+.089*b+.122*Math.max(0,-h-1.05)
      if(r<.138+.059*Math.sin(phase+x*3))return part(2,clear)
      return r<.292||h>1.21?part(1,gland):part(3,b>.18?chief:collagen)
    },
    'GYN-03':(x,y,z)=>{
      const u=x+.29*y,v=z-.21*y
      const whirl=Math.min(dist((u+.68)*.789,v-.48),dist(u-1.086,(v+.428)*.816)+.308)
      if(dist(u-.56,v+.24)<.171)return part(4,red)
      const band=wrap(whirl*1.383+.216*Math.sin(u*2+v*2)+.16*Math.sin(2*y+3*x-2*v))
      if(Math.abs(band)>.429)return part(3,collagen)
      return Math.abs(wrap(band*4+.31*y))>.24?part(2,muscle):part(1,parietal)
    },
    'GYN-04':(x,y,z,a,b)=>{
      const h=y+.21*Math.cos(z*1.75+x)
      if(h< -1.129)return part(4,muscle)
      const u=wrap((x+.164*Math.sin(2.79*y+z)+.16*z)*.856)*1.169
      const stem=Math.abs(u)
      const fork=Math.abs(stem-.316*Math.max(0,h+.734))
      const twig=Math.abs(stem-.49+.22*Math.sin(4*h+z))
      const d=Math.min(stem,fork+.036,h>.01&&h<.98?twig+.066:1)+.042*h
      if(h>1.249+.42*a||d>.15&&h>-.96)return clear
      if(d>.071||h>1.157+.42*a)return part(2,b>.2?chief:lining)
      return h>-.35?part(1,pale):part(3,collagen)
    },
    'GYN-05':(x,y,z,a,b)=>{
      const large=Math.sqrt(sq((x+.537)*.93)+sq(y)+sq(z-.126))
      const small=Math.sqrt(sq(x-1.277)+sq(y-.178)+sq(z+.691))
      const r=Math.min(large,small*1.847)
      if(r<.821){
        const cumulus=Math.sqrt(sq(x-.085)+sq(y)+sq(z+.157))
        if(cumulus<.305)return part(2,cumulus<.168?parietal:chief)
        return part(1,clear)
      }
      if(r<1.057)return part(2,lymph)
      if(r<1.163)return part(3,capsule)
      return part(4,b>.32?red:collagen)
    },
    'GYN-06':(x,y,z,a,b)=>{
      const h=y+.31*Math.cos(2.23*x+.76*z)-.164*a
      if(h>1.167)return clear
      const d=dist(Math.abs(x-.316*y)-1.04,z+.218*Math.sin(y*3))
      if(d<.158||d<.453&&Math.abs(y)<.32&&b<.124)return part(3,d<.073?pigment:d<.158?lining:fat)
      if(h>.717+.114*Math.sin(9*x))return part(1,h>1.07?bone:lining)
      if(h<-.56)return part(4,adipose(x+.41*y,z))
      return part(2,collagen)
    },
    'GYN-07':(x,y,z)=>{
      const u=x+.122*Math.sin(3*y+z*4),v=z+.143*Math.cos(3.2*y+x*4)
      tube(u,v,.918)
      const stem=radius-.037*Math.sin(6*y+z*3)
      sacs.sample(u*1.66,y*1.74,v*1.71)
      const branch=sacs.r+.082*(sacs.seed-.5)
      const d=Math.min(stem,branch*.79)
      return d<.098?part(3,red):d<.246?part(1,pale):d<.318?part(2,lining):part(4,red)
    },
    'GYN-08':(x,y,z)=>{
      const cs=Math.cos(.41*y),sn=Math.sin(.41*y)
      const u=x*cs-z*sn,v=z*cs+x*sn
      if(dist(u*.96,v)>1.648)return clear
      const vein=dist(u+.641,v+.09),artery=dist(u-.584,Math.abs(v)-.616)
      return vein<.532?part(1,clear):artery<.224?part(2,red):vein<.664||artery<.501?part(3,muscle):part(4,pale)
    },
    'BR-01':(x,y,z,a,b)=>{
      const u=x+y*.1,v=z+y*.19
      const lobule=dist(u+.658,v-.129)+.056*b
      const duct=dist(u-.86,v+.19)+.075*b+.046*a+.024*Math.sin(18*v-9*u+y*4)
      if(duct<.386){
        if(duct<.26&&(!altered||a>.214))return part(2,clear)
        return part(2,duct>.334?chief:gland)
      }
      if(lobule<.932+.38*a){
        // Acini clustered along a narrow intralobular duct.
        const branch=dist(u+.65+.087*Math.sin(4*y),v-.14+.104*Math.cos(4*y))
        sacs.sample((u+.658)*2.32,y*2.57,(v-.129)*2.34)
        if(branch<.109)return part(1,branch<.047?clear:gland)
        const r=sacs.r-.138*(sacs.seed-.5)+.043*b
        if(r<.466 && lobule<.876)return part(1,r<.122+.063*sacs.seed?clear:r>.386?chief:gland)
        return part(3,pale)
      }
      if(lobule<1.11||duct<.56||Math.abs(v)<.506+a)return part(3,collagen)
      sacs.sample((x+.088*b)*1.51,y*1.35,(z+.059*a)*1.53)
      return part(4,sacs.edge<.045+.014*b+.017*a?collagen:fat)
    },
    'BR-02':(x,y,z,a,b)=>{
      const s=clamp((y+.846)*.66)
      const branch=dist(Math.abs(x-.17*y)-1.117*s,z-.145*Math.cos(y*3))
      const d=branch+.176*s
      if(d<.506)return part(2,d<.348&&(!altered||b>.176)?clear:d>.439?chief:lining)
      if(y>-.29&&branch<.986&&z<.18+.106*y){
        sacs.sample(x*2.39,y*2.21,z*2.47)
        if(sacs.r<.43)return part(1,sacs.r<.137?clear:gland)
      }
      if(branch<1.048||Math.abs(z)<.72)return part(3,collagen)
      sacs.sample(x*1.37,y*1.51,z*1.47)
      return part(4,sacs.edge<.061?collagen:fat)
    },
    'BR-03':(x,y,z)=>{
      const u=x+.15*y,v=z+.273*Math.sin(x*2.71+y*2)
      const margin=sq(u*.501)+sq(v*.676)+sq(y*.449)
      if(margin>1.172){
        sacs.sample(x*1.42,y*1.43,z*1.57)
        return part(4,sacs.edge<.053?collagen:fat)
      }
      const slit=dist(u*.143,wrap(v+.219*Math.sin(2*y))*(altered?2.61:1.67))
      if(slit<.26)return part(2,slit<.177?clear:chief)
      if(margin>.682){
        sacs.sample(x*2.96,y*3.15,z*3.16)
        if(sacs.r<.321)return part(1,sacs.r<.091?clear:gland)
      }
      return part(3,margin>1.054?capsule:collagen)
    },
    'EN-01':(x,y,z)=>{
      // Stagger adjacent layers of closed follicles. The nearest wall
      // bounds the acellular colloid, even where two follicles touch.
      const u=x/1.226,v=y/1.079,w=z/1.104
      let edge=Infinity,second=Infinity
      for(let j=Math.floor(v);j<=Math.floor(v)+1;j++){
        const row=w-.39*(j&1)
        for(let k=Math.floor(row);k<=Math.floor(row)+1;k++){
          const col=u-.51*((k+j)&1),i=Math.round(col),key=i+31*j+569*k
          const d=Math.sqrt(sq(col-i+.19*(hash(key+92)-.5))+sq(v-j+.31*(hash(key+7)-.5))+
            sq(row-k+.2*(hash(key+31)-.5)))-.407-.151*hash(key+274)
          if(d<edge){second=edge;edge=d}else if(d<second)second=d
        }
      }
      const rim=Math.max(edge,(edge-second)*.5+.014)
      if(rim<-.083)return part(1,colloid)
      if(rim<-.018)return part(2,lining)
      if(rim<.005)return part(3,capsule)
      return part(4,collagen)
    },
    'EN-02':(x,y,z,a,b)=>{
      const u=x+.32*Math.cos(2*y),v=z-.247*x
      lob.sample(u*.827,v*.761)
      if(lob.edge<.096)return part(3,collagen)
      sacs.sample(x*1.76,y*1.84,z*1.83)
      if(sacs.r<.443&&sacs.seed>.662)return part(4,fat)
      const cord=Math.sin(u*12+v*6)+Math.cos(y*7-v*9)+.723*b
      return Math.abs(cord)<.174?part(2,red):part(1,a>.197?parietal:chief)
    },
    'EN-03':(x,y,z,a)=>{
      const fissure=x-.497+.296*Math.cos(y*2)-.19*sq(z)
      if(fissure>.216)return part(4,a>.208?nerve:pale)
      if(fissure>0)return part(3,Math.cos(z*8)>-.27?colloid:chief)
      lob.sample((x+.31*y)*2.35,(z+.22*Math.sin(2*x+y))*1.42)
      if(lob.edge<.086)return part(2,red)
      if(lob.edge<.144)return part(3,capsule)
      return part(1,lob.seed>.55?parietal:gland)
    },
    'EN-04':(x,y,z,a,b)=>{
      const h=y+.102*sq(x)+.214*z-.173*a
      if(h>1.449)return clear
      if(h>.95){
        sacs.sample(x*2.98,y*3.1,z*3.27)
        return part(1,sacs.edge<.079?collagen:chief)
      }
      tube(x+.113*x*y,z+.094*z*y,.32)
      if(h>-.218)return part(2,radius<.417?pale:red)
      if(h>-.796)return part(3,Math.sin(x*11+y*14+z)+b>.774?red:parietal)
      return part(4,dist(x+.38,z-.12)<.306?red:gland)
    },
    'EN-05':(x,y,z,a,b)=>{
      sacs.sample((x-.245*y)*1.26,y*1.52,(z+.19*y)*1.33)
      const rim=sacs.r+.17*(sacs.seed-.52)
      if(rim<.369)return part(1,b>.184?parietal:chief)
      if(rim<.433)return part(3,pale)
      if(sacs.edge<.068)return part(2,red)
      return part(4,collagen)
    },
    'SK-01':(x,y,z,a,b,n,wave)=>{
      const ridge=.127*Math.sin(7*x+.87*z+.62*Math.sin(z*2))
      const h=y-ridge-.35*wave
      if(h>1.294)return clear
      if(h>.88+ridge*.87)return part(1,h>1.176?bone:h>.999?lining:chief)
      if(h>.484)return part(2,b>.283?red:pale)
      if(y>-.754+wave)return part(3,collagen)
      sacs.sample(x*1.84,y*1.52,z*1.76)
      return part(4,sacs.edge<.069?collagen:fat)
    },
    'SK-02':(x,y,z,a,b,n,wave)=>{
      const root=dist(x-.326*y+.473,z+.168*y)
      const bulb=sq((y+.922)*1.38)+sq(root)
      const h=y-.327*wave
      if(bulb<.124)return part(3,bulb<.027?collagen:chief)
      if(root<.214&&y>-.926&&h<1.166||root<.074&&y>-.931)return part(3,root<.076?pigment:root<.12?bone:lining)
      if(h>1.071)return clear
      if(root<.572&&dist(root-.344,y-.463)<.286){
        sacs.sample(x*3.27,y*3.73,z*3.36)
        if(sacs.r<.508)return part(4,fat)
      }
      const sweat=dist(x-.847+.11*Math.cos(9*y),z+.127*Math.sin(9*y))
      if(sweat<.093&&y>-.629)return part(4,sweat<.043?clear:gland)
      if(dist(sweat,y+.765)<.669){
        const coil=dist(wrap((sweat+.082*Math.sin(z*14))*3.83),wrap((y+.093*x)*3.76))
        if(coil<.356)return part(4,coil<.13?clear:chief)
      }
      return h>.747+.144*b?part(1,lining):part(2,collagen)
    },
    'SK-03':(x,y,z,a,b,n,wave)=>{
      const dome=Math.max(0,1-sq(x*.813)-sq(z*1.04))
      const h=y-.21*wave
      if(h>1.01+.419*dome)return clear
      if(h>.541-.168*dome+.196*b){
        if(altered&&h>.79-.16*dome&&h<.715+.538*dome)return part(1,clear)
        return part(1,h>.839+.39*dome?bone:lining)
      }
      const vessel=dist(wrap((x+.173*Math.sin(z*3))*.794),y+.221*Math.cos(x*2-z))
      if(vessel<.218+.153*b)return part(3,vessel<.081?red:lymph)
      return h<-.861?part(4,adipose(x+y*.53,z)):part(2,collagen)
    },
    'SK-04':(x,y,z,a,b)=>{
      const h=y-.427*Math.exp(-x*x-z*z)-.124*a
      if(h>1.042)return clear
      if(h>.721)return part(1,h>.938?bone:lining)
      tube(x+.191*Math.sin(3*y+z),z+.168*y,.928)
      const depth=(altered?1.537:.792)*(.57+.65*randomness)
      const edge=radius+sq((h-.724)/depth)*.366-.067*b
      if(edge<.384)return part(3,edge<.294?chief:lymph)
      if(h>-.869)return part(2,collagen)
      sacs.sample(x*1.77,y*1.71,z*1.65)
      return part(4,sacs.edge<.068?collagen:fat)
    },
    'MSK-01':(x,y,z,a,b,n)=>{
      const strut=Math.cos(2.89*x)+Math.cos(3.36*z+.44*y)+.773*Math.cos(4.36*y+x)+1.22*a+.53*b
      if(Math.abs(strut)<.473)return n>.224?part(2,pigment):part(1,bone)
      return a>.079?part(3,adipose(x+.27*y,z)):part(4,lymph)
    },
    'MSK-02':(x,y,z,a,b)=>{
      const h=y+.092*sq(x)+.11*z-.063*b
      if(h>1.39)return clear
      if(h>1.106)return part(3,capsule)
      if(h<-.844+.186*a)return part(4,bone)
      tube(x+.084*y,z,.326)
      return radius<.242&&Math.abs(wrap(y*3.94+randomness))<.336?part(2,chief):part(1,cartilage)
    },
    'MSK-03':(x,y,z)=>{
      const u=x+.25*Math.cos(2*y-z),v=z+.17*x
      if(dist(u-.362*y,v-.23)<.189||dist(u-.55,v+.476*y)<.089)return part(3,red)
      lob.sample(u*.526,v*.474)
      if(lob.edge<.073)return part(4,capsule)
      sacs.sample(x*1.53+y*.21,y*1.48,z*1.53)
      return sacs.edge<.064?part(2,collagen):part(1,fat)
    },
    'MSK-04':(x,y,z)=>{
      const u=x+.422*y+.346*Math.sin(z*2.36+y)
      if(dist(u-.51,z+.13*y)<.122)return part(4,red)
      const d=Math.abs(wrap((z+.23*u)*1.38))
      if(d>.416)return part(3,collagen)
      const spindle=dist(wrap(u*4.91),wrap(y*.81+u))
      return spindle<.37?part(2,muscle):part(1,parietal)
    },
    'NM-01':(x,y,z,a,b)=>{
      const u=x+.174*Math.sin(2.82*y),v=z-.178*y
      if(dist(u*.84,v)>1.814)return clear
      lob.sample(u*.951,v*1.15)
      if(lob.edge<.135)return part(4,b>.29?red:collagen)
      if(lob.edge<.206)return part(3,capsule)
      tube(u,v,.157)
      return radius>.161&&radius<.393?part(2,nerve):part(1,pale)
    },
    'NM-02':(x,y,z)=>{
      const u=x+.117*y,v=z-.099*Math.sin(2*y+x)
      if(dist(wrap(u*.67),wrap(v*.73))<.062)return part(4,red)
      lob.sample(u*.649,v*.707)
      if(lob.edge<.063)return part(3,collagen)
      lob.sample(u*2.467,v*2.51)
      if(lob.edge<.054)return part(3,capsule)
      return lob.edge<.161?part(1,muscle):part(2,Math.sin(y*56+lob.seed*6)>.361?muscle:parietal)
    },
    'CNS-01':(x,y,z,a,b)=>{
      const u=x+.264*Math.sin(1.68*z)+.249*a+.173*y+.207
      const fissure=.665*Math.exp(-sq(3.38*u))
      const h=y+.69*sq(Math.abs(u)-1.076)+fissure+.15*z+.136*x+.117*a
      if(h>1.312)return clear
      if(h>.875)return part(1,pale)
      if(h>.381)return part(2,b>.197?chief:gland)
      return h>-.358+.26*fissure?part(3,cartilage):part(4,nerve)
    },
    'CNS-02':(x,y,z)=>{
      // Follow individual folia to their branching white-matter cores.
      const u=x+.142*z+.13*Math.sin(2*z+y)-.181*x*y+.121*Math.sin(2*x+y)
      const h=y+.157*sq(x)+.16*z
      const finger=dist(wrap(u*.948)*1.05,Math.max(0,h-.818-.322*Math.cos(x*3)))
      const branch=dist((Math.abs(u)-.619+.353*h)*.874,Math.max(0,h+.437))
      const envelope=Math.min(finger,.496+.387*h,branch+.036)
      if(envelope>.479)return clear
      if(envelope>.308)return part(1,pale)
      if(envelope>.246)return part(2,hep)
      return envelope>.111?part(3,lymph):part(4,nerve)
    },
    'CNS-03':(x,y,z)=>{
      const r=dist(x*.882,z)
      if(r>1.774||z>.997&&Math.abs(x)<.091*z)return clear
      if(r<.085)return part(2,clear)
      const horn=Math.abs(x)-.372-.431*Math.abs(z)
      const grey=dist(horn,Math.max(0,Math.abs(z)-.796))<(z>0?.346:.193)||Math.abs(z)<.193&&Math.abs(x)<.496
      return grey?z>.451?part(1,gland):part(3,chief):part(4,nerve)
    },
    'CNS-04':(x,y,z)=>{
      const sulcus=.857*Math.exp(-sq(2.83*x+.73*Math.sin(2*z)))
      const h=y+.143*Math.cos(2*x)+.107*z
      if(h>1.16||h< -sulcus-.563)return clear
      if(h>.779)return part(4,collagen)
      if(h>.611)return part(2,capsule)
      if(h<-.421-sulcus)return part(1,lining)
      if(dist(x-.59,h+.219)<.155)return part(1,red)
      tube(x+.242*y+.11*z,z-.277*y,.493)
      return radius<.119?part(3,collagen):clear
    },
    'CNS-05':(x,y,z,a,b)=>{
      const h=y+.117*sq(x)+.216*z
      if(h>1.312)return clear
      const focus=sq((x+.236)*.92)+sq(y-.089)+sq(z*.93)+.5*a+.39*b
      if(focus<(altered?1.351:.521))return part(2,b>.257?red:lymph)
      if(h<-.686)return part(4,nerve)
      return focus<1.742+.643*b?part(3,gland):part(1,pale)
    },
    'EYE-01':(x,y,z,a)=>{
      const r=sq(x*.89)+sq(z)
      const d=(y+.238*r-.743)*1.582
      if(r>3.488||d>.343||d<-.791-.046*r)return clear
      if(d>.14)return part(1,lining)
      if(d>.043)return part(2,capsule)
      if(d<-.699-.046*r)return part(4,gland)
      return part(3,Math.cos(d*43+.18*a)>.244?nerve:pale)
    },
    'EYE-02':(x,y,z)=>{
      const u=x/(1+.217*z)
      const ridge=Math.cos(u*9.681+.29*Math.sin(z*2))
      const h=y+.18*sq(x)+.198*z
      const crest=.363+.792*ridge+.217*Math.sin(2*z)
      if(h>crest+.184)return clear
      if(h>crest-.047)return part(2,h>crest+.093?pigment:lining)
      if(h>-.361)return part(1,ridge>.827?red:pale)
      return h>-.932?part(3,collagen):part(4,muscle)
    },
    'EYE-03':(x,y,z,a,b)=>{
      const h=y-.119*sq(x)-.078*sq(z)+.556*Math.exp(-sq(x*1.323)-z*z)
      if(h>.947||h< -1.165)return clear
      if(h>.681)return part(1,b>.13?chief:pale)
      if(h>-.639)return part(2,h<-.44?nerve:Math.cos(12*h+.713)>.056?lymph:pale)
      if(h>-.745)return part(3,pigment)
      tube(x,y,.319)
      return part(4,radius<.32?red:collagen)
    },
    'EYE-04':(x,y,z)=>{
      const u=x-.23*y,v=z+.09*y,r=dist(u,v)
      if(r>1.531+.096*y)return clear
      if(r<.316)return part(4,dist(Math.abs(u)-.132,v)<.104?red:collagen)
      const septum=Math.abs(wrap(Math.atan2(v,u)*2.8648+.266*y))
      if(septum<.087||r>1.417+.096*y||Math.abs(wrap(r*2.363))<.079)return part(3,chief)
      tube(u,v,.126)
      return radius<.306?part(1,pale):part(2,nerve)
    },
    'EYE-05':(x,y,z)=>{
      const u=wrap((x-.141*y)*.865)*1.156,v=z+.098*sq(x)+.133*Math.sin(2*y)
      if(Math.abs(v)>.793)return clear
      const d=dist(u,v)
      if(d<.163)return part(2,d<.071?clear:gland)
      const sac=dist(dist(Math.abs(u)-.335,v*.716),wrap(y*1.773+.27*Math.sign(u))*.596)
      if(sac<.247&&y<1.161)return sac<.165?part(4,fat):part(1,chief)
      return part(3,collagen)
    },
  }
  const shape=id==='HEM-02'?undefined:anatomy[id]
  function native(x:number,y:number,z:number):number {
    if(!shape){
      // One smear layer. Each address has an independent centre and tilt.
      if(Math.abs(y)>.089)return clear
      const {rx,rr:d,key}=smearSite(x,z)
      const variation=hash(key+981)
      const h=y+.013*(hash(key+7)-.5)+.026*rx*(hash(key+9)-.5)
      if(variation>.969&&d+sq(h*10)<.236)return part(2,chief)
      if(variation<.068&&d+sq(h*10)<.016)return part(3,lymph)
      const r=.335+.097*hash(key+5)
      if(d<r*r&&variation>.148&&Math.abs(h)<(.009+.012*clamp(d*13))*Math.sqrt(1-d/(r*r)))
        return part(1,d<.024+.02*hash(key+11)?plasma:red)
      return part(4,clear)
    }
    const a=noise(x*2+y+seed,z*1.7-y*.72)
    const b=noise(z*6+y*4-seed,x*6+y*3)
    const n=noise(x*19+z*3,y*13+z*21)
    x+=a*.148+b*.034+n*.009
    z+=noise(z*2-y*.65,x*2+y+seed)*.176+b*.029+n*.009
    y+=a*.074+b*.021+n*.008
    const wave=.14*Math.sin(x*5+z*2+seed)+.22*a+.13*b
    return shape(x,y,z,a,b,n,wave)
  }
  // The same coordinates govern the section and the isolated structures.
  const change=altered?changeFor(id):undefined
  const longitudinal=type==='villi'||type==='gastric'||type==='crypt'
  return function sample(x:number,y:number,z:number){
    const code=native(x,y,z),material=code&255
    if(change&&code>>8===change[0]){
      const band=noise(x*2.7+y*.94+seed,z*3.1-y*1.4)+.36*noise(x*11+z*6,y*14+z*12)
      if(band>-.07){
        let m:number=material
        switch(change[2]){
          case 'inflammation':m=band>.03?lymph:plasma;break
          case 'dense':m=chief;break
          case 'scar':m=band>.12?capsule:collagen;break
          case 'edema':m=band>.06?plasma:clear;break
          case 'congestion':m=red;break
          case 'atrophy':m=band>.08?collagen:clear;break
          case 'injury':m=band>.14?lymph:plasma;break
          case 'loss':m=clear;break
          case 'fatty':m=adipose(x+.3*y,z);break
          case 'hyaline':m=bone;break
          case 'plug':m=id==='HPB-05'?pigment:mucus;break
          case 'cleft':if(Math.abs(Math.sin(x*4+z*2.3+y*3)+band)<.215)m=clear;break
        }
        return part(change[0],m)
      }
    }
    if(disease){
      const v=longitudinal?-y:z,t=longitudinal?z:y
      const a=noise(x*2+t*.7,v*2+t),b=noise(x*8+v,t*3+v*9)
      const u=x+.15*Math.sin(v*3+t)+.09*a
      const boundary=sq(u*.72)+sq(v*.87)+sq(t*.69)-a*.27
      // Index 5 is the demonstrable finding, never a photo annotation.
      if(disease===1){
        if(type==='villi'){
          if(code>>8===1||code>>8===2)return part(5,b>.09?lymph:material)
        }else if(type==='liver'){
          if(sq(wrap(u*4)) + sq(wrap(v*4))<.096+a*.14&&material===hep)return part(5,clear)
          if(material===hep&&a>.238)return part(5,lymph)
        }else if(type==='breast'){
          lob.sample(u*1.34,v*1.34)
          if(lob.r<.394&&boundary<1.55)return part(5,lob.r<.264?pale:lymph)
        }else if(type==='lung'){
          if(material===clear&&a+.38*b>-.052)return part(5,b>.018?lymph:plasma)
        }else if(type==='kidney'){
          if((code>>8)>2&&a+.45*b>.054)return part(5,lymph)
        }else if(code&&(material===collagen||type==='crypt'&&material===clear)&&b+.36*a>-.14)return part(5,lymph)
      }else if(boundary<(disease===2?1:1.27+.62*b)){
        if(disease===2){
          if(type==='breast'){
            const slit=Math.abs(wrap((v+.15*Math.sin(4*u+t))/.64))
            return slit<.15?part(5,slit<.049?clear:chief):part(3,collagen)
          }
          if(type==='lung'){
            lob.sample(u*1.6,v*1.5)
            return part(5,lob.edge<.065?lining:lob.seed>.68?adipose(u,v):cartilage)
          }
          if(type==='liver')return part(5,Math.abs(Math.sin(16*u+v*6+t+2*a))<.19?plasma:hep)
          if(type==='kidney')return part(5,Math.abs(b)<.041?plasma:parietal)
          tube(u+.055*b,v+a*.095,type==='gastric'?.83:type==='villi'?.316:.457)
          const lumen=type==='gastric'?.31:type==='villi'?.079:.144
          return radius<wall?part(5,radius<lumen?clear:type==='villi'?mucus:chief):part(3,collagen)
        }
        if(type==='gastric'){
          tube(u+b*.021,v,.164)
          return part(5,radius<.28?mucus:radius<.43?chief:collagen)
        }
        if(type==='liver')return part(5,Math.abs(Math.sin(u*5+v*4+3*a+b))<.15?red:b>.03?chief:hep)
        lob.sample((u+.09*b)*1.78,(v-.13*a)*2.08)
        if(type==='kidney')return part(5,lob.edge<.105?red:pale)
        if(type==='villi')return part(5,lob.edge<.113?collagen:chief)
        if(lob.edge<.1&&b<.14)return part(3,collagen)
        return part(5,lob.r<.19+.21*b?type==='breast'?mucus:clear:chief)
      }
    }
    // Fine vessels wind through stromal bundles in three dimensions.
    if(material===collagen&&type!=='membrane'&&type!=='cartilage'){
      const u=x+.16*Math.sin(2*y+z*4),v=z+.17*Math.sin(y*3+2*x)
      const d=sq(wrap(u*1.82+.25*noise(z*3,y*2))) + sq(wrap(v*1.82+.25*noise(x*3,y*2)))
      if(d<.011)return part(code>>8,d>.007?capsule:noise(y*22+u*33,v*21)>.023?red:plasma)
    }
    return code
  }
}

// R, G, B, nuclear spacing, nuclear radius/spacing, elongation,
// additional simulated carbohydrate / basement membrane signal.
const palette=[
  [255,252,249,0,0,1,0], [211,143,176,.084,.307,1.49,.17],
  [237,182,198,.19,.14,2.31,.23], [218,125,151,.159,.17,2.57,.12],
  [176,128,176,.076,.401,1.14,.06], [251,222,220,0,0,1,.01],
  [224,87,108,0,0,1,.04], [246,220,237,.121,.203,1.72,.98],
  [219,157,188,.102,.303,1.28,.29], [173,122,168,.097,.326,1.24,.16],
  [231,132,149,.128,.237,1.26,.21], [221,152,186,.17,.143,2.15,1],
  [246,222,229,.176,.122,1.72,.15], [230,148,163,.279,.114,1.91,.33],
  [79,46,64,.161,.252,1.33,.03], [254,251,248,0,0,1,.02],
  [225,129,150,.193,.212,1.29,.46], [239,190,213,.133,.238,1.32,.11],
  [203,177,212,.244,.217,1.18,.4], [216,87,113,0,0,1,.86],
]
// Partial, tissue-only colour correction towards the corresponding photographed
// reference fields. Keep the full dynamic range for nuclei and empty lumina.
// Looser bundles in a villus interleave with numerous lymphocytes.
// Keep their nuclei distinct from elongated stromal fibroblast profiles.
const lamina=[238,183,188,.081,.304,1.28,.19]
const thinSeptum=[246,191,206,.123,.217,1.81,.26]
const septum=[228,146,168,.102,.255,1.57,.26]
const proximal=[201,108,144,.137,.232,1.36,.17],brushBorder=[209,129,153,0,0,1,.72]
const distalWall=[219,132,169,.119,.234,1.39,.29],mesangium=[211,135,163,.099,.228,1.64,.27]
const capillary=[246,167,185,.109,.159,2.18,1],loopFluid=[249,195,203,0,0,1,.01]
const septalCell=[208,134,164,.092,.31,1.37,.16]
const erythrocyte=[0,0,0,.079,.36,1]
const periductal=[231,154,181,.17,.159,2.32,.24],myoepithelial=[171,119,163,.096,.281,1.99,.18]
const luminal=[218,158,181,.104,.311,1.39,.31],loose=[230,180,200,.133,.198,1.66,.13]
const hepatocyte=[219,132,161,.172,.238,1.13,.22]
export function cellMaterial(topic:TopicCode,material:number,region:number){
  const type=patterns[topic][0]
  if(topic==='GU-01'){
    if(material===parietal)return proximal
    if(material===lining)return brushBorder
    if(material===capsule)return capillary
    if(material===plasma)return loopFluid
    if(material===gland)return region===1?mesangium:distalWall
  }else if(type==='lung'){
    if(material===collagen)return topic==='TH-03'?septum:thinSeptum
    if(material===chief||material===gland)return septalCell
  }else if(type==='breast'){
    if(material===collagen)return periductal
    if(material===chief)return myoepithelial
    if(material===gland)return luminal
    if(material===pale)return loose
  }else if(type==='villi'&&material===collagen&&region===2)return lamina
  if(material===hep)return hepatocyte
  return palette[material]
}
const tint:Record<string,number[]>={
  gastric:[-21,-27,-21],villi:[-10,-24,-21],liver:[-25,-38,-31],kidney:[-9,-22,-16],
  lung:[-8,-18,-12],breast:[-8,-9,-7],acini:[-15,-19,-7],brain:[-8,2,4],
  lymph:[-15,-19,-9],skin:[-12,-16,-9],lining:[-12,-18,-10],bundle:[-7,-17,-16],
}
export function prepareOrgan(view:Drawing,previous?:Layer){
  if(!view.topic)throw Error('Missing anatomical field')
  const {w,h,topic}=view
  const {layer,step,reuse,dx,dy,start,end,unchanged}=allocateLayer(view,previous)
  const {data,pas,kinds,cells,depths}=layer
  const plane=section(view)
  const sample=field(topic,!!view.altered,view.disease)
  const type=patterns[topic][0]
  const probe=cellProbe()
  const blood=type==='blood'
  const [dr,dg,db]=tint[type]??[-10,-14,-7]
  function rows(from:number,to:number) {
    if(unchanged)return
    for(let j=from;j<to;j++){
      const copy=reuse&&start<end&&j+dy>=0&&j+dy<h
      if(copy){
        const dest=j*w+start,src=(j+dy)*w+start+dx,stop=src+end-start
        data.set(reuse.data.subarray(4*src,4*stop),4*dest)
        layer.affinity.set(reuse.affinity.subarray(src,stop),dest)
        pas.set(reuse.pas.subarray(4*src,4*stop),4*dest)
        cells.set(reuse.cells.subarray(src,stop),dest)
        kinds.set(reuse.kinds.subarray(src,stop),dest)
        depths.set(reuse.depths.subarray(src,stop),dest)
      }
      const v=view.v+(j-h*.5)*step
      const y=plane.y-v*plane.sin,across=plane.z+v*plane.cos
      if(!view.wide&&Math.abs(y)>H+.00001)continue
      for(let i=0;i<w;i++){
        if(copy&&i===start){i=end-1;continue}
        const u=view.u+(i-w*.5)*step
        const x=plane.ca*u+plane.sa*across,z=plane.ca*across-plane.sa*u
        if(!view.wide&&(Math.abs(x)>W+.00001||Math.abs(z)>D+.00001))continue
        const code=sample(x,y,z),material=code&255
        const k=j*w+i,at=4*k
        kinds[k]=cells[k]=code>>8
        if(material===clear||material===fat){
          data[at]=pas[at]=254
          data[at+1]=pas[at+1]=252
          data[at+2]=pas[at+2]=250
          data[at+3]=pas[at+3]=255
          continue
        }
        const p=cellMaterial(topic,material,kinds[k])
        const core=p===lamina
        // All frequencies, not just the outline and region IDs, belong to
        // the specimen. None of the following uses slide (u,v) coordinates.
        const a=noise(x*11+y*6,z*11-y*8),b=noise(x*39-z*7,y*31+z*27)
        const c=noise(z*103-y*41,x*99+y*53),grain=noise(x*213+y*126,z*239-y*173)
        const wash=noise(x*1.37+3-y*.91,z*1.19+y*.66)
        depths[k]=a+b*.4
        if(blood){
          const {rr,rx,rz,key}=smearSite(x,z)
          const tint=12*a+17*b+19*c+14*grain+14*(hash(key)-.5)
          // Approximate transmission through the biconcave profile. The
          // plasma-coded centre is a thin zone, not a hole through the cell.
          const centre=clamp((.059-rr+.009*b)*20)
          const edge=clamp((rr-.109)*10)
          let r=191+47*centre+28*edge,g=138+76*centre+37*edge,blue=154+51*centre+30*edge
          if(kinds[k]===2){
            const q=hash(key+302),cx=rx+.055*a,cy=rz+.042*b
            const d1=sq(cx+.17)+sq(cy+.12),d2=sq(cx-.17)+sq(cy+.06),d3=sq(cx-.04)+sq(cy-.21)
            const chrom=q<.35?rr+.023*b:Math.min(d1,d2,d3)+.013*b
            const nucleus=clamp(((q<.35?.108:.029)-chrom)*110)
            const granule=clamp((c+.33*grain-.16)*4)
            r=210-133*nucleus-51*granule;g=187-149*nucleus-76*granule;blue=211-87*nucleus-41*granule
          }else if(kinds[k]===3){r=132;g=90;blue=160}
          data[at]=r+tint;data[at+1]=g+tint;data[at+2]=blue+tint
          // Without the red counterstain, erythrocytes are much paler.
          const fade=kinds[k]===1?.73:.08
          pas[at]=r+tint+(249-r)*fade;pas[at+1]=g+tint+(239-g)*fade;pas[at+2]=blue+tint+(247-blue)*fade
          data[at+3]=pas[at+3]=255
          continue
        }
        const fibres=material===collagen||material===muscle
        let nucleus=0,small=0
        if(p[3]){
          const atypical=view.disease===3&&kinds[k]===5
          const {key,d,r2,spot}=probe(x,y,z,p,a,b,fibres&&!core,atypical)
          if(d<1.42&&traitAt(key+851)>.045+.093*wash){
            const clumps=noise(x*121+y*83+17,z*167-y*47+x*26)
            nucleus=nuclearDensity(d,key,spot,c,grain,clumps,material===lymph,atypical)
            if(nucleus>.1)depths[k]=traitAt(key+52)-.5
          }
          // A thin perinuclear halo gives way to granular cytoplasm.
          const shell=r2+.041*b+.031*c
          small=(clamp((2.45-d)*.74)-.38)*20+18*(traitAt(key+13)-.5)
          if(material===mucus||material===lining&&type==='villi'){
            if(material===mucus||traitAt(key+363)>.81)small+=clamp((.222-shell)*8)*46-15
            small-=clamp((shell-.182)*14)*13
          }else if(material===hep||material===parietal||material===pale||p===luminal){
            const border=clamp(1-Math.abs(shell-.249)*11)
            small+=border*(material===hep?33:20)+21*grain+13*c
          }
        }
        const density=fibres?noise(x*8+y*4,(z-y*.86)*86+a*4.3+x*13):noise(x*23+y*18,z*22+a*3.72+x*8-y*12)
        if(fibres){
          const bundle=wash*.29+.051*a+.013*b
          const strand=noise(x*12+z*4,(y*.71+z*.84+bundle)*121+x*14)
          const slit=clamp((density+.89*strand-.41)*3)
          small+=strand*(core?29:55)+slit*(p===periductal?69:41)
        }else if(material===red){
          // Clustered, anucleate erythrocyte profiles and a pale centre.
          const {r2}=probe(x,y,z,erythrocyte,a,b,false)
          small+=clamp((.122-r2)*9)*43+clamp((r2-.211)*7)*91-16
        }
        if(p===brushBorder)small+=96*c+67*grain+83*b
        if(p===proximal)small+=c*34+26*grain+19*density
        if(p===capillary)small+=19*grain-8
        if(topic==='GU-01'||topic==='TH-03'){
          if(nucleus>.01)nucleus=clamp(nucleus*(1.12+.19*a+.12*b))
          if(material!==red&&material!==collagen&&material!==capsule&&material!==plasma)
            small+=18*(noise(z*78+y*14,x*65+y*73-z*47)+grain)
        }
        const variation=material===colloid?13*a+7*b+7*c+11*grain+35*wash:
          small+47*a+39*b+38*c+39*grain+46*density+34*wash
        const blend=1-nucleus
        const r=(p[0]+dr+variation*.67)*blend+(52+21*c+15*b)*nucleus
        const g=(p[1]+dg+variation)*blend+(29+17*c+9*grain)*nucleus
        const blue=(p[2]+db+variation*.78)*blend+(97+32*c+17*a)*nucleus
        data[at]=r;data[at+1]=g;data[at+2]=blue
        if(material===collagen||material===capsule)
          layer.affinity[k]=128+Math.round(127*clamp((.78+density*.38+b*.22)*blend))
        else if(material===cartilage)layer.affinity[k]=128
        else if(material===mucus||material===lining&&type==='villi'&&small>18)
          layer.affinity[k]=Math.round(127*clamp((.78+a*.33+b*.28)*blend))
        const signal=p[6]*(1-b*.7)*blend
        pas[at]=r-27*signal-28*nucleus
        pas[at+1]=g-148*signal+8*nucleus
        pas[at+2]=blue-47*signal+19*blend
        data[at+3]=pas[at+3]=255
      }
    }
  }
  return {layer:{...layer,names:organLabels(topic)},rows}
}
