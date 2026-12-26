// Optional developer build. CI deploys the tested artifact. No compiler,
// WASI runtime or external resource is required in the web application.
import {execFileSync} from 'node:child_process'
import {chmodSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const source=fileURLToPath(new URL('./raster.cpp',import.meta.url))
const out=fileURLToPath(new URL('../../src/raster.wasm',import.meta.url))
const compiler=process.env.ZIG||'zig'
const version=execFileSync(compiler,['version'],{encoding:'utf8'}).trim()
const flags=['c++','-target','wasm32-freestanding','-std=c++17','-fno-exceptions','-fno-rtti','-fno-builtin',
  '-ffp-contract=off','-O3','-nostdlib','-Wl,--no-entry','-Wl,--strip-all',
  ...['addr','reserve','unpack','target','render'].map(name=>'-Wl,--export='+name)]
execFileSync(compiler,[...flags,source,'-o',out],{stdio:'inherit'})
chmodSync(out,0o644)
const binary=readFileSync(out)
new WebAssembly.Instance(new WebAssembly.Module(binary),{env:{atan2:Math.atan2}})
console.log('Zig',version,'· WebAssembly',binary.length,'bytes')
