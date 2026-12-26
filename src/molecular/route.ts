import type {Pdb} from './structures'
import {comparison} from './comparison'

export function moleculePath(pdb:Pdb,tail:string){
  const [mode,n,kind]=tail.split('/')
  if(mode==='pathway')return 'pathway/'+(/^[1234]$/.test(n)?n:'1')+(kind==='variant'?'/variant':'')
  if(mode!=='ribbon'&&mode!=='atoms'&&!(mode==='compare'&&comparison(pdb)))return ''
  return mode+'/'+(/^[123]$/.test(n)?n:mode==='compare'?'2':'1')
}
