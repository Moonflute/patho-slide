export const normalizeAnatomy=(s:string)=>s.toLowerCase().replaceAll('선','샘').replace(/[\s\-._:]/g,'')
  .replaceAll('콩팥','신장').replaceAll('이자','췌장').replaceAll('허파','폐').replaceAll('유샘','유방')
