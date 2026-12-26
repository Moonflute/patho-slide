"""Rebuild the OFL UI subset from the pinned npm dependency.
Run from repository root after editing Korean labels. Requires fonttools[woff].
No build-time install is necessary for Pages.
"""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

font = TTFont('node_modules/pretendard/dist/public/variable/PretendardVariable.ttf', recalcTimestamp=False)
options = subset.Options()
options.name_IDs = ['*']
options.name_languages = ['*']
options.layout_features = ['*']
options.hinting = False
options.recalc_timestamp = False
paths = [Path('PLAN.md'), Path('index.html'), *sorted(Path('src').rglob('*'))]
chars = {chr(i) for i in range(32, 256)}
for path in paths:
    if path.suffix in ('.ts', '.tsx', '.css', '.html', '.md'):
        chars.update(path.read_text())
keep = subset.Subsetter(options=options)
keep.populate(text=''.join(sorted(chars)))
keep.subset(font)
# The upstream family name is reserved. Preserve the creators and license records.
for record in font['name'].names:
    if record.nameID in (0, 7, 8, 9, 11, 12, 13, 14):
        continue
    name = record.toUnicode().replace('Pretendard', 'PathoSlideUI').replace('프리텐다드', 'PathoSlideUI')
    record.string = name.encode(record.getEncoding())
font.flavor = 'woff2'
out = Path('src/patho-ui.woff2')
font.save(out)
font = TTFont(out)
print(out, len(font.getBestCmap()), 'characters,', out.stat().st_size, 'bytes')
assert 'Pretendard' not in font['name'].getDebugName(1)
