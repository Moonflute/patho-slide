# Serial optical sections

Source — Roy, Bijoyeta, Gupta, Mousumi & Goswami, Bidyut (2023).
[Serial Section Histopathology Image Dataset, Mendeley Data V1](https://doi.org/10.17632/fzskwpzs5j.1)
([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)). Credit, limitations,
modifications and source numbers are available in `public/specimens/serial.html`.
The source does not supply physical spacing, diagnoses, species or stain names.
Display gap is ordinal and adjustable. These data do not correspond to WSI cases.

## Reproduce the committed extracts

The release build and the client use only the committed output. Rebuilding the source
selection separately requires Python 3.11+, NumPy, Pillow with WebP, OpenCV headless 4.12 and Node 24.
From the repository root, pass the unaltered V1 archive to the scripts below.

```sh
curl --fail --location https://data.mendeley.com/public-api/zip/fzskwpzs5j/download/1 --output /tmp/roy.zip
python3 scripts/serial/register.py /tmp/roy.zip /tmp/measurements.json
python3 scripts/serial/publish.py /tmp/roy.zip
python3 scripts/serial/walls.py
node scripts/serial/credits.mjs
node --test tests/serial.test.mjs
```

Compare measurements with `manifest.json`. Allow tiny numerical differences in OpenCV across machines.
The manifest fixes original RGB SHA-256 digests, registration matrices in canvas order,
and an optional window for the matching high-magnification image. The TIFFs remain in
the author's archive. Each of six visually checked intervals has a separate coordinate frame.
Repeated RGB content, abrupt field changes and uncertain high-power matches were excluded.
Comparisons between low-power images use a bandpass for alignment only. Rigid transforms
are obtained with normalized correlation and ECC over the overlap. The high-power view
uses normalized template matching for translation and approximate scale within the same
source number only. Correlation scores measure image agreement and do not validate anatomy.

Source colours are not normalized. Native 1280 × 960 fields are re-encoded as WebP Q90.
Previews are 384 × 288 and 544 × 408 (Q82). Four outer gland boundaries were hand traced in
the colon reference system on eight selected images, with 12 control points per outline.
See `src/serial/traces.ts`. Changing the selection or alignment requires reviewing each
outline anew. Perimeters are interpolated periodically in plane, with linear connections
across sections. Side texture samples a narrow band just inside each boundary. Colour
coding, relief, lighting and any apparent depth between observed planes are illustrative.
No cell identification, lumen segmentation or inferred clinical diagnosis is performed.
