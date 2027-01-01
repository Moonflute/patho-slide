import {useEffect} from 'react'

type Props={list?:string;label?:string}
export default function Missing({list='atlas',label='병리 사전'}:Props){
  const title='자료를 찾을 수 없습니다'
  useEffect(()=>{document.title=title+' — Patho Slide'},[])
  return <main className="site-missing">
    <h1>{title}</h1>
    <p>주소를 확인하거나 목록에서 자료를 다시 선택하세요.</p>
    <nav aria-label="다시 찾기">
      <a href={'#'+list}>{label}</a>
      <a href="#start/search">통합 검색</a>
      <a href="#start">홈</a>
    </nav>
  </main>
}
