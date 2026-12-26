"""Create a catalogue image from the 3D viewer. Run from the repo root."""
import subprocess
from PIL import Image
im = Image.frombytes('RGBA', (544,400), subprocess.check_output(['node', 'scripts/barrier/preview.mjs']))
base = Image.new('RGB', im.size, (34,41,50))
base.paste(im, mask=im.getchannel('A'))
base.resize((272,200),Image.Resampling.LANCZOS).save('public/specimens/barrier.webp', quality=88, method=5)
