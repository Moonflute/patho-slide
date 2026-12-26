// Optional build for the bundled offline worker. Zig 0.13.0.
import {execFileSync} from 'node:child_process'
import {chmodSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const src=fileURLToPath(new URL('./cell.cpp',import.meta.url))
const target=fileURLToPath(new URL('../../src/blood/cell.wasm',import.meta.url))
execFileSync(process.env.ZIG||'zig',['c++','-target','wasm32-freestanding','-std=c++17','-fno-exceptions',
  '-fno-rtti','-fno-builtin','-ffp-contract=off','-O3','-nostdlib','-Wl,--no-entry','-Wl,--strip-all',
  '-mbulk-memory','-Wl,--export=assemble','-Wl,--export=geometryBytes','-Wl,--export=workBytes',
  '-Wl,--export=start','-Wl,--export=paint',src,'-o',target],{stdio:'inherit'})
chmodSync(target,0o644)
const wasm=readFileSync(target)
new WebAssembly.Instance(new WebAssembly.Module(wasm))
console.log('Blood cell renderer',wasm.length,'bytes')
