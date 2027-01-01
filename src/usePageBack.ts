import {useEffect} from 'react'

// Canvas drags can leave focus on the page instead of the active viewer.
// Give local tools (measurements, expanded panes) first refusal on Escape.
export function usePageBack(back:()=>void){
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(e.key!=='Escape'||e.defaultPrevented||e.isComposing||e.repeat||document.querySelector('dialog[open]'))return
      if(e.target instanceof HTMLInputElement&&e.target.type==='search'&&e.target.value)return
      e.preventDefault()
      back()
    }
    document.addEventListener('keydown',key)
    return ()=>document.removeEventListener('keydown',key)
  },[back])
}
