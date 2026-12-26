// Appearance for educational models only. Kept separate from segmentation,
// source pixels, picking, diagnostic annotations and reader measurements.
// Each row controls specular breadth, clear coat, warm scatter, fine relief,
// and the type, scale and amount of surface variation.
const finishes={
  diagram:[.17,.05,.04,.08,0,0,0,.07],
  blood:[.18,.12,.24,.34,0,0,.19,.12],
  membrane:[.22,.18,.15,.31,0,0,.21,.11],
  vessel:[.24,.34,.62,.36,0,0,.25,.14],
  serosa:[.19,.341,.85,.85,0,0,.65,.16],
  capsule:[.18,.37,.88,.8,0,0,.66,.16],
  muscle:[.19,.26,.92,.65,1,1,.69,.13],
  connective:[.15,.21,.38,.48,1,1.5,.46,.15],
  bone:[.1,.045,.15,.71,0,0,.42,.08],
  cartilage:[.15,.25,.32,.43,0,0,.29,.12],
  brain:[.135,.18,.64,.58,0,0,.37,.14],
  skin:[.09,.05,.8,.67,0,0,.39,.11],
  gland:[.154,.143,.87,1.4,2,3.05,.6,.14],
  fat:[.186,.181,.68,1.68,2,2.13,.59,.18],
  lung:[.141,.22,.59,.86,3,1.81,.61,.13],
  lymph:[.16,.21,.67,.7,0,0,.59,.12],
  cornea:[.31,.54,.12,.09,0,0,.05,.19],
  iris:[.18,.15,.13,.32,4,1,.67,.14],
  sclera:[.14,.21,.22,.21,5,0,.13,.16],
} as const
export type Finish=keyof typeof finishes
const keys=Object.keys(finishes) as Finish[]
export const coefficients=new Float32Array(keys.flatMap(k=>finishes[k]))
export function appearance(id:string,label=''):Finish{
  if(id.startsWith('pdb-'))return 'diagram'
  if(id.startsWith('em-'))return 'membrane'
  if(id.startsWith('L-06'))return 'blood'
  if(!label)return 'membrane'
  if(/vein|vena cava|artery|aorta|venous|coronary sinus|pulmonary trunk|ventricular branch|celiac trunk|placenta[l]? vessel/.test(label))return 'vessel'
  if(/adipose|omentum|epiploic|omental/.test(label))return 'fat'
  if(/cartilage|articular disc/.test(label))return 'cartilage'
  if(/ligament|valve|tendon/.test(label))return 'connective'
  if(/bone|teeth|vertebra/.test(label)||['pelvis','nasal-cavity','knee','sternum','manubrium','spine'].includes(id))return 'bone'
  if(/bronch|trachea/.test(label)&&!label.includes('pulmonary segment'))return 'connective'
  if(id==='lung'||id==='lung-ct'&&label.includes('lobe'))return 'lung'
  if(id==='eye'){
    if(/sclera|corneoscleral/.test(label))return 'sclera'
    if(label.includes('iris'))return 'iris'
    if(/aqueous|cornea|pupil|lens|vitreous/.test(label))return 'cornea'
    return 'cartilage'
  }
  if(/pancrea|salivary|parotid|submandibular|sublingual|thyroid|adrenal gland|glandular|seminal vesicle/.test(label)&&!label.includes('duct'))return 'gland'
  if(id==='skin')return 'skin'
  if(['brain','pituitary','spinal-cord'].includes(id))return 'brain'
  if(id==='heart'||/heart|ventricle|tongue|muscle|uterus|cervix|^diaphragm$/.test(label))return 'muscle'
  if(/liver|renal|kidney|spleen|gallbladder/.test(label)||['liver','kidney','spleen','ovary','testis'].includes(id))return 'capsule'
  if(['lymph-node','mammary-gland','palatine-tonsil','prostate','thymus','placenta-full-term'].includes(id))return 'lymph'
  return 'serosa'
}
export function materials(id:string,n:number,labels?:string[]){
  return Uint8Array.from({length:n},(_,i)=>keys.indexOf(appearance(id,labels?.[i])))
}
export const withLobes=(types:Uint8Array)=>types.some(i=>coefficients[i*8+4]===2||coefficients[i*8+4]===3)

// A small periodic distance field. Generated only for the fat, lung or
// gland illustration. Both renderers use identical object-space coordinates.
export function lobules(){
  const line=8
  const result=new Uint8Array(64**3)
  const seeds=new Float32Array(line**3*3)
  let seed=389306
  for(let i=0;i<seeds.length;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    seeds[i]=.12+(seed>>>8)*(.76/16777216)
  }
  for(let z=0,k=0;z<64;z++)for(let y=0;y<64;y++)for(let x=0;x<64;x++,k++){
    const i=x>>3,j=y>>3,h=z>>3
    let a=100,b=100
    for(let u=h-1;u<=h+1;u++)for(let v=j-1;v<=j+1;v++)for(let w=i-1;w<=i+1;w++){
      const s=3*(((u&7)*8+(v&7))*8+(w&7))
      const px=w+seeds[s]-x/8,py=v+seeds[s+1]-y/8,pz=u+seeds[s+2]-z/8
      const d=px*px+py*py+pz*pz
      if(d<a){b=a;a=d}
      else if(d<b)b=d
    }
    result[k]=Math.min(255,Math.round(385*(Math.sqrt(b)-Math.sqrt(a))))
  }
  return result
}
