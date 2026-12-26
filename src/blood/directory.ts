import type {Family} from './samples.ts'

type Entry={ko:string;en:string;brief:string;lab:string;pair:Family;keywords:string}
export const directory:Record<Family,Entry>={
  neutrophil:{ko:'호중구',en:'Neutrophil',brief:'분엽과 가는 핵사',lab:'L-06',pair:'eosinophil',keywords:'과립구 분절 호중성구 중성구 띠호중구 band segmented'},
  eosinophil:{ko:'호산구',en:'Eosinophil',brief:'두 핵엽과 붉은 과립',lab:'L-06',pair:'basophil',keywords:'과립구 호산성구 호산성 산성 eosinophilic'},
  basophil:{ko:'호염기구',en:'Basophil',brief:'핵을 가리는 자색 과립',lab:'L-06',pair:'eosinophil',keywords:'과립구 호염기성구 basophilic'},
  lymphocyte:{ko:'림프구',en:'Lymphocyte',brief:'응축된 핵과 얇은 테두리',lab:'L-07',pair:'monocyte',keywords:'림프 세포 소림프구 lymphoid'},
  monocyte:{ko:'단핵구',en:'Monocyte',brief:'접힌 핵과 회청색 세포질',lab:'L-08',pair:'lymphocyte',keywords:'단핵세포 단구 공포'},
  ig:{ko:'미성숙 과립구',en:'Immature granulocyte',brief:'핵의 굴곡과 과립',lab:'L-06',pair:'neutrophil',keywords:'전골수구 골수구 후골수구 promyelocyte myelocyte metamyelocyte IG'},
  erythroblast:{ko:'적혈모구',en:'Erythroblast',brief:'핵 농축과 세포질 색',lab:'L-10',pair:'lymphocyte',keywords:'유핵적혈구 유핵 적혈구 NRBC nucleated red blood cell'},
  platelet:{ko:'혈소판',en:'Platelet',brief:'무핵 조각과 과립',lab:'L-10',pair:'erythroblast',keywords:'거핵세포 thrombocyte'},
}
export const families=Object.keys(directory) as Family[]
export const poster=(k:Family)=>'./specimens/smear-'+k+'.webp'
export const clue=(k:Family)=>'말초혈액 · May–Grünwald–Giemsa · '+directory[k].brief
