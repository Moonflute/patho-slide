// Generated from the VOLUME instances recorded in scripts/clinical/panel.json.
export const markerSize=1920
export const markerMpp=.2525
export const markerImages={
  he:{"name":"H&E","size":[15936,26303],"angle":0.003,"centers":[[10893,13661],[8440,9851],[6990,18035]]},
  cd20:{"name":"CD20","size":[15936,25339],"angle":-6.6,"centers":[[11046,14046],[9015,10020],[6658,17871]]},
  cd3:{"name":"CD3","size":[21912,24063],"angle":123.382,"centers":[[11087,11144],[9318,15311],[16843,12069]]},
  cd79a:{"name":"CD79a","size":[27888,29220],"angle":-31.91,"centers":[[17851,16506],[17704,11990],[12214,18052]]},
  cd10:{"name":"CD10","size":[23904,23101],"angle":119.274,"centers":[[10308,11947],[8229,15977],[15999,13268]]},
  bcl6:{"name":"BCL6","size":[21912,23741],"angle":-47.515,"centers":[[13952,13629],[15215,9473],[8381,13924]]},
  mum1:{"name":"MUM1","size":[21912,25509],"angle":-171.806,"centers":[[10511,14961],[13470,18301],[13752,10181]]},
  bcl2:{"name":"BCL2","size":[27888,18123],"angle":-100.375,"centers":[[14090,12210],[18222,10441],[10577,7558]]},
  ki67:{"name":"Ki-67","size":[27888,17964],"angle":71.31,"centers":[[14461,8165],[10107,9289],[17289,13216]]},
  tp53:{"name":"p53","size":[29880,18932],"angle":81.461,"centers":[[14426,8092],[10407,9763],[18145,12315]]},
  eber:{"name":"EBER ISH","size":[27888,19251],"angle":-118.478,"centers":[[15230,14367],[19735,13962],[13329,8814]]},
} as const
export type Marker=keyof typeof markerImages
