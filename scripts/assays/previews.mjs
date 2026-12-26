// Small navigation thumbnails only. The viewer requests native panels.
import {createRequire} from 'node:module'
import {studies,photoURL} from '../../src/clinical/directory.ts'
const sharp=createRequire(import.meta.url)('sharp')
for(const {id,poster} of studies){
  await sharp('public/'+photoURL(poster)).resize({width:200,height:160,fit:'inside',withoutEnlargement:true})
    .webp({quality:83,effort:5}).toFile('public/specimens/assay-'+id+'.webp')
}
