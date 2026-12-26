// Common geometry for the nested mouse EM fields and independent human
// tissue series. Bounds, selectors and teaching material remain separate.
import {grids as nested} from './volumes.ts'
import {humanGrids,type Tissue} from '../sections/grids.ts'
export type {Vector} from './volumes.ts'
export const grids={...nested,...humanGrids}
export type Field=keyof typeof grids
export const human=(level:Field):level is Tissue=>Object.hasOwn(humanGrids,level)
export const filename=(level:Field)=>(human(level)?'tissue-':'barrier-')+level+'.vol'
export const spacing=(level:Field,axis:number)=>axis===2&&human(level)?grids[level].zStep:grids[level].step
export const aspect=(level:Field)=>spacing(level,2)/grids[level].step
export const bright=(level:Field)=>level==='lobule'||level==='acinus'
