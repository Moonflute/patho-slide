"""Create small previews for the Related material and stain menus.

Source files and credits are the same as for the displayed fields. Fit the
whole teaching field and leave letterboxing to CSS. Run from the repo root.
"""
import sys
from pathlib import Path
from PIL import Image

specimens = Path("public/specimens")
photos = Path("public/lesions")
stains = "ck sem alc iron ret neutrophil pap 9 pas congo pas2 ihc her if fish".split()
lessons = "S-05 P-11 V-04 I-04 H-06 H-05".split()
for name in stains + lessons:
    if sys.argv[1:] and name not in sys.argv[1:]:
        continue
    source = photos / f"{name}.webp" if name in stains else specimens / f"field-{name}-0.webp"
    with Image.open(source) as original:
        original.thumbnail((224, 165), Image.Resampling.LANCZOS)
        original.save(specimens / f"card-{name}.webp", quality=80, method=5)
