import type {Chapter} from './topics.ts'

// Keep the photo captions, assignments and answers out of the search index.
export const investigationRows=[
  ['her2-blocks','breast','HER2와 두 조직 블록','한 종양의 IHC와 두 부위의 FISH','유방암 ERBB2 HER2 CEP17 ratio ISH group 4 equivocal 증폭 이질성 경계','1N8Z'],
  ['lobular-her2','breast','소엽암과 HER2','E-cadherin 내부 대조부터 증폭 검사까지','invasive lobular carcinoma ILC CDH1 유방암 소엽암 ERBB2 FISH IHC','1N8Z'],
  ['gastric-her2','stomach','위암의 HER2 분포','원발암의 여러 부위와 간 전이 비교','위선암 ERBB2 amplification HER2 Dako Leica FISH heterogeneity metastasis','1N8Z'],
  ['ve1-pattern','thyroid','VE1 반응의 범위','비종양성 소포와 다양한 세포질 반응','BRAF V600E VE1 IHC PTC 갑상샘 유두암 NRAS NIFTP 음성 약양성','1UWH'],
  ['ve1-sampling','thyroid','VE1과 표본 채취','한 코어와 넓은 절편에서 찾는 국소 신호','BRAF V600E heterogeneity TMA PTC 갑상샘 유두암 이질성 VE1','1UWH'],
  ['ve1-sequence','thyroid','VE1과 염기서열','여포 모양의 유두암에서 두 검사를 대조','BRAF V600E c.1799T>A VE1 Sanger PTC 유두암 위음성','1UWH'],
  ['braf-melanoma','skin','흑색종과 BRAF','VE1과 두 디지털 PCR 결과 비교','melanoma V600E V600E2 BRAF dPCR allele PCR 유전자 표적','1UWH'],
  ['melanoma-pten','skin','흑색종의 PTEN','피부와 두 전이 부위에서 내부 대조 찾기','PTEN BRAF V600E K601I VE1 melanoma metastasis 전이성 흑색종 뇌 난소','1UWH'],
  ['gastric-kit','stomach','위장관기질종양과 KIT','단백질 발현과 종양·혈액의 변이 비교','GIST germline 위장관 간질종양 KIT CD117 DOG1 N655K 유전성','1T46'],
  ['sdhb','kidney','신세포암의 SDHB','종양세포와 내부 대조의 세포질 신호','SDHA SDHB succinate dehydrogenase SDH deficient RCC 신장암 생식세포 계열',''],
  ['glioma-idh','cortex','교종 세 검체의 IDH1','첫 병변과 재발, 별개 병변을 구분하는 근거','IDH1 R132H IDH2 oligodendroglioma glioblastoma 희소돌기아교세포종 교모세포종 ATRX 뇌종양','3INM'],
  ['glioma-arms','cortex','교종의 1p와 19q','국소 탐침과 전장 복제수 양상을 구분','oligodendroglioma glioma IDH 1p/19q codeletion 공동결실 동시결실 FISH copy number WHO CNS5','3INM'],
  ['colon-mmr','colon','두 원발암의 MMR','한 환자의 직장과 상행결장 검사 비교','대장암 MLH1 PMS2 MSH2 MSH6 mismatch repair dMMR pMMR MSI BRAF V600E Lynch 린치',''],
  ['node-mmr','colon','림프절 전이와 MMR','전이 병소와 두 원발암의 연관성 검토','대장암 동시성 중복암 상행결장 직장 림프절 MLH1 PMS2 MSH2 MSH6 mismatch repair 전이',''],
  ['egfr-shift','lung','폐암의 분화와 EGFR','폐 절제와 이후 림프절 생검의 계열 비교','폐선암 편평세포암 squamous transformation TTF1 TTF-1 Napsin A p40 p63 exon 19 deletion EGFR TP53','1M17'],
  ['alk-pairs','lung','ALK 경계 사례','형태와 단백질, DNA 신호, RNA 결과','NSCLC 폐암 ALK EML4 fusion break apart FISH borderline IHC 융합유전자 경계',''],
  ['alk-rna','lung','ALK 검사 불일치','FISH와 면역염색이 다를 때 RNA 해석','ALK EML4 fusion NSCLC 폐암 break apart FISH IHC RNA NGS 전사체 융합유전자 불일치','']
] as const satisfies ReadonlyArray<readonly [string,Chapter,string,string,string,string]>
export type Investigation=typeof investigationRows[number][0]
const ids=new Set<string>(investigationRows.map(row=>row[0]))
export function isInvestigation(id:string):id is Investigation{return ids.has(id)}
export const forProtein=(pdb:string)=>pdb?investigationRows.filter(row=>row[5]===pdb):[]
export const structureFor=(id:string)=>investigationRows.find(row=>row[0]===id)?.[5]||undefined
