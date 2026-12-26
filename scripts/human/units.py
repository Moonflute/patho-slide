"""Build the functional tissue unit plates and compact lookup maps.

Usage: python3 scripts/human/units.py SOURCE_DIR [unit-name ...]
Requires lxml, numpy, scipy and a Node installation with sharp.
The renderer accepts local SVG shapes only. It never ships SVG or runs embedded code.
"""
from pathlib import Path
from lxml import etree as xml
from collections import defaultdict
import csv,json,sys,zlib,re,subprocess,os
import numpy as np
from scipy.ndimage import distance_transform_edt,find_objects

here=Path(__file__).resolve().parent
repo=here.parents[1]
src=Path(sys.argv[1])
dest=repo/'public/specimens'
sources=json.loads((here/'sources.json').read_text())
def norm(s):return re.sub('[^0-9a-z]','',s.lower().replace('_x5f_',''))
def attr(el):return el.get('id') or ''
def tag(el):return xml.QName(el).localname
def clean(path):
 assert 'creativecommons.org/licenses/by/4.0' in str(sources[path.stem]['license'])
 rt=xml.fromstring(path.read_bytes(),parser=xml.XMLParser(resolve_entities=False,no_network=True,remove_comments=True))
 assert not rt.getroottree().docinfo.doctype
 for e in rt.iter():
  assert tag(e) in {'svg','defs','g','path','rect','polyline','polygon','line','clipPath','stop','linearGradient','radialGradient','style','text','tspan','image','namedview'}
  for key,value in e.attrib.items():
   k=xml.QName(key).localname
   assert not k.lower().startswith('on')
   if k=='href':assert value.startswith('data:image/png;base64,')
   if k in ('fill','style','clip-path'):assert '@import' not in value and not re.search(r'url\((?!#)',value,re.I)
  if tag(e)=='style':
   assert '@' not in e.text and not re.search(r'url\((?!#)',e.text,re.I)
 # Expand simple, flat Illustrator classes in one pass. Avoid matching thousands
 # of class selectors independently for each of the 190k source paths.
 rules=defaultdict(list)
 for style in rt.findall('.//{*}style'):
  for sequence,(selectors,value) in enumerate(re.findall(r'([^{}]+)\{([^{}]+)\}',style.text)):
   for sel in selectors.split(','):
    sel=sel.strip()
    assert re.fullmatch(r'[.#][a-zA-Z0-9_-]+',sel),sel
    rules[sel].append((int(sel[0]=='#'),sequence,value.strip()))
  style.getparent().remove(style)
 if rules:
  for e in rt.iter():
   css=rules.get('#'+attr(e),[])[:]
   for c in (e.get('class') or '').split():css.extend(rules['.'+c])
   if css:e.set('style',';'.join([x[2] for x in sorted(css)]+[e.get('style','')]))
   e.attrib.pop('class',None)
 # Use the same viewport for art and mask, even on odd fractional SVG viewboxes.
 x,y,w,h=map(float,rt.get('viewBox').split())
 assert x==y==0
 scale=(2240 if path.stem in ('mouth-gingival-attachment','kidney-nephron','small-intestine-villus','spleen-red-pulp','spleen-white-pulp') else 1800)/max(w,h)
 W,H=round(w*scale),round(h*scale)
 rt.set('width',str(W));rt.set('height',str(H))
 return rt,W,H

def collect(rt,path):
 # Illustrator sometimes escapes underscores in node IDs. Prefer exact IDs when ambiguous.
 ids=defaultdict(list)
 for e in rt.iter():
  if attr(e):ids[norm(attr(e))].append(e)
 marks={};labels=[]
 for row in csv.DictReader(path.with_suffix('.csv').read_text(encoding='utf-8-sig').splitlines()):
  name=row['node_id']
  match=ids[norm(name)]
  if len(match)>1:
   exact=[e for e in match if attr(e)==name]
   match=exact or [e for e in match if tag(e)!='g'] or match[:1]
  assert len(match)==1,(path.stem,name,[attr(x) for x in match])
  # Source without a term code: use the descriptive group name only.
  term=row['node_label'].strip() or row['node_group'].lower().replace('_',' ')
  code=row['node_mapped_to'].strip() if row['node_label'].strip() else ''
  if not re.fullmatch('[A-Za-z]+:[0-9]+',code):code=''
  if term=='Excretory ductal epithelial cell':term=term.lower()
  if (term,code) not in labels: labels.append((term,code))
  i=labels.index((term,code))+1
  assert match[0] not in marks or marks[match[0]]==i
  marks[match[0]]=i
 return marks,labels

def segmentation(rt,marks,W,H):
 # The authors' transparent overlay paths encode the regions. Ordinary artwork
 # must not obscure them. Keep group transforms, with child labels taking priority.
 masks=xml.Element('svg',attrib=dict(width=str(W),height=str(H),viewBox=rt.get('viewBox')),nsmap={None:'http://www.w3.org/2000/svg'})
 masks.set('shape-rendering','crispEdges')
 def add(e,parent,level=0):
  name=tag(e)
  if name not in ('g','path','rect','polyline','polygon','line'):return
  level=marks.get(e,level)
  if name=='g':
   group=xml.SubElement(parent,'g')
   if 'transform' in e.attrib:group.set('transform',e.get('transform'))
   for c in e:add(c,group,level)
   if not len(group):parent.remove(group)
  elif level:
   item=xml.SubElement(parent,name)
   for k in ['d','points','transform','x','y','width','height','x1','x2','y1','y2']:
    if k in e.attrib:item.set(k,e.get(k))
   item.set('fill',f'#{level:02x}00ff')
 for child in rt:add(child,masks)
 return xml.tostring(masks)

def render(data,file):
 code="""const sharp=require('sharp')
 const img=sharp(require('fs').readFileSync(0),{unlimited:true})
 const out=process.argv[1]
 if(out==='map') img.ensureAlpha().raw().toBuffer().then(b=>process.stdout.write(b))
 else {
  img.clone().flatten({background:'#fff'}).resize({width:285,height:230,fit:'inside'}).webp({quality:82}).toFile(out.replace('/unit-', '/guide-'))
  img.flatten({background:'#fff'}).webp({quality:88,effort:5,smartSubsample:true}).toFile(out)
 }
 """
 return subprocess.run(['node','-e',code,str(file)],input=data,stdout=subprocess.PIPE,check=True).stdout

def build(path):
 rt,W,H=clean(path);marks,labels=collect(rt,path)
 prefix=dest/('unit-'+path.stem)
 render(xml.tostring(rt),prefix.with_suffix('.webp'))
 mask=segmentation(rt,marks,W,H)
 arr=np.frombuffer(render(mask,'map'),dtype='u1').reshape(H,W,4)
 a=np.where(arr[:,:,3]>127,arr[:,:,0],0).astype('u1')
 assert a.max()<=len(labels)
 # A safe on-target location for each type, far from edges, enables zoom and keyboard study.
 info=[];locations=find_objects(a,max_label=len(labels))
 for i,(term,code) in enumerate(labels,1):
  box=locations[i-1]
  if box is None:print(path.stem,'occluded',term);continue
  y,x=box
  small=(a[box][::2,::2]==i)
  dist=distance_transform_edt(np.pad(small,1))
  top,left=np.unravel_index(dist.argmax(),dist.shape)
  px,py=int(x.start+2*(left-1)),int(y.start+2*(top-1))
  if not dist.max():py,px=map(int,np.argwhere(a==i)[0])
  assert a[py,px]==i
  info.append([i,term,code,px,py,int(dist.max()*2)])
 data=zlib.compress(a.tobytes(),9)
 prefix.with_suffix('.vol').write_bytes(data)
 (src/(path.stem+'.unit')).write_text(json.dumps([W,H,info,len(marks)],ensure_ascii=False))
 print(path.stem,len(marks),len(info),'coverage',round(100*np.count_nonzero(a)/a.size,1),'bytes',len(data)+prefix.with_suffix('.webp').stat().st_size,flush=True)

if __name__=='__main__':
 for path in sorted(src.glob('*.svg')):
  if not sys.argv[2:] or path.stem in sys.argv[2:]:build(path)
