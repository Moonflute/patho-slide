"""Materialize only the reviewed source objects in an external scratch folder.

The raw paths stay in the public research deposit. Keep original container
metadata out of the web distribution. Source packages are keyed by public
Pennsieve package identifier, the fixed version and the full SHA-256.
"""
from base64 import b64decode
from hashlib import sha256
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen
import argparse
import json
import re

here = Path(__file__).resolve().parent
root = here.parents[1]
dataset = json.loads((here/'volumes.json').read_bytes())
papers = json.loads((here/'papers.json').read_bytes())
pmc = 'https://pmc-oa-opendata.s3.amazonaws.com/'


def checked(path, digest, size=None):
    if size is not None and path.stat().st_size != size:
        raise ValueError('Size mismatch for '+path.name)
    h = sha256()
    with path.open('rb') as src:
        for chunk in iter(lambda: src.read(1 << 20), b''):
            h.update(chunk)
    if h.hexdigest() != digest:
        raise ValueError('Checksum mismatch for '+path.name)
    return path


def receive(cache, name, url, digest, size=None):
    path = cache / name
    if path.exists():
        return checked(path, digest, size)
    part = cache / (name+'.tmp')
    with urlopen(url, timeout=180) as src, part.open('wb') as dst:
        for chunk in iter(lambda: src.read(1 << 20), b''):
            dst.write(chunk)
    checked(part, digest, size).replace(path)
    return path


def external(value):
    directory = Path(value).resolve()
    if directory.is_relative_to(root):
        raise ValueError('Choose a source cache outside this repository')
    return directory


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=external)
    cache = parser.parse_args().folder
    cache.mkdir(parents=True, exist_ok=True)
    bucket = dataset['bucket']
    meta = receive(cache, 'manifest.json', bucket+'manifest.json', dataset['manifestSha256'])
    table = json.loads(meta.read_bytes())
    if table['version'] != 1 or not table['@id'].endswith(dataset['doi']):
        raise ValueError('Different dataset')
    for file, key in [('samples', 'site'), ('resources', 'marker')]:
        receive(cache, file+'.xlsx', bucket+'files/'+file+'.xlsx', dataset[key+'Sha256'])
    for entry in dataset['fields']:
        obj = table['files'][entry['index']]
        if (obj['sourcePackageId'] != entry['package'] or b64decode(obj['sha256']).hex() != entry['sha256']
                or obj['fileType'] != 'CZI' or not obj['path'].startswith('files/primary/')
                or not re.search('huc_?594_nnos_?488_chat_?647_20x_mp[1-4]\\.czi$', obj['path'], re.I)):
            raise ValueError('Unexpected package, channels or optical field')
        receive(cache, entry['id']+'.czi', bucket+quote(obj['path'], safe='/'), entry['sha256'], entry['size'])
        print(entry['id'], 'verified')
    for paper in papers:
        key = paper['pmcid']
        receive(cache, key+'.xml', pmc+key+'/'+key+'.xml', paper['xmlSha256'])
        for item in paper['images']:
            receive(cache, item['file'], pmc+key+'/'+item['file'], item['sha256'], item['size'])
        print(key, 'verified')


if __name__ == '__main__':
    main()
