"""Prepare generated stills for the 1080x1920 stage.
usage: python3 prep_photo.py src.png dst.jpg [soften]
Upscales a 768x1344 still to 1098x1920, optionally softens the
over-sharpened grass texture first (soften = gaussian radius), then adds a
light unsharp mask so players stay crisp after the upscale.
`python3 prep_photo.py --grain dir` writes three film-grain tiles.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

if sys.argv[1] == '--grain':
    rs = np.random.RandomState(7)
    for i in range(3):
        n = rs.normal(128, 38, (512, 512)).clip(0, 255).astype(np.uint8)
        Image.fromarray(n, 'L').save(f'{sys.argv[2]}/grain_{i}.png')
    sys.exit()

src, dst = sys.argv[1], sys.argv[2]
soften = float(sys.argv[3]) if len(sys.argv) > 3 else 0
fit = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
im = Image.open(src).convert('RGB')
if soften:
    im = im.filter(ImageFilter.GaussianBlur(soften))
if fit < 1:
    # shrink the still and anchor it bottom-centre to give the headline room above the player's head;
    # the thin gaps (top and sides) are filled with a blurred mirror of the photo's own edges
    W, H = im.size; w, h = round(W * fit), round(H * fit)
    small = np.asarray(im.resize((w, h), Image.LANCZOS))
    l = (W - w) // 2; r = W - w - l; top = H - h
    pad = np.pad(small, ((top, 0), (l, r), (0, 0)), mode='symmetric')
    blurred = Image.fromarray(pad).filter(ImageFilter.GaussianBlur(18))
    m = np.zeros((H, W), np.float32); m[top:, l:l + w] = 1
    m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(10)), np.float32)[..., None] / 255
    m = np.minimum(m * 1.6, 1)  # keep the photo itself sharp, feather only the outer few pixels
    im = Image.fromarray((pad * m + np.asarray(blurred, np.float32) * (1 - m)).astype(np.uint8))
h = 1920; w = round(im.width * h / im.height)
im = im.resize((w, h), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.4, percent=45, threshold=2))
im.save(dst, quality=92)
print(dst, im.size)
