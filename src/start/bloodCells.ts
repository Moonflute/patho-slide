// The dictionary and smear viewer share one set of family labels.
export const blood:Record<string,[string,string,string]>={
  neutrophil:['호중구','L-06','중성구|neutrophilic'],
  eosinophil:['호산구','L-06','호산성구|eosinophilic'],
  basophil:['호염기구','L-06','호염기성구|basophilic'],
  ig:['미성숙 과립구','L-06','immature granulocytes'],
  lymphocyte:['림프구','L-07','lymphocyte'],monocyte:['단핵구','L-08','monocyte'],
  erythroblast:['적혈모구','L-10','erythroblast'],platelet:['혈소판','L-10','thrombocyte']
}
