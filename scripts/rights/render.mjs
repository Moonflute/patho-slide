import {writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {inventory,licenseName,terms,signatures} from './inventory.mjs'
const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function assets(row){
  const keys=[]
  for(const path of row.paths){
    const key=path.replace(/^public\//,'').replace(/^(wsi\/[^/]+\/).*$/,'$1*')
    if(keys.at(-1)!==key)keys.push(key)
  }
  return keys.join(' ')
}
function item(row){
  const {id,section,title,creator,source,details,license,changes}=row
  const link=terms(license)
  const status=link?'<a href="'+link+'">'+licenseName[license]+'</a>':escape(licenseName[license])
  return '<tr id="'+id+'" data-category="'+section+'" data-term="'+license+'" data-keywords="'+escape(row.keywords)+'" data-files="'+escape(assets(row))+'">'+
    '<td><small>'+section+' · '+row.paths.length+'개 파일</small><a href="'+escape(details)+'">'+escape(title)+'</a></td>'+
    '<td>'+escape(creator)+'<small>'+escape(changes)+'</small></td>'+
    '<td>'+status+'<a href="'+escape(source)+'">'+(section==='전장 슬라이드'?'저자·원자료':link?'출처 기록':'제작 코드')+' ↗</a></td></tr>'
}
export function render(rows){
  const total=rows.reduce((n,r)=>n+r.paths.length,0)
  const categories=[...new Set(rows.map(r=>r.section))]
  const countBy=key=>rows.filter(x=>x.license===key).reduce((n,r)=>n+r.paths.length,0)
  const options=Object.keys(licenseName).map(k=>'<option value="'+k+'">'+licenseName[k]+' · '+countBy(k)+'</option>')
  return `<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="./mark.svg">
<title>이미지 출처와 이용 조건 · Patho Slide</title>
<style>
*{box-sizing:border-box}body{margin:0;font:14px/1.55 system-ui,sans-serif;color:#222d39;word-break:keep-all;overflow-wrap:anywhere}
main,nav{max-width:1100px;margin:auto;padding:0 22px}
header{border-bottom:1px solid #bec7cd;background:#f2f4f7}nav{display:flex;justify-content:space-between;align-items:center;gap:12px;height:45px}
h1{margin:26px 0 8px;font-size:23px}p{max-width:870px;margin:6px 0}a{color:#15538e;text-decoration:underline;text-underline-offset:3px}
details{max-width:900px;margin:12px 0}summary{cursor:pointer;font-weight:600}li{margin-bottom:5px}
form{display:flex;gap:6px;align-items:center;position:sticky;top:0;padding:10px 0;background:white;margin-top:14px}
input,select,button{font:inherit;padding:6px;border:1px solid #abb6bf;background:#fff;color:inherit;min-width:0;border-radius:2px;min-height:36px}
input{flex:1}button{cursor:pointer;min-width:67px;background:#f1f4f6}button:hover{background:#e3e9ee}
output{font-variant-numeric:tabular-nums;color:#415262}table{width:100%;border-collapse:collapse;table-layout:fixed;margin:8px 0 48px}
th,td{padding:10px 12px;text-align:left;border-bottom:1px solid #dbe0e5;vertical-align:top}
th{background:#edf0f3;border-top:1px solid #bac5ce}th:first-child{width:37%}th:last-child{width:164px}
td:first-child a{font-weight:600}small,td:last-child a{display:block}td:last-child a+a{font-size:12px;margin-top:3px}
small{color:#536476;font-size:12px}tr{scroll-margin:98px}tr:target{background:#edf6ff}tr:hover{background:#f3f8fc}
@media(max-width:650px){main,nav{padding:0 12px}h1{font-size:19px;margin-top:14px}body{font-size:13px}
form{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;gap:4px}input{grid-column:1/-1;width:100%;font-size:16px}
thead{display:none}tbody,table{display:block}tr:not([hidden]){display:grid;gap:5px;padding:10px 0;border-top:1px solid #c9d0d7}
td{display:block;padding:0;border:0}td:last-child,td:last-child a{display:flex;gap:16px;align-items:center}td:last-child a+a{margin:0}}
</style>
<header><nav><a href="./">Patho Slide</a><a href="./THIRD-PARTY-NOTICES.txt">저작권·프로그램 고지</a></nav></header>
<main>
<h1>이미지 출처와 이용 조건</h1>
<p>자료 이름을 누르면 개별 저자와 원자료, 변경 내역을 볼 수 있습니다. 조직 사진, 전장 타일, 미리보기, 주석과 3D 자료를 출처별로 묶었습니다. 파일 수에는 한 표본을 나누어 저장한 타일이 포함됩니다.</p>
<details><summary>가공한 자료의 이용 조건</summary>
<ul>
<li>CC BY 자료를 재사용할 때는 원저자, 자료명, 출처, 이용 조건과 변경한 내용을 표시하세요. 원본의 저작권 고지와 출처 링크를 유지하세요.</li>
<li>CC BY-SA 사진은 Patho Slide에서 크기를 바꾸거나 다시 압축한 사진과 미리보기에도 각각 표시된 동일한 버전의 조건을 적용합니다.</li>
<li>CC0와 퍼블릭 도메인은 출처 페이지에서 적용 범위를 확인하세요. 여러 라이선스가 허용된 사진에는 여기서 사용한 조건을 표시했습니다.</li>
<li>실측 영상에서 계산한 모형과 학습용으로 그린 모형을 구분합니다. 자체 제작 표시는 원자료의 이용 조건을 변경하거나 사이트 전체에 별도 라이선스를 부여하지 않습니다.</li>
<li>교육용입니다. 원저자와 제공기관이 이 사이트의 설명이나 가공 결과를 검수하거나 보증한 것은 아닙니다.</li>
</ul></details>
<form role="search" id="filters">
<input type="search" aria-label="자료 검색" placeholder="자료명, 저자, DOI, 파일명 검색" autocomplete="off">
<select aria-label="자료 종류"><option value="">전체 종류</option>${categories.map(k=>'<option>'+k+'</option>').join('')}</select>
<select aria-label="이용 조건"><option value="">전체 조건</option>${options.join('')}</select>
<button type="reset">초기화</button>
</form>
<output aria-live="polite">자료 ${rows.length}건 · 파일 ${total}개</output>
<table><thead><tr><th>자료와 상세 출처</th><th>제작자·제공처와 가공 내역</th><th>이용 조건</th></tr></thead>
<tbody>
${rows.map(item).join('\n')}
</tbody></table>
</main>
<script>
const form=document.getElementById('filters')
const [query,category,term]=form.elements
const normalize=s=>s.toLowerCase().replace(/\\s+/g,'').normalize('NFC')
const items=Array.from(document.querySelectorAll('tbody tr'),row=>({
 row,section:row.dataset.category,license:row.dataset.term,
 text:normalize(row.textContent+' '+row.dataset.keywords+' '+row.dataset.files+' '+row.id+' '+Array.from(row.querySelectorAll('a'),a=>a.getAttribute('href')).join(' ')),
 size:Number(row.querySelector('small').textContent.match(/(\\d+)개 파일/)[1])
}))
function filter(){
 let count=0,files=0
 const q=normalize(query.value.trim().replace(/^.*?(?:public\\/|(?=wsi\\/|lesions\\/|specimens\\/))/,'').replace(/^(wsi\\/[^/]+\\/)(?:detail|[0-6])\\/.+$/,'$1'))
 for(const item of items){
   const show=(!category.value||category.value===item.section)&&(!term.value||term.value===item.license)&&item.text.includes(q)
   item.row.hidden=!show
   if(show){count++;files+=item.size}
 }
 document.querySelector('output').textContent=count?'자료 '+count+'건 · 파일 '+files.toLocaleString('ko-KR')+'개':'일치하는 자료가 없습니다.'
}
form.addEventListener('input',filter)
form.addEventListener('reset',()=>requestAnimationFrame(filter))
form.addEventListener('submit',e=>e.preventDefault())
filter()
</script>
</html>
`
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const rows=inventory()
  if(process.argv.includes('--record')){
    writeFileSync('scripts/rights/media-lock.json',JSON.stringify(signatures(rows),null,2)+'\n')
  }
  writeFileSync('public/sources.html',render(rows))
  console.log(rows.length+' source groups')
}
