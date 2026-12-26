// Rebuild the bundled freestanding kernel with Zig 0.13.0.
import {execFileSync} from 'node:child_process'
import {chmodSync,readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const src=fileURLToPath(new URL('./volume.cpp',import.meta.url))
const target=fileURLToPath(new URL('../../src/plexus/volume.wasm',import.meta.url))
execFileSync(process.env.ZIG||'zig',['c++','-target','wasm32-freestanding','-std=c++17','-fno-exceptions',
  '-fno-rtti','-fno-builtin','-ffp-contract=off','-O3','-nostdlib','-Wl,--no-entry','-Wl,--strip-all',
  '-mbulk-memory','-Wl,--export=prepare','-Wl,--export=start','-Wl,--export=draw','-Wl,--export=init',src,'-o',target],{stdio:'inherit'})
chmodSync(target,0o644)
const bytes=readFileSync(target)
new WebAssembly.Instance(new WebAssembly.Module(bytes))
console.log('Fluorescence renderer',bytes.length,'bytes')
