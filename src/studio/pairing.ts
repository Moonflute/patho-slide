import type {ScanKey} from '../wsi'
import {scanTopic} from './optics'
import destinations from '../../PLAN.md?subjects-materials'

// A dedicated section model takes precedence over the organ's usual
// reference. GI-02 is a four-pane polyp comparison, not a model of either
// carcinoma or tubulovillous adenoma. Keep the mucosal reference there.
export function pairedTopic(key:ScanKey){
  const id=destinations['slide/'+key]?.split('/')[1]
  return id&&id!=='GI-02'?id:scanTopic(key)
}
