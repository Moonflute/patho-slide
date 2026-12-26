// Back/Forward should return to the same search or organ list. Keep only
// a small opaque key in history, never a query, a note or a patient label.
export type Selection={tab?:number;expanded?:string;organ?:string;subset?:string;scope?:string;grid?:boolean;limit?:number}
export type Leave=(path:string,selection?:Selection)=>void
type Place=Selection&{query:string;top:number}
const visits=new Map<string,Place>()
export function previous():Place{
  return visits.get(history.state?.psStart)??{query:'',top:0}
}
export function remember(position:Place){
  try{
    const token=crypto.randomUUID()
    history.replaceState({...history.state,psStart:token},'')
    visits.set(token,position)
    if(visits.size>16)visits.delete(visits.keys().next().value!)
  }catch{ /* Browsers with restricted history still support a fresh list. */ }
}
