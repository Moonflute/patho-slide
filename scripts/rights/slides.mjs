// Source records checked 2026-12-26 against DataCite. The normal test/build
// path is offline. Recheck online with node scripts/rights/slides.mjs --verify.
import {readFileSync,writeFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {pairFor,scans} from '../../src/wsi.ts'
export const collections=JSON.parse(readFileSync(new URL('./slides.json',import.meta.url)))
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function page(){
  const items=collections.map(r=>{
    const v=r.license.slice(-3)
    const fields=r.scans.map(k=>'<a href="'+pairFor(k).link.slice(6)+'">'+escape(scans[k].name)+' <code>'+k+'</code></a>')
    return '<article id="z'+r.doi.split('.').at(-1)+'"><h2 lang="en">'+escape(r.title)+'</h2>\n'+
      '<p lang="en">'+r.authors.map(escape).join(' · ')+' ('+r.year+'). Zenodo. '+
      '<a href="https://doi.org/'+r.doi+'">'+r.doi+'</a> · <a href="https://creativecommons.org/licenses/by/'+v+'/">CC BY '+v+'</a></p>\n'+
      '<div>'+fields.join('')+'</div></article>'
  })
  return `<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>전장 슬라이드 원자료 · Patho Slide</title>
<style>
body{max-width:810px;margin:42px auto;padding:0 5vw;font:15px/1.7 system-ui;color:#212d3a;word-break:keep-all;overflow-wrap:anywhere}
a{color:#155594}h1{font-size:24px}h2{font-size:17px;line-height:1.4;word-break:normal;margin:0}p{margin:8px 0}
article{border-top:1px solid #bec8d0;padding:20px 0}article:target{background:#edf4f9}div{display:flex;flex-wrap:wrap;gap:5px}div a{font-size:14px;padding:3px 8px;border:1px solid #c4cdd6;text-decoration:none}code{color:#495467}
</style>
<main>
<a href="../">Patho Slide</a> · <a href="../THIRD-PARTY-NOTICES.txt">저작권 고지</a>
<h1>전장 슬라이드 원자료</h1>
<p>NCI Imaging Data Commons의 DICOM 자료 ${collections.length}개에서 H&amp;E 전장 슬라이드 ${Object.keys(scans).length}장을 골랐습니다. 표본명을 누르면 DICOM 원본 주소와 자료 설명이 열립니다.</p>
<p>Patho Slide는 조직 영상만 추출해 여러 해상도로 축소하거나 구역을 잘랐습니다. WebP로 저장한 타일과 함께 관찰점의 고배율 타일과 전장 피라미드 최상세 타일 중 일부에는 색차 해상도를 유지하는 AVIF 4:4:4를 사용했습니다. 두 형식 모두 손실 압축입니다. 각 자료에 표시된 이용 조건은 타일, 확대 사진과 미리보기에도 적용됩니다. 신세포암, 교모세포종, 췌장 관선암은 DICOM 자료의 CC BY 3.0 표기를 따릅니다.</p>
<p>GTEx Consortium, TCGA Research Network, NCI CPTAC, HCMI-CMDC 및 자료 기여자에게 감사드립니다. 자료 제공기관이 해설을 검토하거나 보증했다는 뜻은 아닙니다.</p>
${items.join('\n')}
</main></html>
`
}
function verify(){
  for(const record of collections){
    const body=execFileSync('curl',['-fsSL','--max-time','30','https://api.datacite.org/dois/'+record.doi])
    const a=JSON.parse(body).data.attributes
    assert.equal(a.doi.toLowerCase(),record.doi)
    assert.equal(a.titles[0].title,record.title)
    assert.equal(a.publicationYear,record.year)
    assert.deepEqual(a.creators.map(v=>v.name),record.authors)
    assert.deepEqual(a.rightsList.map(r=>r.rightsIdentifier),[record.license])
    console.log(record.doi,record.license)
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv.includes('--verify'))verify()
  else writeFileSync(new URL('../../public/wsi/collections.html',import.meta.url),page())
}
