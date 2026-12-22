import {section,type Cut} from './anatomy.ts'

export const atlasStep=232
export function wallSize(plane:Cut){
  const {min,max,halfWidth}=section(plane)
  return {w:Math.round(halfWidth*90),h:Math.round((max-min)*45)}
}
