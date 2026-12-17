# Builds the plinth atlas + positions for the JEV forest page from the challenge image.
# Usage: python build_atlas.py <challenge.webp> <logo.png> <out_dir>
import sys, json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
src, logo, out = sys.argv[1:4]
UP = 3
im = Image.open(src).convert('RGB')
a = np.asarray(im).astype(float)
pink = np.clip((a[..., 0] - a[..., 1]) / 200.0, 0, 1)          # 0 black .. 1 pink
m = pink > 0.2
lab, n = ndi.label(ndi.binary_dilation(m, iterations=1))
objs = ndi.find_objects(lab)
size = ndi.sum(m, lab, range(1, n + 1))
pl = []
for o, s in zip(objs, size):
    if s < 50: continue
    h = o[0].stop - o[0].start; w = o[1].stop - o[1].start
    cx = (o[1].start + o[1].stop) / 2; cy = (o[0].start + o[0].stop) / 2
    pl.append([round(cx, 1), round(cy, 1), round(max(w, h) / 2 * 1.18, 1), round(float(s) / (w * h), 2)])
# crisp upscale: bicubic then a steep ramp so edges stay sharp but antialiased
# faint outline symbols are dimmer than filled ones: even out brightness per neighbourhood first
loc = ndi.gaussian_filter(ndi.maximum_filter(pink, size=9), 3)
pn = np.where(loc > 0.12, pink / np.maximum(loc, 0.12), 0)
big = Image.fromarray((np.clip(pn, 0, 1) * 255).astype('uint8')).resize((im.width * UP, im.height * UP), Image.BICUBIC)
b = np.asarray(big).astype(float) / 255
b = np.clip((b - 0.3) / 0.5, 0, 1)
rgb = np.zeros(b.shape + (3,), 'uint8')
rgb[..., 0] = 18 + b * (255 - 18); rgb[..., 1] = 8 + b * (30 - 8); rgb[..., 2] = 14 + b * (140 - 14)
Image.fromarray(rgb).quantize(48, dither=Image.Dither.NONE).save(out + '/atlas.png', optimize=True)
tx, ty = 1421, 731
ti = min(range(len(pl)), key=lambda i: (pl[i][0] - tx) ** 2 + (pl[i][1] - ty) ** 2)
json.dump({'w': im.width, 'h': im.height, 'target': ti, 'p': [p[:3] for p in pl]}, open(out + '/plinths.json', 'w'), separators=(',', ':'))
print(len(pl), 'plinths; target index', ti, pl[ti])
# outline-style lookalikes (low fill) for a uniqueness check
low = sorted(range(len(pl)), key=lambda i: pl[i][3])[:32]
sheet = Image.new('RGB', (8 * 150, 4 * 150))
for k, i in enumerate(low):
    x, y = int(pl[i][0]), int(pl[i][1])
    sheet.paste(big.crop(((x - 25) * UP, (y - 25) * UP, (x + 25) * UP, (y + 25) * UP)).convert('RGB'), ((k % 8) * 150, (k // 8) * 150))
sheet.save(sys.argv[4]) if len(sys.argv) > 4 else None
