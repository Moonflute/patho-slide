import type {ScanKey} from '../wsi.ts'
import {organs} from './shelfData.ts'
export {organs,sampleCount,readingCount,caseCount} from './shelfData.ts'

export const modules={
  slides:['전장 슬라이드 관찰','실제 표본을 확대하고 길이와 면적을 잽니다.'],
  pairs:['정상과 병변 비교','두 표본을 나란히 놓고 차이를 찾습니다.'],
  models:['3D 모델 찾아보기','장기부터 세포까지 돌려 보고 단면을 엽니다.'],
  stain:['염색·검사','특수염색과 면역염색의 반응 위치와 대조군을 확인합니다.'],
  hem:['혈액·골수','혈액도말의 세포를 구분하고 골수의 성숙 단계를 봅니다.'],
  mol:['분자병리','증례에서 검사 결과를 해석하고 3D 구조와 신호 경로를 살펴봅니다.'],
  practice:['판독 연습','표본명을 가리고 소견을 적은 뒤 다시 확인합니다.']
} as const
export type Mode=keyof typeof modules
export const isMode=(s:string):s is Mode=>Object.hasOwn(modules,s)
export const sectionFor=(s:Mode)=>s==='practice'?'slide/practice':'start/'+s
const scanKeys=organs.flatMap(o=>o.list)
export const codes=(x:unknown):x is ScanKey[]=>Array.isArray(x)&&x.length<=scanKeys.length&&x.every(k=>scanKeys.includes(k))&&new Set(x).size===x.length
