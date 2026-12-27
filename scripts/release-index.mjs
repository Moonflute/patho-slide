import {readFileSync} from 'node:fs'
import {patterns} from '../src/atlasCatalog.ts'

const mask=name=>readFileSync('public/specimens/'+name+'-ids.png')
export const commonMasks=Object.keys(patterns).filter(id=>mask(id).equals(mask(id+'-alt')))
