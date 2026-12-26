import type {Pdb} from './structures.ts'

export const palette:[string,number][]=[
  ['62cdc7',1],['ffbf72',2],['8fa9f8',3],['8ebaff',2],['ff7664',2],['e1a6fc',2],['9bde90',1],['ade58e',2],
]

type Annotation={
  view:[number,number,number]
  extent?:[number,number]
  labels:[string,string,string]
  notes:[string,string,string]
  numbering?:string
}

export const pockets:Record<Pdb,Annotation>={
  '4OBE':{
    view:[.05,-.15,1.07],labels:['인산 결합 고리','Switch I · Mg²⁺','Switch II · β 인산'],
    notes:[
      'P-loop의 Lys16 곁사슬과 GDP의 β 인산 산소를 찾으세요. GTP 유사체 구조에서도 이 두 부위가 가깝습니다.',
      'Thr35의 곁사슬 산소가 Mg²⁺에서 멀리 떨어져 있습니다. 두 상태 비교에서 같은 원자쌍을 추적해 보세요.',
      'Gly60의 주사슬 질소와 GDP의 β 인산 산소입니다. GDP에는 γ 인산이 없습니다.',
    ],
  },
  '6GOD':{
    view:[.17,.12,1.05],extent:[.96,.84],labels:['인산 결합 고리','Switch I · Mg²⁺','Switch II · γ 인산'],
    notes:[
      'Lys16과 GppNHp의 β 인산을 봅니다. 이 유사체의 PDB 잔기명은 GNP입니다.',
      'Thr35의 곁사슬 산소가 Mg²⁺ 쪽을 향합니다. GDP 구조에 비해 거리가 짧아진 모습을 비교하세요.',
      'Gly60의 주사슬 질소가 유사체의 γ 인산에 가깝습니다. GDP에서 표시한 산소는 β 인산에 속합니다.',
    ],
  },
  '1JPW':{
    view:[.26,-.21,1.12],extent:[.86,.55],labels:['TCF · Asp16','TCF · Asp23','TCF · Glu24'],
    notes:[
      'β-catenin의 Lys435 곁사슬과 TCF의 Asp16 곁사슬을 확인하세요. 양전하와 음전하를 띨 수 있는 부위입니다.',
      'TCF 펩타이드를 따라 이동해 주사슬 질소와 β-catenin 쪽 Asn387 곁사슬의 위치를 봅니다.',
      '같은 펩타이드의 Glu24 곁사슬은 Gly307 주사슬을 향합니다. 이 구조에는 APC와 DNA가 없습니다.',
    ],
  },
  '1TUP':{
    view:[.39,.13,1.06],labels:['Arg273 · 인산 골격','Arg280 · 염기','His179 · Zn²⁺'],
    notes:[
      'Arg273의 곁사슬 끝과 DNA의 인산 산소를 찾으세요. DNA 접촉 부위에 해당하는 대표적인 TP53 변이 위치입니다.',
      'Arg280 곁사슬은 구아닌 염기의 O6 원자와 가깝습니다. 인산 골격 쪽 접촉과 구별하세요.',
      'His179가 아연 이온을 둘러싼 부위입니다. DNA에 직접 닿는 잔기와 결합 도메인의 형태를 지지하는 잔기를 비교하세요.',
    ],
  },
  '1LM8':{
    view:[.22,.22,1.08],labels:['Ser111 · Hyp564','His115 · Hyp564','Arg107 · Asp571'],
    notes:[
      'HIF-1α의 수산화 프롤린(Hyp564)과 pVHL의 Ser111을 확인하세요. 수산화된 부위가 표적 인식에 관여합니다.',
      '같은 수산기의 산소 근처에 His115의 고리 질소도 있습니다. 산소 농도에 따른 HIF 조절과 연결해 보세요.',
      '펩타이드의 다른 부분이 pVHL에 닿는 곳입니다. Hyp564 이외에도 표면을 따라 여러 잔기가 접합니다.',
    ],
  },
  '1N8Z':{
    view:[-.22,.20,1.05],extent:[1.01,.72],labels:['Asp560 · 중쇄','Lys569 · 경쇄','Lys593 · 중쇄'],
    notes:[
      'HER2 세포외부와 Fab 중쇄의 접촉입니다. 항원 쪽 Asp560과 항체 쪽 Arg50을 골라 보세요.',
      'Fab 경쇄 Tyr92와 HER2 Lys569의 위치를 봅니다. 경쇄와 중쇄가 함께 항원 인식에 관여합니다.',
      '도메인 IV의 Lys593과 Fab 중쇄의 주사슬을 확인하세요. 이 실험 구조에는 세포막과 Fc가 없습니다.',
    ],
    numbering:'HER2 C 사슬은 PDB 번호를 씁니다. UniProt P04626 번호에 대응하려면 22를 더합니다.',
  },
  '3NJP':{
    view:[.12,.24,1.07],labels:['수용체 A · EGF','수용체 A · B','수용체 B · EGF'],
    notes:[
      'Gln384와 첫 번째 EGF의 Arg45를 확인합니다. 리간드의 주사슬이 수용체와 가깝습니다.',
      'A 사슬의 Tyr246과 B 사슬의 Cys283은 수용체끼리 만나는 곳에 있습니다. EGF와 만나는 면과 비교하세요.',
      'B 사슬의 Gln384와 두 번째 EGF입니다. 각 수용체가 리간드 한 분자씩과 만납니다.',
    ],
    numbering:'수용체 A·B 사슬의 PDB 번호에 24를 더하면 UniProt P00533 번호에 대응합니다.',
  },
  '1M17':{
    view:[.15,.18,1.07],labels:['경첩 · Met769','Gatekeeper · Thr766','Gly772 · 주사슬'],
    notes:[
      '키나아제의 두 엽을 잇는 경첩 부위입니다. Met769(Met793)의 주사슬 질소와 erlotinib의 고리 질소를 봅니다.',
      'Thr766은 임상에서 쓰는 Thr790에 해당합니다. 이 야생형 구조에는 T790M 치환이 없습니다. 표시한 C1은 탄소입니다.',
      'Gly772의 주사슬과 약물의 산소를 찾으세요. ATP 결합 부위와 이어지는 쪽입니다.',
    ],
    numbering:'EGFR A 사슬의 PDB 번호에 24를 더하면 UniProt P00533 번호에 대응합니다.',
  },
  '1UWH':{
    view:[.18,-.18,1.05],labels:['경첩 · Cys531','αC 나선 · Glu500','DFG 모티프 · Asp593'],
    notes:[
      'Sorafenib(BAX)의 고리 질소와 키나아제 경첩 부위의 주사슬을 확인합니다.',
      'αC 나선의 글루탐산과 억제제의 요소기 쪽 질소를 찾으세요. 억제제가 길게 뻗은 모양을 관찰합니다.',
      'DFG 모티프의 첫 아미노산 주사슬과 억제제의 산소를 확인합니다. 이 구조의 BRAF는 야생형입니다.',
    ],
    numbering:'당시 저자가 붙인 PDB 번호로 표시합니다. 현재의 임상 변이 명명에 이 번호를 그대로 쓰지 마세요.',
  },
  '1T46':{
    view:[.20,-.17,1.04],labels:['경첩 · Cys673','αC 나선 · Glu640','Gatekeeper · Thr670'],
    notes:[
      '키나아제의 경첩과 imatinib(STI)의 고리 질소가 만나는 부위입니다. EGFR 구조의 경첩과 비교하세요.',
      '글루탐산의 음전하를 띨 수 있는 산소와 억제제 질소가 가깝습니다. αC 나선의 방향을 확인합니다.',
      'ATP 결합 부위 안쪽으로 이어지는 길목의 Thr670입니다. 이 구조에는 T670I 치환이 없습니다.',
    ],
  },
  '1T5Z':{
    view:[.29,.14,1.00],labels:['Arg752 · DHT','Glu897 · ARA70','Lys720 · ARA70'],
    notes:[
      '수용체 안쪽 DHT의 케톤 산소와 Arg752 곁사슬을 찾으세요. 공동활성자 펩타이드가 만나는 표면과 떨어져 있습니다.',
      '공동활성자 펩타이드의 주사슬 질소가 AR 표면의 Glu897에 가깝습니다. DHT가 놓인 안쪽과 비교하세요.',
      '수용체의 Lys720 곁사슬과 ARA70 펩타이드의 주사슬 산소를 확인합니다.',
    ],
    numbering:'B 사슬의 917–931은 ARA70(NCOA4) 단백질의 322–336에 해당합니다.',
  },
  '3INM':{
    view:[-.08,.08,1.03],labels:['His132 · 기질','Ser94 · 기질','Val312 · NADPH'],
    notes:[
      '변이된 His132와 α-케토글루타르산(AKG)에서 가장 가까운 두 원자입니다. 변이 위치와 기질을 잇는 선은 거리를 표시합니다.',
      '기질의 카복실기와 Ser94의 곁사슬 산소를 봅니다. His132에서 기질까지의 거리와 비교하세요.',
      'Val312의 주사슬 질소와 NADPH(NDP)의 산소입니다. 기질과 환원 보조인자는 결합 위치가 다릅니다.',
    ],
  },
  '2HYY':{
    view:[.05,-.08,1.03],labels:['Thr315 · 게이트키퍼','Phe382 · αC 나선','Met318 · 경첩'],
    notes:[
      'Thr315의 곁사슬 산소와 이매티닙(STI)의 N13을 확인합니다. 이 구조에는 T315I 치환이 없습니다.',
      'DFG-out 배치에서 Phe382의 방향을 보세요. Glu286 Cα까지의 거리는 두 결정에서 위치를 비교하기 위해 고른 기준입니다.',
      '두 소엽을 잇는 경첩의 Met318 주사슬 질소와 이매티닙의 고리 질소 N3가 가까이 놓여 있습니다.',
    ],
    numbering:'A 사슬의 ABL1 도메인과 이매티닙입니다. 잔기 번호는 PDB 기록을 따릅니다.',
  },
  '2GQG':{
    view:[.04,-.09,1.03],labels:['Thr315 · 게이트키퍼','Phe382 · αC 나선','Met318 · 경첩'],
    notes:[
      'Thr315의 곁사슬 산소와 다사티닙(1N1)의 질소 N2가 가까이 있습니다. 두 억제제에서 이 부위의 방향을 비교하세요.',
      'DFG-in 배치의 Phe382 곁사슬과 Glu286 Cα입니다. 이 원자쌍의 거리만으로 활성이나 결합력을 판정하지 않습니다.',
      '경첩에 위치한 Met318 주사슬 질소와 다사티닙의 N1을 이매티닙 구조와 같은 방향에서 봅니다.',
    ],
    numbering:'A 사슬의 ABL1 도메인과 다사티닙입니다. 인산화 Tyr393(PTR)의 산소 4개는 좌표가 없어 생략했습니다.',
  },
}

export type Site=readonly [string,number,string,string]
export function residueName(name:string){
  return name.length===3&&amino.has(name)?name[0]+name.slice(1).toLowerCase():name
}
const amino=new Set('ALA ARG ASN ASP CYS GLN GLU GLY HIS ILE LEU LYS MET PHE PRO SER THR TRP TYR VAL HYP'.split(' '))
export function caption([chain,n,residue,atom]:Site){
  const code=residueName(residue)
  return chain+' '+code+(code===residue?' ':'')+n+(atom===residue?'':' '+atom)
}
export function pairText(sites:readonly Site[]){return sites.map(caption).join(' · ')}
