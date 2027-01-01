import {readLocal} from '../plane.ts'
export const flagKey='patho-slide:reading-stars:v1'
export function favoriteReadings(){
  const values=readLocal<unknown>(flagKey,[])
  return Array.isArray(values)?values.filter((k):k is string=>typeof k==='string'):[]
}
