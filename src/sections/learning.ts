import {humanGrids,type Tissue} from './grids.ts'
import type {Vector} from '../barrier/fields.ts'
import type {Axis} from '../barrier/raster.ts'
import type {Landmark} from '../barrier/study.ts'
import {tissuePath} from './directory.ts'

type Reading={
  at:Vector;density:number;limits:[number,number];window:[number,number];contrast:[number,number]
  intro:string;sites:Landmark[]
}
export const readings:Record<Tissue,Reading>={
  lobule:{
    at:[115,162,56],density:128,limits:[75,198],window:[26,210],contrast:[73,193],
    intro:'밝은 부분은 KRT8으로 표지한 관강 상피입니다. 아래쪽 고리의 어두운 중심을 찍고 단면을 넘겨 보세요. 3D에서 드래그하면 고리가 어떻게 이어지는지 보입니다.',
    sites:[
      {label:'고리 모양 상피',term:'Luminal epithelium',axis:2,at:[108,162,56],
        read:'밝은 띠가 약한 신호를 둘러쌉니다. KRT8은 유선의 관강 상피를 보여 줍니다. 바깥쪽 근상피의 유무를 판단하려면 별도 표지가 필요합니다.',
        question:'고리의 밝은 띠는 어떤 세포층일까요? 근상피도 이 채널에서 확인할 수 있을까요?'},
      {label:'안쪽의 약한 신호',term:'Luminal space',axis:0,at:[115,162,56],
        read:'YZ 영상에서 고리 안쪽도 어둡습니다. 내강이 의심되면 다른 축에서도 밝은 상피에 둘러싸이는지 확인하세요. 이 채널만으로 빈 공간을 확정하긴 어렵습니다.',
        question:'십자선 중심이 주변보다 어둡습니다. 내강을 추정하려면 다른 단면에서 무엇을 확인해야 할까요?'},
      {label:'절단 방향',term:'Section plane',axis:1,at:[111,162,56],
        read:'가로로 자른 고리가 XZ에서는 다른 형태로 보입니다. 위아래로 몇 장씩 넘기며 띠의 한쪽 끝이 시야에서 사라지는 지점을 찾아보세요.',
        question:'절단 방향을 바꾸면 원형이 유지될까요? 한 단면만으로 관의 모양을 설명할 수 있을까요?'},
      {label:'소엽 안의 여러 단면',term:'Acinar profiles',axis:2,at:[66,154,34],
        read:'나란히 놓인 고리와 타원들이 서로 다른 깊이에서 나타납니다. 한 단면에서 센 고리 수는 독립된 샘의 개수와 다를 수 있습니다.',
        question:'이 단면에서 센 밝은 고리 수가 곧 독립된 샘의 수일까요?'},
      {label:'소엽 바깥의 배경',term:'Signal specificity',axis:2,at:[204,60,56],
        read:'KRT8 신호가 희미한 영역입니다. 기질과 지방도 이 표지에서 어두울 수 있습니다. H&E의 상피와 기질 분포를 별도 표본에서 확인하세요.',
        question:'고리 바깥에 형광이 약하다는 사실만으로 조직이 없다고 말할 수 있을까요?'}
    ]
  },
  tubule:{
    at:[101,92,27],density:144,limits:[92,186],window:[86,220],contrast:[114,196],
    intro:'별 모양으로 밝게 보이는 세뇨관 내강을 찾아보세요. 표면 기준을 바꾸면 어두운 상피가 강조됩니다. Z축 간격은 자료 간 차이가 있어 XY에서만 거리를 잽니다.',
    sites:[
      {label:'세뇨관 내강',term:'Tubular lumen',axis:2,at:[101,92,27],
        read:'어두운 상피에 둘러싸인 밝은 공간입니다. 몇 장씩 넘겨 내강의 폭과 가장자리 모양이 얼마나 달라지는지 확인하세요.',
        question:'가운데 밝은 공간이 세뇨관 내강이라고 생각한 근거는 무엇인가요?'},
      {label:'세뇨관 상피',term:'Tubular epithelium',axis:2,at:[107,72,27],
        read:'내강과 세뇨관 바깥 경계 사이에 짙은 세포질과 더 옅은 타원형 핵이 보입니다. 이 저배율 영상만으로 세뇨관 분절을 확정하지 마세요.',
        question:'내강에서 바깥으로 이동할 때 어떤 구조를 차례로 지나나요?'},
      {label:'단면 사이의 연속성',term:'Serial sections',axis:1,at:[101,87,27],
        read:'여러 장의 같은 줄을 모은 XZ 영상입니다. 세로축은 단면 순서를 반영합니다. 원자료 설명과 TIFF의 깊이 간격이 달라 종횡비는 추정치입니다.',
        question:'이 화면에서는 왜 거리 측정을 할 수 없을까요?'},
      {label:'세뇨관 사이 간질',term:'Interstitium',axis:2,at:[119,145,27],
        read:'각 세뇨관의 바깥 경계가 만나는 곳에 밝은 띠가 보입니다. 간질에는 혈관도 지나갑니다. 이 부위가 넓어 보이면 절단 방향부터 확인하세요.',
        question:'세뇨관 사이가 밝아 보입니다. 병적 확장으로 해석하기 전에 무엇을 확인해야 할까요?'},
      {label:'비스듬히 잘린 관',term:'Oblique profile',axis:2,at:[188,142,36],
        read:'오른쪽 아래의 밝은 공간이 길게 뻗습니다. 연속 단면에서 경계가 달라지는 양상을 보면 짧은 축의 단면과 비교할 수 있습니다.',
        question:'한 단면에서 내강이 더 길어 보이면 실제 관의 지름도 클까요?'}
    ]
  },
  acinus:{
    at:[119,121,64],density:146,limits:[88,192],window:[56,193],contrast:[88,164],
    intro:'밝은 덩어리 사이로 어두운 띠를 따라가 보세요. 미세 CT의 명암은 단백질 발현을 구분해 주지 않습니다. ‘같은 코어 염색’에서 H&E와 면역염색을 비교할 수 있습니다.',
    sites:[
      {label:'외분비 실질',term:'Exocrine parenchyma',axis:2,at:[78,91,64],
        read:'췌장 외분비 실질의 작은 덩어리가 반복됩니다. H&E 사진에서 선방 배열과 핵 위치를 살펴보세요. CT와 염색 사진의 좌표는 일치하지 않습니다.',
        question:'췌장 실질의 반복 단위를 H&E로 확인한다면 어떤 배열을 찾겠습니까?'},
      {label:'가늘어지는 통로',term:'Tapering channel',axis:2,at:[138,55,64],
        read:'어두운 통로가 왼쪽 위로 갈수록 좁아집니다. 혈관과 도관을 구별하려면 벽과 안쪽을 덮는 세포, 안에 든 물질을 확인해야 합니다.',
        question:'이 어두운 통로가 혈관인지 도관인지 확인하려면 어떤 추가 소견이 필요할까요?'},
      {label:'둥근 저대조 영역',term:'Low-contrast focus',axis:2,at:[119,121,64],
        read:'중앙의 둥근 영역은 주변보다 명암 변화가 작습니다. 이 소견만으로 췌도라고 단정할 수 없습니다. 같은 코어의 다른 절편에서 인슐린 염색 분포를 보세요.',
        question:'주변보다 균일해 보이는 둥근 영역입니다. 이것만으로 췌도라고 부를 수 있을까요?'},
      {label:'다른 방향에서 본 경계',term:'Orthogonal plane',axis:1,at:[119,122,64],
        read:'XZ에서 둥근 영역의 경계를 다시 찾습니다. 단면을 앞뒤로 넘겨 가장 넓은 위치와 경계가 흐려지는 위치를 비교하세요.',
        question:'XY에서 둥글게 잘린 부위가 XZ에서는 어떻게 보이나요?'},
      {label:'블록 내 신호 차이',term:'Intensity threshold',axis:0,at:[144,62,65],
        read:'표면 기준을 위아래로 바꾸면 보이는 덩어리 수가 달라집니다. 세포의 실제 경계나 수를 확인하려면 독립적인 검증이 필요합니다.',
        question:'표면 밝기 기준을 바꾸었을 때 3D에서 보이는 덩어리 수를 세포 수로 사용할 수 있을까요?'}
    ]
  }
}

export function fromTicket(id:Tissue,ticket?:string):{axis:Axis;p:Vector}{
  if(ticket&&/^[012](-\d{1,3}){3}$/.test(ticket)){
    const [axis,...p]=ticket.split('-').map(Number)
    if(p.every((v,i)=>v<humanGrids[id].dims[i]))return {axis:axis as Axis,p:p as Vector}
  }
  return {axis:2,p:readings[id].at}
}

type Display=''|'region'|'surface'|'block'|'projection'
export function openField(id:Tissue,ticket?:string){
  const match=ticket?.match(/^([012](?:-\d{1,3}){3})-(region|surface|block|projection)$/)
  const base=match?.[1]??ticket,mode=match?.[2]
  const display=mode&&(mode!=='projection'||id==='lobule')?mode:''
  return {...fromTicket(id,base),trace:display?display==='region':id==='acinus',
    block:display==='block',projected:display==='projection'}
}

export function atPlane(id:Tissue,axis:Axis,p:Vector,mode:Display=''){
  return tissuePath(id)+'/'+[axis,...p].join('-')+(mode?'-'+mode:'')
}
