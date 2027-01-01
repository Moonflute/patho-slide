import {anatomyShelf} from '../sitePaths'

// List settings live only in this tab, keyed by an opaque history token.
// No query, note or patient label is written to the URL or history state.
export type Selection={tab?:number;expanded?:string;organ?:string;subset?:string;scope?:string;grid?:boolean;limit?:number}
export type Leave=(path:string,selection?:Selection)=>void
type Place={query:string;top:number;list:Selection;results:Selection}
const visits=new Map<string,Place>()
export function previous():Place{
  const {psStart,psRestore}=history.state??{}
  const place=visits.get(psStart??psRestore)
  return place?{...place,list:{...place.list},results:{...place.results}}:{query:'',top:0,list:{},results:{}}
}
// Register before leaving. Browser Back and global links can change the
// current entry before a component gets its unmount callback.
let sequence=0
export function track(position:Place){
  try{
    const token=globalThis.crypto?.randomUUID?.()??Date.now()+'-'+(++sequence)
    const old=history.state?.psStart
    history.replaceState({...history.state,psStart:token},'')
    if(old)visits.delete(old)
    visits.set(token,position)
    if(visits.size>32)visits.delete(visits.keys().next().value!)
  }catch{ /* Restricted history still supports a fresh list. */ }
}

export function shelfHistory(old:string,path:string){
  // Preserve the originating shelf across several model changes. Only
  // opaque history keys travel with the route, never the filter text.
  if(!path.startsWith('anatomy/'))return {}
  const shelf=old==='anatomy'?'anatomy/list':old
  const origin=anatomyShelf(old)?{path:shelf,token:history.state?.psStart}:history.state?.psShelf
  if(!origin?.token)return {}
  if(!anatomyShelf(path))return {psShelf:origin}
  return path===origin.path?{psRestore:origin.token}:{}
}
