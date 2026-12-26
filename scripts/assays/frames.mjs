// Half-open source-pixel rectangles. Keep scale bars, captions inside a
// photograph, and all inset fields. Separators between panels are excluded.
const grid=(ids,columns,rows)=>{
  const boxes=rows.flatMap(([top,bottom])=>columns.map(([left,right])=>[left,top,right,bottom]))
  if(boxes.length!==ids.length)throw Error(ids)
  return Object.fromEntries(boxes.map((box,i)=>[ids[i],box]))
}
export const frames={
  cle:grid('ABC',[[35,647],[703,1295],[1349,1962]],[[37,496]]),
  // Lavery et al. Fig 4 A and B only. Keep all original on-image labels.
  muc:grid(['Ai','Aii','Aiii','Aiv','Bi','Bii','Biii','Biv'],
    [[46,348],[356,646],[653,938],[944,1250]],[[0,600],[608,1209]]),
  mmr:grid('ABCD',[[0,944],[959,1893]],[[0,826],[839,1662]]),
  artifact:{a:[0,0,415,1001],b:[424,0,898,553],c:[424,564,898,1001]},
  fibrosis:grid('ABCD'+'EFGH'+'IJKL',[[52,483],[490,919],[925,1353],[1359,1793]],[[44,402],[409,766],[774,1131]]),
  // F is labelled C1q on the plate, but IgG1 in the caption. Omit it.
  spike:{A:[5,4,741,430],B:[752,4,1485,430],C:[1507,4,2243,430],D:[12,478,596,1062],E:[655,478,1428,1062]},
  gbm:grid('ABCDEFGH',[[5,491],[498,982],[992,1474],[1485,1970]],[[6,409],[416,803]]),
  lung:grid('ABCDEFGHIJ',[[16,852],[853,1688],[1689,2524],[2524,3362],[3362,4199]],[[16,463],[523,969]]),
  // Three mucin stains per case. Do not infer p40/p63 from the fourth column.
  mucin:grid('ABCEFGIJK',[[6,405],[418,818],[831,1230]],[[60,355],[367,663],[675,972]]),
  nst1:grid('ABCD',[[9,244],[250,486]],[[11,214],[221,425]]),
  nst2:grid('ABCD',[[10,244],[250,485]],[[12,216],[223,427]]),
  er:grid('ABCDEF',[[0,1012],[1018,2031]],[[0,629],[638,1263],[1273,1902]]),
  ilc1:grid('ABCD',[[0,1997],[2010,3995]],[[0,1310],[1323,2644]]),
  ilc2:grid('ABCD',[[0,1987],[2008,3977]],[[0,1197],[1209,2401]])
}
