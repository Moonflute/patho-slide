import {lobules} from './materials'
const field=lobules()
self.postMessage(field,{transfer:[field.buffer]})
