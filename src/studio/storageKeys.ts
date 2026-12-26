export const deskStore='ps:workstation:'
export const reviewKey='review-v1'
export function hasPersonalData(){
  try{
    return ['tabs','stars','positions',reviewKey].some(key=>{
      const value=localStorage.getItem(deskStore+key)
      return !!value&&value!=='[]'
    })
  }catch{return false}
}
