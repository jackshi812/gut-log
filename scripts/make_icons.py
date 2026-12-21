"""Generate app icons: a mini calendar of green/yellow/red days on a dark green tile."""
from pathlib import Path
from PIL import Image, ImageDraw

OUT = Path(__file__).resolve().parent.parent / "public"
BG = (61, 107, 87)
PAPER = (246, 244, 239)
COLORS = {"g": (90, 158, 111), "y": (224, 177, 61), "r": (208, 86, 75), "e": (226, 222, 212)}
GRID = ["ggyg", "grgg", "gyge"]


def draw(size: int) -> Image.Image:
    s = 4  # supersample
    W = size * s
    img = Image.new("RGB", (W, W), BG)
    d = ImageDraw.Draw(img)
    pad = W * 0.17
    top = W * 0.2
    d.rounded_rectangle([pad, top, W - pad, W - pad * 0.95], radius=W * 0.07, fill=PAPER)
    # header band
    d.rounded_rectangle([pad, top, W - pad, top + W * 0.13], radius=W * 0.07, fill=(208, 86, 75))
    d.rectangle([pad, top + W * 0.07, W - pad, top + W * 0.13], fill=(208, 86, 75))
    # rings
    for x in (0.36, 0.64):
        d.rounded_rectangle([W * x - W * 0.025, top - W * 0.05, W * x + W * 0.025, top + W * 0.05], radius=W * 0.02, fill=PAPER)
    # cells
    gx0, gy0 = pad + W * 0.06, top + W * 0.19
    gx1, gy1 = W - pad - W * 0.06, W - pad * 0.95 - W * 0.06
    cols, rows = 4, 3
    gap = W * 0.025
    cw = (gx1 - gx0 - gap * (cols - 1)) / cols
    ch = (gy1 - gy0 - gap * (rows - 1)) / rows
    for r, line in enumerate(GRID):
        for c, k in enumerate(line):
            x = gx0 + c * (cw + gap)
            y = gy0 + r * (ch + gap)
            d.rounded_rectangle([x, y, x + cw, y + ch], radius=W * 0.02, fill=COLORS[k])
    return img.resize((size, size), Image.LANCZOS)


OUT.mkdir(exist_ok=True)
for name, size in [("apple-touch-icon.png", 180), ("icon-192.png", 192), ("icon-512.png", 512), ("favicon.png", 64)]:
    draw(size).save(OUT / name)
    print("wrote", name)
