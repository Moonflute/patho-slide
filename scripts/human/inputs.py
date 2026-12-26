"""Verify or populate a non-public local directory of reference anatomy assets."""
from argparse import ArgumentParser
from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile
import json

here = Path(__file__).resolve().parent
sums = json.loads((here / 'checksums.json').read_text())
atlas = json.loads((here / 'sources.json').read_text())
scans = json.loads((here / 'ct.json').read_text())


def download_list():
    for stem, src in atlas.items():
        assert 'creativecommons.org/licenses/by/4.0' in src['license']
        for link in src['links']:
            assert link.startswith('https://cdn.humanatlas.io/')
            yield 'hra/' + stem + Path(link).suffix, link
    for name, src in scans.items():
        assert src['license'] == 'CC BY 4.0'
        assert src['url'].startswith('https://idc-open-data.s3.amazonaws.com/')
        yield 'segments/' + name + '.dcm', src['url']


def write(dest, key, data):
    if sha256(data).hexdigest() != sums[key]:
        raise ValueError('Version mismatch for ' + key)
    path = dest / key
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_bytes(data)


def extract(dest, folder, archive):
    # Read only the selected files. Never use paths inside an external ZIP
    # to choose a local destination.
    with ZipFile(archive) as src:
        for key in sums:
            if not key.startswith(folder + '/') or (dest / key).is_file():
                continue
            [name] = [n for n in src.namelist() if Path(n).name == Path(key).name]
            if src.getinfo(name).file_size > 128_000_000:
                raise ValueError(name)
            write(dest, key, src.read(name))


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('directory', type=Path)
    parser.add_argument('--download', action='store_true', help='Fetch the referenced GLB, FTU, CSV and SEG objects')
    parser.add_argument('--bp', type=Path, help='Local BodyParts3D v4.0 OBJ ZIP')
    parser.add_argument('--brain', type=Path, help='Local SRB2026a NIfTI ZIP')
    args = parser.parse_args()
    root = args.directory
    remote = dict(download_list())
    if args.download:
        for key, url in remote.items():
            if not (root / key).is_file():
                with urlopen(url, timeout=180) as res:
                    write(root, key, res.read(128_000_001))
    if args.bp:
        extract(root, 'bp', args.bp)
    if args.brain:
        extract(root, 'records', args.brain)
    for key, digest in sums.items():
        if sha256((root / key).read_bytes()).hexdigest() != digest:
            raise ValueError(key + ' does not match the recorded input')
    print(len(sums), 'source files verified')


if __name__ == '__main__':
    main()
