import type {Stain} from './anatomy.ts'
import type {Layer} from './slide.ts'

export const dyes={
  'H&E':['H&E','핵은 청자색, 세포질과 섬유는 분홍색입니다. 점액은 옅게 보입니다.'],
  PAS:['PAS','점액과 기저막 성분을 자홍색으로 표시합니다. PAS 양성만으로 점액과 글리코겐을 구분할 수 없습니다.'],
  AB:['Alcian blue pH 2.5','산성 점액을 청색으로, 핵을 적색으로 표시하는 모의 염색입니다.'],
  'AB-PAS':['Alcian blue–PAS','산성 점액은 청색, PAS 반응 성분은 자홍색, 겹친 부위는 보라색으로 표시합니다.'],
  MC:['Mucicarmine','상피성 점액을 짙은 장밋빛으로 표시합니다. 음성이어도 점액 분화를 배제할 수 없습니다.'],
  MT:['Masson trichrome','콜라겐은 청색, 근육과 세포질은 적색 계열, 핵은 짙게 표시합니다. 섬유화 정량에는 사용할 수 없습니다.'],
} as const
export const additional=['AB','AB-PAS','MC','MT'] as const

// The sampling pass records mucin (1–127) cartilage (128), or stromal collagen (129–255).
// Reuse these masks across optical changes. WSI and photographs never enter this path.
export function specialStain(layer:Layer,stain:Stain){
  const {data:h,pas:p,affinity}=layer
  if(stain==='H&E')return h
  if(stain==='PAS')return p
  const dst=new Uint8ClampedArray(h.length)
  const combined=stain==='AB-PAS'
  for(let k=0,i=0;i<h.length;k++,i+=4){
    if(!h[i+3])continue
    dst[i+3]=255
    const a=affinity[k],mucin=a<128?a/127:0
    const r=h[i],g=h[i+1],b=h[i+2],density=255-(r+2*g+b)/4
    const nuclei=Math.min(1,Math.max(0,(b-r+26)/82))*Math.min(1,density/120)
    if(stain==='MT'){
      const collagen=a>=128?(a-128)/127*(1-nuclei):0
      dst[i]=r+.09*density-129*collagen-41*nuclei
      dst[i+1]=g-.37*density+24*collagen
      dst[i+2]=b-.78*density+91*collagen-27*nuclei
    }else if(stain==='MC'){
      dst[i]=250-.36*density-158*nuclei-51*mucin
      dst[i+1]=248-.42*density-109*nuclei-203*mucin
      dst[i+2]=242-.57*density-76*nuclei-106*mucin
    }else{
      const blue=(a===128?.7:mucin)*(combined?.82:1)
      dst[i]=(combined?p[i]:253-density*.31-61*nuclei)-213*blue
      dst[i+1]=(combined?p[i+1]:250-density*.71-74*nuclei)*(1-blue)+119*blue
      dst[i+2]=(combined?p[i+2]:250-density*.56-34*nuclei)*(1-blue)+186*blue
    }
  }
  return dst
}
