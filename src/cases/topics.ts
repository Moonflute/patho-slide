import type {ScanKey} from '../wsi.ts'

// Short links used by the microscope. Keep the case catalogue, images and
// annotations out of the initial workstation.
export const chapters={
  stomach:['위','stad','위샘','gastric'],
  kidney:['신장','ccrcc','콩팥','renal'],
  breast:['유방','brca','유선','mammary'],
  thyroid:['갑상샘','thca','갑상선','thyroid'],
  pancreas:['췌장','pda','이자','pancreatic'],
  lung:['폐','luad','허파','pulmonary'],
  cortex:['뇌','gbm','대뇌','brain'],
  skin:['피부','melanoma','흑색종','cutaneous'],
  colon:['대장','coad','결장','colorectal']
} as const
export type Chapter=keyof typeof chapters
export const caseEntry:Partial<Record<ScanKey,string>>={
  stomach:'gastritis',kidney:'interstitium',breast:'sampling',thyroid:'thyroiditis',pancreas:'fibrosis',lung:'egfr-control',
  colon:'colon-mmr',skin:'braf-melanoma',cortex:'glioma-idh'
}
