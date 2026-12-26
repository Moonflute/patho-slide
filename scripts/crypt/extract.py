"""Rebuild the colon reading room from PMC9500441.1. No network I/O."""
from hashlib import sha256
import json
from pathlib import Path
import subprocess
import sys

from PIL import Image

SOURCE = json.loads(Path(__file__).with_name("source.json").read_text(encoding="utf-8"))
FRAMES = 96
SHEETS = 12
COLUMNS = 4
ROWS = 2


def require_file(path):
    if sha256(path.read_bytes()).hexdigest() != SOURCE["sha256"][path.name]:
        raise ValueError(f"Unexpected edition of {path.name}")
    return path


def rotate(path, view, dest):
    """Group one turn into small, consecutive sets for direct access."""
    x, y, w, h = view["crop"]
    # 3 repeated turns in 1,000 frames. Use the first one, without retouching,
    # optical flow, segmentation, audio or any interpolated intermediate views.
    indices = [round(333 * i / FRAMES) for i in range(FRAMES)]
    chosen = "+".join(f"eq(n\\,{n})" for n in indices)
    filters = (f"select={chosen},crop={w}:{h}:{x}:{y},"
               "scale=in_color_matrix=bt709:out_range=full:"
               "flags=full_chroma_int+accurate_rnd+bilinear")
    pixels = subprocess.check_output([
        "ffmpeg", "-loglevel", "error", "-filter_threads", "1", "-threads", "2",
        "-i", str(require_file(path)), "-map", "0:v:0", "-an", "-vf", filters,
        "-frames:v", str(FRAMES), "-fps_mode", "passthrough",
        "-pix_fmt", "rgb24", "-f", "rawvideo", "-"
    ])
    size = 3 * w * h
    assert FRAMES == SHEETS * COLUMNS * ROWS and len(pixels) == FRAMES * size
    for shift in range(SHEETS):
        image = Image.new("RGB", (COLUMNS * w, ROWS * h))
        for index in range(COLUMNS * ROWS):
            start = (index + shift * COLUMNS * ROWS) * size
            frame = Image.frombytes("RGB", (w, h), pixels[start:start + size])
            image.paste(frame, (index % COLUMNS * w, index // COLUMNS * h))
        image.save(dest / f"{view['id']}-{shift}.png", compress_level=2)


def extract(src, dest):
    dest.mkdir(exist_ok=True, parents=True)
    for v in SOURCE["views"]:
        rotate(src / f"mmc{v['supplement']}.mp4", v, dest)
        print(v["id"], FRAMES, flush=True)
    pdf = require_file(src / f"{SOURCE['pmc']}.pdf")
    for page in (5, 7, 12):
        subprocess.run([
            "pdftoppm", "-f", str(page), "-l", str(page), "-r", "300", "-png",
            "-singlefile", str(pdf), str(dest / f"page{page}")
        ], check=True)


if __name__ == "__main__":
    extract(Path(sys.argv[1]), Path(sys.argv[2]))
