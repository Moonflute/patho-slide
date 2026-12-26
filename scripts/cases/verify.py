"""Offline checks for the reviewed PMC Open Access XML records. Python 3.10+."""
import argparse
import hashlib
import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

base = Path(__file__).resolve().parent


def content(node):
    return " ".join("".join(node.itertext()).split()) if node is not None else ""


def check(ok, field):
    if not ok:
        raise ValueError(field)


def verify(key, row, sources, args):
    name = "PMC" + key + ".1"
    path = args.cache / ("PMC" + key + ".xml")
    if not path.exists() and args.fetch:
        url = f"https://pmc-oa-opendata.s3.amazonaws.com/{name}/{name}.xml"
        with urllib.request.urlopen(url, timeout=60) as stream:
            data = stream.read(32 * 1024 * 1024)
        check(hashlib.sha256(data).hexdigest() == row["xmlSHA256"], url)
        path.write_bytes(data)
    data = path.read_bytes()
    check(hashlib.sha256(data).hexdigest() == row["xmlSHA256"], path)
    root = ET.fromstring(data)
    meta = root.find("front/article-meta")
    check(content(meta.find("article-id[@pub-id-type='doi']")) == row["doi"], key + " DOI")
    check(content(meta.find("title-group/article-title")) == row["title"], key + " title")
    names = meta.findall(".//contrib[@contrib-type='author']/name")
    check(len(names) == len(row["authors"]), key + " author count")
    for author, by in zip(names, row["authors"]):
        check(content(author.find("surname")) in by, key + " " + by)
    terms = meta.find("permissions")
    check(content(terms.find("copyright-statement")) == row["copyright"], key + " notice")
    check("creativecommons.org/licenses/" + row["license"] in ET.tostring(terms, encoding="unicode"), key + " licence")
    if not row["copyright"]:
        check(row.get("citation"), key + " citation")
    for ref, src in sources.items():
        if key != src["paper"]:
            continue
        fig = root.find(".//fig[@id='" + src["anchor"] + "']")
        check(fig is not None, ref + " anchor")
        label = re.search(r"[0-9]+", content(fig.find("label")))
        check(label and int(label[0]) == src["figure"], ref + " label")
        check(content(fig.find("caption")), ref + " caption")
        if args.captions:
            print(ref, content(fig.find("caption")))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("--fetch", action="store_true")
    parser.add_argument("--captions", action="store_true")
    args = parser.parse_args()
    check(not args.cache.resolve().is_relative_to(base.parent.parent), "Keep the cache outside the repository")
    args.cache.mkdir(exist_ok=True, parents=True)
    papers = json.loads((base / "papers.json").read_text(encoding="utf-8"))
    sources = json.loads((base / "sources.json").read_text(encoding="utf-8"))
    for key, row in papers.items():
        verify(key, row, sources, args)
    print("Checked", len(papers), "records and", len(sources), "source entries")


if __name__ == "__main__":
    main()
