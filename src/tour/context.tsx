import {createContext,useContext} from 'react'
import {loadView} from '../loadView'
import type {Ticket} from './progress'
type Travel={
  ticket:Ticket|null
  visit:(ticket:Ticket,route:string,restart?:boolean)=>void
  leave:()=>void
  overview:()=>void
}
export const TourContext=createContext<Travel|null>(null)
export function useTour(){
  const nav=useContext(TourContext)
  if(!nav)throw new Error('Missing navigation')
  return nav
}
const Bar=loadView(()=>import('./StepBar'),<div className="tg-loading" role="status">실습 안내를 여는 중…</div>)
export const prepareBar=Bar.prepare
// A modal viewer makes the rest of the app inert. Put its controls inside
// that dialog, while the two full-page workspaces share one slot in App.
export function StepSlot(){
  const {ticket}=useTour()
  return ticket?<Bar key={ticket.id+ticket.at} ticket={ticket}/>:null
}
