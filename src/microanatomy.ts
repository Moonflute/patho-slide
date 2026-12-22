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
  function native(x:number,y:number,z:number) {
    if(type==='blood'){
      // One smear layer. Each address has an independent centre and tilt.
      if(Math.abs(y)>.089)return clear
      const v=z/.106,j=Math.round(v),u=x/.109+.48*j,i=Math.round(u)
      const key=i+311*j,rx=u-i+.18*(hash(key+39)-.5),rz=v-j+.21*(hash(key+47)-.5)
      const variation=hash(key+981)
      const h=y+.013*(hash(key+7)-.5)+.026*rx*(hash(key+9)-.5)
      const d=rx*rx+rz*rz
      if(variation>.963&&d+sq(h*10)<.238)return part(2,chief)
      if(variation<.096&&d+sq(h*10)<.023)return part(3,lymph)
      const r=.344+.069*hash(key+5)
      if(d<r*r&&variation>.148&&Math.abs(h)<(.009+.012*clamp(d*13))*Math.sqrt(1-d/(r*r)))
        return part(1,d<.028?plasma:red)
      return part(4,clear)
    }
    const a=noise(x*2+y+seed,z*1.7-y*.72)
    const b=noise(z*6+y*4-seed,x*6+y*3)
    const n=noise(x*19+z*3,y*13+z*21)
    x+=a*.21+b*.049+n*.015
    z+=noise(z*2-y*.65,x*2+y+seed)*.238+b*.042+n*.012
    y+=a*.095+b*.029+n*.014
    const wave=.14*Math.sin(x*5+z*2+seed)+.22*a+.13*b
    switch(type){
      case 'gastric':
      case 'crypt': {
        const gastric=type==='gastric',pyloric=id==='GI-06',uterus=id==='GYN-02'
        const bend=pyloric?.12:uterus&&altered?.18:.067
        const level=y-wave*.46
        const pit=level>(pyloric?.05:.87)+a*.42+b*.19
        const atrophy=gastric&&altered
        if(level>1.47)return clear
        if(level<(atrophy?-.58:-1.42))return part(gastric?4:3,level<-1.48?muscle:collagen)
        tube(x+bend*Math.sin(y*5+z*4),z+bend*Math.sin(y*4+x),atrophy?.77:gastric?.485:.64)
        const r=radius+.043*b+.018*n+Math.max(0,-level-1.21)*.85
        const lumen=(pit&&gastric?.157:gastric?.06:.107)+randomness*.046+Math.max(0,level-1.24)*.74
        if(!gastric){
          if(id==='GI-03'&&altered&&r<.28&&randomness>.42)return part(4,lymph)
          if(r<lumen)return part(2,clear)
          if(r<wall)return part(1,b>.16?mucus:lining)
          return part(b>.15?4:3,b>.15?uterus?red:lymph:collagen)
        }
        if(r<lumen)return pit?part(1,clear):clear
        if(r>wall&&level<1.36)return part(4,collagen)
        if(pit)return part(1,mucus)
        if(level<-.42+a*.61+b*.34+.086*Math.sin(x*5))return part(3,pyloric?gland:chief)
        return part(2,pyloric?mucus:b<-.24?gland:parietal)
      }
      case 'villi': case 'fold': {
        const fold=type==='fold',level=y-wave*.46
        const height=(altered?.56:1.72)+.23*Math.sin(3*x+z+seed)+.16*a+.12*b
        if(level<-.98){
          if(fold)return part(4,muscle)
          const duodenum=id==='GI-07'
          if(duodenum){tube(x,z,.32);return part(4,radius<.39?mucus:collagen)}
          return part(4,sq(wrap(x/1.23)*2.3)+sq((level+1.49)*2)<1?lymph:collagen)
        }
        if(level<-.42){
          tube(x+.025*Math.sin(7*y),z,.38)
          return part(3,fold?collagen:radius<.101?clear:radius<wall?gland:collagen)
        }
        const tip=(level+.42)/height
        tube(x+Math.sin(y*3+z)*.09,z+.039*Math.sin(y*4),.762)
        const r=fold?Math.abs(wrap((x+.16*Math.sin(y*3+x+seed)+.1*z)/.81)):radius
        const boundary=(fold?.306:.392)-.073*tip+.12*a-.33*sq(Math.max(0,tip-.78)*4.55)
        if(r>boundary && level>-.34)return clear
        if(r>boundary-.131)return part(fold?2:1,b>.205?mucus:lining)
        return part(fold?(tip>.48?1:3):2,n>.29?red:collagen)
      }
      case 'liver': {
        const nodules=id==='HPB-03'&&altered
        const u=x+.14*y, v=z+.19*Math.sin(y*1.5)
        const r=dist(u,v)
        if(r<.309)return part(1,r>.278?capsule:b>.27?red:clear)
        if(nodules&&Math.abs(r-1.25)<.093)return part(4,collagen)
        const portal=dist(Math.abs(u)-1.53,Math.abs(v)-.93)
        if(portal<.325){
          const duct=dist(Math.abs(u)-1.36,Math.abs(v)-.88)
          return part(4,duct<.041?clear:duct<.104?gland:portal<.159?clear:collagen)
        }
        const theta=Math.atan2(v,u)
        const branch=Math.sin(theta*15+2*r+b+2.8*a)+.89*Math.sin(theta*31-r*2+a*5)+2.12*b+.63*n
        if(Math.abs(branch)<.174+.12*r)return part(3,n>.192?red:plasma)
        if(altered&&!nodules&&dist(wrap(u*5.25),wrap(v*5.25))<.33+a*.41)return part(2,clear)
        return part(2,hep)
      }
      case 'kidney': {
        const nests=id==='GU-03'
        const glom=Math.sqrt(sq(x+(id==='GU-02'?.98:.23))+sq(z)+sq(y*.91))
        const limit=nests?(altered?1.14:.55):.818+.055*a+.024*b
        if(glom<limit){
          if(glom>limit*.985)return part(2,capsule)
          if(glom>limit*(nests?.94:.858+a*.17+b*.108)&&x<.36)return part(2,clear)
          if(nests)return part(1,b>.18?red:pale)
          if(id==='GU-01'&&altered)return part(1,b>.13?capsule:collagen)
          // Curved, interlocking capillary loops in the renal corpuscle.
          const u=(x+.058*Math.sin(8*y+2*z))*14,v=(y+.066*Math.sin(7*z+x))*13,w=(z+.052*Math.sin(9*x-y))*15
          const tuft=Math.sin(u)*Math.cos(v)+Math.sin(v)*Math.cos(w)+Math.sin(w)*Math.cos(u)
          return part(1,tuft>.75?b>-.08?red:clear:tuft>.11?chief:tuft>-.69?gland:clear)
        }
        tube(x+.14*Math.sin(y*2.8+z),z+Math.sin(x*2-y*2)*.13,.492)
        const distal=randomness>.64
        const lumen=id==='GU-02'&&altered?.31:distal?.206:.118+.14*b
        return part(nests?(distal?4:3):distal?4:3,radius>wall+.04?collagen:radius>wall?capsule:
          radius<lumen?nests&&distal?red:clear:distal?gland:parietal)
      }
      case 'lung': case 'spaces': {
        const size=altered&&id==='TH-03'?1.37:type==='spaces'?.536:.769
        if(type==='spaces'){
          lob.sample((x+.17*y+.086*a)/size,(z-.21*y+.07*b)/size)
          return lob.edge<.065?part(2,capsule):lob.edge<.15?part(3,muscle):
            lob.edge<.213?part(4,collagen):part(1,a>.1?red:clear)
        }
        sacs.sample((x+.086*a)/size,y/(size*.94),(z+.07*b)/size)
        const width=altered&&id==='TH-04'?.24:.069+.061*b+.033*n+.037*a
        if(sacs.edge<width && (a+.55*b<.384||width>.18)){
          if(b>.06&&sacs.edge<.041)return part(3,red)
          return part(2,n>.1?chief:collagen)
        }
        if(sacs.r<(id==='TH-04'?.287:.083+.061*b)&&sacs.seed>.67)return part(4,chief)
        return part(1,clear)
      }
      case 'breast': {
        const u=x+y*.1,v=z+y*.19
        const lobule=dist(u+.658,v-.129)
        const pressure=id==='BR-03'?(altered?3.7:2.4):1
        const duct=dist(u-.86,(v+.19)*pressure)+.038*b
        if(duct<(id==='BR-02'?.552:.386)){
          if(duct<(id==='BR-02'?.387:.26)&&(!altered||pressure>1||a>.214))return part(2,clear)
          return part(2,duct>.334?chief:gland)
        }
        if(lobule<.932+.38*a){
          // Acini clustered along a narrow intralobular duct.
          const branch=dist(u+.65+.087*Math.sin(4*y),v-.14+.104*Math.cos(4*y))
          sacs.sample((u+.658)*2.32,y*2.57,(v-.129)*2.34)
          if(branch<.109)return part(1,branch<.047?clear:gland)
          const r=sacs.r-.098*(sacs.seed-.5)
          if(r<.47 && lobule<.876)return part(1,r<.161?clear:r>.388?chief:gland)
          return part(3,pale)
        }
        if(lobule<1.11||duct<.56||Math.abs(v)<(pressure>1?.33*pressure:.506)+a)return part(3,collagen)
        sacs.sample(x*1.51,y*1.35,z*1.53)
        return part(4,sacs.edge<.049?collagen:fat)
      }
      case 'skin': case 'lining': {
        const skin=type==='skin'
        const surface=y-wave*(id==='ENT-01'?2:.59)
        const epidermis=skin?.29:id==='ENT-05'?.16:.49
        const lower=1.41-epidermis+Math.sin(x*13+z*8)*.086+.15*a
        if(surface>1.45)return clear
        if(id==='SK-02'){
          const root=dist(x+.15*y+.36,z)
          if(root<.216&&y>-.82)return part(3,root<.064?pigment:root<.12?bone:lining)
          tube(x,z,.225)
          if(y<-.56&&Math.abs(x-.62)<.54&&radius<.4)return part(4,radius<.154?clear:gland)
        }
        if(surface>lower){
          if(id==='SK-03'&&altered&&sq(x*.94)+sq((surface-1.25)*11)+z*z<1)return part(1,clear)
          return part(1,surface>1.374&&skin?bone:surface<lower+.091?chief:lining)
        }
        if(skin){
          if(id==='SK-04'&&dist(wrap(x*.68),y*.7-.273)<(altered?.4:.225))return part(3,chief)
          if(id==='SK-03'&&dist(wrap(x*.7),y-.17)<.15)return part(3,b>0?red:lymph)
          if(id!=='SK-02'&&y<-.786+wave){
            sacs.sample(x*1.78,y*1.69,z*1.81)
            return part(4,sacs.edge<.079?collagen:fat)
          }
          return part(id==='SK-01'&&y<.31?3:2,collagen)
        }
        if(y<-.67+wave)return part(4,muscle)
        tube(x+y*.22,z,.493)
        if(y<.223&&radius<.39)return part(3,radius<.155?id==='GU-05'?red:clear:gland)
        return part(2,collagen)
      }
      case 'acini': {
        const islet=Math.sqrt(sq(x-.51)+sq(z+.316)+sq(y*.87))
        if(islet<(id==='HPB-07'?.739:.392)&&id!=='AND-01')return part(4,id==='ENT-03'?mucus:pale)
        const duct=dist(x+.81,z-.43)
        if(duct<.267)return part(2,duct<.165?clear:lining)
        if(id!=='AND-01'){
          const size=id==='ENT-03'?.383:id==='EYE-05'?.489:.337
          sacs.sample(x/size,y/(size*1.22),z/size)
          const d=sacs.r+.1*(sacs.seed-.5)
          if(d>.469||sacs.edge<.02)return part(3,id==='HPB-07'?red:collagen)
          return part(1,d<.094?clear:d<.286?parietal:chief)
        }
        tube(x+.12*Math.sin(y*2),z,.65)
        if(radius>wall+.05)return part(3,collagen)
        if(radius<.152)return part(4,b<.18?parietal:clear)
        return part(1,radius<.092?clear:radius<.271?parietal:chief)
      }
      case 'duct': case 'vessel': case 'airway': case 'tooth': {
        const r=dist(x,z)
        const tilt=Math.atan2(z,x)
        if(type==='tooth')return r<.45?part(1,pale):r<1.12?part(2,bone):r<1.37?part(3,capsule):part(4,collagen)
        if(type==='vessel'){
          const thin=id==='CV-02'
          const v=dist(x,z*(thin?1.65:1))+.042*Math.sin(17*tilt+2*y)
          const t=thin?.13:.546
          const intima=altered?.25+.163*Math.cos(tilt):.049
          return v<1-intima?part(1,b>.23?red:clear):v<1?part(2,capsule):
            v<1+t?part(3,Math.cos(v*68+wave*5)>.923?chief:muscle):part(4,collagen)
        }
        const lumen=.759+(id==='GU-04'?.336:.095)*Math.sin(tilt*6+y)
        if(r<lumen)return part(1,clear)
        if(r<lumen+.163)return part(2,lining)
        if(r<1.33)return part(3,type==='airway'||id==='GU-04'?muscle:collagen)
        tube(x,z,.29)
        if(id==='TH-02'){
          sacs.sample(x*1.43,y*1.38,z*1.41)
          return part(4,sacs.edge<.097?collagen:clear)
        }
        if(type==='airway')return part(4,r<1.72?cartilage:collagen)
        return part(4,id==='GU-04'||radius>wall?collagen:radius<.14?clear:gland)
      }
      case 'membrane': case 'cortex': case 'retina': case 'brain': {
        const h=y-wave*(id==='CNS-02'?2:.72)
        if(type==='cortex')return h>1?part(1,chief):h>-.17?part(2,Math.abs(wrap(5*x+wave))<.445?pale:red):
          h>-.88?part(3,parietal):part(4,gland)
        if(type==='retina')return h>.86?part(1,b>.18?chief:pale):h>-.64?part(2,Math.cos(h*9)>.01?lymph:pale):
          h>-.801?part(3,pigment):part(4,red)
        if(type==='brain'){
          if(h<-.853)return part(4,nerve)
          if(id==='CNS-05'&&dist(x,z)<(altered?1.352:.49))return part(2,lymph)
          if(h>.522)return part(1,pale)
          if(h>(id==='CNS-02'?.377:.038))return part(2,id==='CNS-02'?hep:gland)
          return part(3,id==='CNS-02'?lymph:pale)
        }
        return h>1.24?part(1,lining):h>.68?part(2,collagen):h<-.967?
          part(4,id==='CV-05'?adipose(x,z):id==='EYE-01'?lining:muscle):part(3,id==='CV-04'?pale:collagen)
      }
      case 'lymph': {
        const tonsil=id==='HEM-06'||id==='ENT-04'
        if(z< -1.447+(tonsil?.45*Math.sin(x*4):.04))return part(4,tonsil?lining:collagen)
        const thymus=id==='HEM-05'||id==='TH-06'
        const width=tonsil?1.16:id==='HEM-04'?1.47:id==='GI-09'?1.285:1.62
        sacs.sample((x+.21*Math.sin(y*1.79+seed))/width,y/(thymus?1.36:width*.83),z/width)
        const rim=sacs.r+.105*(sacs.seed-.5)
        if(id==='HEM-04'&&rim<.31&&dist(wrap(x/width+.093*y),wrap(z/width))<.088)return part(2,red)
        if(id!=='HEM-04'&&rim<(thymus?.267:tonsil?.174:.209))return part(2,pale)
        if(rim<(thymus?.56:tonsil?.409:.462))return part(1,lymph)
        return part(3,id==='HEM-04'?red:id==='HEM-01'?chief:collagen)
      }
      case 'endocrine': case 'follicle': case 'tubule': case 'nerve': {
        const thyroid=id==='EN-01',ovary=id==='GYN-05'
        if(thyroid){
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
        }
        if(ovary){
          sacs.sample(x/1.89,y/1.51,z/1.74)
          const r=sacs.r+.18*(sacs.seed-.5)
          return r<.33?part(1,clear):r<.443?part(2,lining):r<.481?part(3,capsule):part(4,collagen)
        }
        tube(x+.115*y,z,type==='endocrine'?.51:1.097)
        if(type==='nerve'){
          if(radius>wall)return part(4,id==='EYE-04'&&a>.145?red:collagen)
          if(radius>wall-.036)return part(3,capsule)
          return dist(wrap(x*9),wrap(z*9))<.31?part(2,nerve):part(1,pale)
        }
        if(type==='endocrine'){
          const size=id==='EN-05'?.713:id==='EN-03'?.411:.532
          sacs.sample(x/size,y/(size*(id==='EN-03'?1.81:1.23)),z/size)
          if((id==='EN-03'&&x>1.125)||sacs.seed>.883)return part(4,id==='EN-02'?adipose(x,z):pale)
          if(sacs.edge>.088)return part(1,b>.05?chief:gland)
          return sacs.edge<.036?part(3,collagen):part(2,red)
        }
        const lumen=id==='AND-03'?.143:id==='AND-04'?.264:wall-.079
        if(radius<lumen)return part(1,clear)
        if(radius<wall)return part(2,id==='AND-03'?lymph:lining)
        return radius<wall+.038?part(3,capsule):part(4,collagen)
      }
      case 'bundle': {
        const cardiac=id==='CV-03',smooth=id==='GYN-03'||id==='MSK-04'
        const u=x+(cardiac?.36:smooth?-.21:.11)*y+(cardiac?.21:.084)*Math.sin(3*y+z+seed)
        if(dist(u-.324,z-.42)<.159)return part(4,id==='GI-11'?nerve:red)
        const fas=dist(wrap(u*(smooth?1.53:.92)),wrap((z+(cardiac?.29*Math.sin(2*y):0))*(smooth?1.32:.92)))
        if(fas>.496)return part(3,collagen)
        return Math.abs(wrap((u+z*.28)*5))<.396?part(2,muscle):part(1,parietal)
      }
      case 'fat': {
        if(y>1.29||z< -1.53)return part(4,id==='GI-12'?lining:collagen)
        if(dist(x-.29,z-.11)<.17)return part(3,red)
        sacs.sample(x*1.67+y*.17,y*1.54,z*1.61)
        return sacs.edge<.062?part(2,collagen):part(1,fat)
      }
      case 'placenta': {
        // Smaller terminal branches curve away from the supporting villus.
        const u=x+.122*Math.sin(3*y+z*4),v=z+.143*Math.cos(3.2*y+x*4)
        tube(u,v,.918)
        const stem=radius-.037*Math.sin(6*y+z*3)
        sacs.sample(u*1.66,y*1.74,v*1.71)
        const branch=sacs.r+.082*(sacs.seed-.5)
        const d=Math.min(stem,branch*.79)
        return d<.098?part(3,red):d<.246?part(1,pale):d<.318?part(2,lining):part(4,red)
      }
      case 'cord': {
        const vein=dist(x+.78,z+.09),artery=dist(x-.604,Math.abs(z)-.634)
        return vein<.532?part(1,clear):artery<.224?part(2,red):vein<.664||artery<.501?part(3,muscle):part(4,pale)
      }
      case 'cordbrain': {
        const r=dist(x,z)
        const grey=Math.abs(x)<.312+.77*Math.abs(z)&&r<1.148
        return r<.083?part(2,clear):grey?z>.47?part(1,gland):part(3,pale):part(4,nerve)
      }
      case 'cartilage': {
        const h=y-wave
        if(h>1.124)return part(3,capsule)
        if(h<-.99)return part(4,bone)
        tube(x,z+y*.55,.241)
        return radius<.216?part(2,chief):part(1,cartilage)
      }
      case 'bone': case 'marrow': {
        const isBone=type==='bone'
        if(Math.abs(a+.41*b)<(isBone?.104:.053))
          return isBone&&n>.247?part(2,pigment):part(isBone?1:3,bone)
        if(!isBone&&dist(wrap(x),wrap(z))<.08)return part(4,chief)
        if(b>.057)return part(isBone?3:2,adipose(x,z))
        return part(isBone?4:1,lymph)
      }
    }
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
    if(material===collagen){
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
const septum=[246,191,206,.123,.217,1.81,.26]
const tint:Record<string,number[]>={
  gastric:[-21,-27,-21],villi:[-10,-24,-21],liver:[-30,-53,-39],kidney:[-9,-22,-16],
  lung:[-8,-18,-12],breast:[-4,7,6],acini:[-15,-19,-7],brain:[-8,2,4],
  lymph:[-15,-19,-9],skin:[-12,-16,-9],lining:[-12,-18,-10],bundle:[-7,-17,-16],
}
export function prepareOrgan(view:Drawing,previous?:Layer){
  const {w,h,topic}=view
  if(!topic)throw Error('Missing anatomical field')
  const {layer,step,reuse,dx,dy,start,end,unchanged}=allocateLayer(view,previous)
  const {data,pas,kinds,cells,depths}=layer
  const plane=section(view)
  const sample=field(topic,!!view.altered,view.disease)
  const type=patterns[topic][0]
  const [dr,dg,db]=tint[type]??[-10,-14,-7]
  function rows(from:number,to:number) {
    if(unchanged)return
    for(let j=from;j<to;j++){
      const copy=reuse&&start<end&&j+dy>=0&&j+dy<h
      if(copy){
        const dest=j*w+start,src=(j+dy)*w+start+dx,stop=src+end-start
        data.set(reuse.data.subarray(4*src,4*stop),4*dest)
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
        const core=type==='villi'&&material===collagen&&kinds[k]===2
        const p=core?lamina:type==='lung'&&material===collagen?septum:palette[material]
        const a=noise(u*11,v*11),b=noise(u*39,v*39),c=noise(u*113,v*113)
        const grain=noise(u*263,v*263)
        const wash=noise(u*1.37+3,v*1.19)
        depths[k]=a+b*.4
        let nucleus=0,small=0
        if(p[3]){
          const s=(u+.17*v+.048*a+.009*b+.012*z)/p[3],t=(v-u*.23+.037*noise(u*9,v*8)-.009*b+.017*y)/p[3]
          const gy=Math.round(t),row=s+.62*hash(gy*47),gx=Math.round(row),q=gx+gy*183
          const angle=material===collagen&&!core||material===muscle?1.63+.48*a+.39*(hash(q+306)-.5):(hash(q+306)-.5)*2.98
          const cs=Math.cos(angle),sn=Math.sin(angle)
          const nx=row-gx-(hash(q)-.5)*.42,ny=t-gy-(hash(q+733)-.5)*.42
          const atypical=view.disease===3&&kinds[k]===5
          const axis=p[5]*(.81+.43*hash(q+102))
          const radius=p[4]+(atypical?.24:.125)*(hash(q+463)-.5)+.041*c+(atypical?.044:0)
          const minor=nx*cs+ny*sn,major=ny*cs-nx*sn
          const d=(sq(minor+.59*major*major*(hash(q+451)-.5))*axis+sq(major)/axis)/sq(radius)
          if(d<1.14&&hash(q+851)>.058+.128*wash){
            const nucleolus=material!==lymph&&hash(q+94)>.32&&
              sq(nx+(.58*hash(q+47)-.29)*radius)+sq(ny-radius*.2)<sq(radius*.194)
            const granule=noise(u*172+nx,v*161+ny)
            const chromatin=clamp((c+.63*granule+.41*b-.12)*2.9)
            nucleus=clamp((1.14-d)*3.6)*(.59+.34*hash(q+742)+.17*c+.22*grain+.19*granule+
              .25*chromatin+(d>.69?.174:nucleolus?.38:0)+.105*wash)
          }
          const shell=nx*nx+ny*ny+.04*b+.031*c
          small=(clamp((2.6-d)*.62)-.38)*21+24*(hash(q+13)-.5)
          if(material===mucus||material===lining&&type==='villi'){
            // Pale goblet profiles and a denser apical margin.
            const vacuole=material===mucus||hash(q+363)>.81
            if(vacuole)small+=clamp((.216-shell)*8)*44-14
            small-=clamp((shell-.169)*14)*15
          }
          if(material===hep||material===parietal||material===pale)
            small+=clamp((nx*nx+ny*ny-.168+.06*b)*12)*22
        }
        const fibres=material===collagen||material===muscle
        const density=fibres?noise(x*8+y*4,(z-y*.86)*86+a*4.3+x*13):noise(u*23,v*22+a*3.72+u*8)
        if(fibres){
          const strand=noise(u*12+wash,(v+.05*a+.017*b)*121+u*14)
          small+=strand*(core?29:51)+clamp((density+strand-.38)*3)*33
        }else if(material===red){
          // Small anucleate profiles with paler centres, irregularly packed in the lumen.
          const i=u*12.8+a*.38,j=v*14+b*.32
          const d=sq(wrap(i+.46*Math.round(j)))+sq(wrap(j))
          small+=clamp((.097-d)*12)*39+clamp((d-.165)*9)*78-18
        }
        const variation=material===colloid?13*a+7*b+7*c+11*grain+35*wash:
          small+47*a+39*b+38*c+39*grain+46*density+34*wash
        const blend=1-nucleus
        const r=(p[0]+dr+variation*.67)*blend+65*nucleus
        const g=(p[1]+dg+variation)*blend+36*nucleus
        const blue=(p[2]+db+variation*.78)*blend+108*nucleus
        data[at]=r;data[at+1]=g;data[at+2]=blue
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
