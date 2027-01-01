import {gross} from './atlas.ts'

// HRA files inherit a gross specimen ID. Microscopic structures may belong
// to a different chapter or subdivision than their parent mesh.
const primary:Record<string,string>={
  'mouth-gingival-attachment':'ENT-02',
  'mouth-parotid-gland':'ENT-03',
  'mouth-submandibular-gland':'ENT-03',
  'mouth-sublingual-gland':'ENT-03',
  'pancreas-islets-langerhans':'HPB-07',
  'pancreas-endocrine-pancreas':'HPB-07',
  'lung-bronchial-submucosal-gland':'TH-01',
  'skin-hair-follicle':'SK-02'
}
export function diagramTopic({key,organ}:{key:string;organ:string}){
  if(organ==='kidney'&&/(loop-of-henle|collecting-duct)$/.test(key))return 'GU-02'
  return primary[key]??gross(organ).topic
}
