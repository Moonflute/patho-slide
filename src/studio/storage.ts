import {deskStore} from './storageKeys.ts'
export {deskStore} from './storageKeys.ts'
export function read<T>(key:string,initial:T,guard:(x:unknown)=>x is T):T{
  try{
    const parsed=JSON.parse(localStorage.getItem(deskStore+key)??'null')
    if(guard(parsed))return parsed
  }catch{/* Storage is optional. */}
  return initial
}
export function save(key:string,content:unknown){
  try{localStorage.setItem(deskStore+key,JSON.stringify(content));return true}catch{return false}
}
