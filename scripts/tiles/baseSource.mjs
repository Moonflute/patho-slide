// The full-resolution level of each released slide pyramid is separate
// from the finer, localized observation windows handled by encode.mjs.
import assert from 'node:assert/strict'
import {closeSync,openSync,readSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {scans} from '../../src/wsi.ts'

export function region(name){
  const [id,level,row,col]=name.split('/')
  assert.match(name,/^[a-z]+\/[1-6]\/\d+\/\d+$/)
  const {width,height,maxLevel}=scans[id]
  assert.equal(+level,maxLevel)
  const x=+col*512,y=+row*512
  const w=Math.min(512,width-x),h=Math.min(512,height-y)
  assert.ok(w>0&&h>0)
  return {id,w,h,width,height,x,y}
}

export function sourceTile(root,source,name){
  const {id,w,h,width,height,x,y}=region(name)
  assert.ok(source==='lab17'||source==='lab21')
  const path=join(root,source,id,'slide.rgb')
  assert.equal(statSync(path).size,width*height*3)
  const data=Buffer.alloc(w*h*3)
  const fd=openSync(path,'r')
  try{
    for(let row=0;row<h;row++){
      const size=w*3
      const pos=((y+row)*width+x)*3
      let j=0
      while(j<size){
        const read=readSync(fd,data,row*size+j,size-j,pos+j)
        assert(read>0,'truncated '+path)
        j+=read
      }
    }
  }finally{closeSync(fd)}
  return data
}
