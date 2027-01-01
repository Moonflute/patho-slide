import {read,validViews} from '../studio/marks.ts'
import {favoriteReadings} from './favorites.ts'
import {kind,poseHash,scanNumber,slideName} from '../studio/optics.ts'
import {organName} from '../studio/slideIndex.ts'
import {codes} from './index.ts'
import type {ScanKey} from '../wsi.ts'

function item(key:ScanKey,label='',route:string=key){
  return {key,route,label:label||slideName(key),caption:label?slideName(key):organName(key)+' · '+kind(key),number:scanNumber(key)}
}
export function saved(){
  const tabs=read('tabs',[],codes).slice().reverse().map(k=>item(k))
  const stars=read('stars',[],codes).map(k=>item(k))
  const views=read('positions',[],validViews).map(v=>item(v.key,v.label,poseHash(v)))
  const marked=favoriteReadings()
  const pairs=codes(marked)?marked.map(k=>item(k)):[]
  return {lists:[tabs,stars,views,pairs]}
}
