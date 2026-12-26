import type {KeyboardEvent,SyntheticEvent} from 'react'

// Chromium can dispatch a second, non-cancelable native dialog cancel event.
// Consume Esc at keydown when a tool or drawer can be dismissed first. A native
// system Back action that cannot be canceled must also clear the parent route.
export function dialogBack(back:()=>void,close:()=>void){
  return {
    onKeyDown(e:KeyboardEvent<HTMLDialogElement>){
      if(e.key!=='Escape'||e.defaultPrevented||e.nativeEvent.isComposing)return
      e.preventDefault()
      if(!e.repeat)back()
    },
    onCancel(e:SyntheticEvent<HTMLDialogElement>){
      if(!e.cancelable){close();return}
      e.preventDefault()
      back()
    }
  }
}
