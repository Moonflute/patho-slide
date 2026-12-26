// Preserve the exact boundary vertices of a source patch while simplifying
// its interior. The Python builder matches free edges again before smoothing.
import {readFileSync} from 'node:fs'
import {MeshoptSimplifier as simplifier} from 'three/addons/libs/meshopt_simplifier.module.js'
const bytes=readFileSync(0)
const {buffer,byteOffset}=bytes
const [n,m,goal]=new Uint32Array(buffer,byteOffset,3)
const p=new Float32Array(buffer,byteOffset+12,n*3)
const t=new Uint32Array(buffer,byteOffset+12+n*12,m)
await simplifier.ready
const [faces]=simplifier.simplify(t,p,3,goal,.012,['LockBorder'])
process.stdout.write(new Uint8Array(faces.buffer,faces.byteOffset,faces.byteLength))
