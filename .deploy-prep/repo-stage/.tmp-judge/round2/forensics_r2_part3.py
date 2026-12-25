#!/usr/bin/env python3
"""Round-2 follow-ups: dark blue/purple localization, dark swash color, divider, misc."""
from PIL import Image
import numpy as np

R1D = '/home/z/my-project/shots/round1-dark.png'
R2D = '/home/z/my-project/shots/round2-dark.png'
R1L = '/home/z/my-project/shots/round1-light.png'
R2L = '/home/z/my-project/shots/round2-light.png'
OUT = '/home/z/my-project/.tmp-judge/round2'

def hx(rgb): return '#%02x%02x%02x' % tuple(int(round(c)) for c in rgb)
def load(p): return np.asarray(Image.open(p).convert('RGB')).astype(int)

def bpmask(img):
    f = img.astype(float) / 255.0
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    mx = f.max(axis=2); mn = f.min(axis=2); d = mx - mn
    sat = np.where(mx > 0, d / np.maximum(mx, 1e-9), 0)
    hue = np.zeros_like(mx)
    m = d > 1e-9
    rr, gg, bb, dd, mxm = r[m], g[m], b[m], d[m], mx[m]
    h = np.where(mxm == rr, ((gg - bb) / dd) % 6,
        np.where(mxm == gg, (bb - rr) / dd + 2, (rr - gg) / dd + 4)) * 60
    hue[m] = h
    return (hue >= 195) & (hue <= 300) & (sat >= 0.18) & (mx >= 0.10), hue, sat, mx

print('=== DARK blue/purple localization: R2 minus R1 ===')
a = load(R1D); b = load(R2D)
ba, _, _, _ = bpmask(a); bb, _, _, _ = bpmask(b)
new = bb & ~ba
gone = ba & ~bb
print(f'R1 count {int(ba.sum())}  R2 count {int(bb.sum())}  new-in-R2 {int(new.sum())}  gone-in-R2 {int(gone.sum())}')
ys, xs = np.argwhere(new)[:, 0], np.argwhere(new)[:, 1]
if len(ys):
    # coarse 8x8 grid occupancy
    H, W = new.shape
    grid = np.zeros((8, 8), int)
    for yy, xx in zip(ys, xs):
        grid[min(7, yy * 8 // H), min(7, xx * 8 // W)] += 1
    print('new-px distribution over 8x8 grid (rows=y):')
    for row in grid:
        print('   ' + ' '.join(f'{v:6d}' for v in row))
    print(f'new px mean color {hx(b[ys, xs].mean(axis=0))}  mean lum {b[ys, xs].mean():.0f}')
    print(f'mean sat of new px: ', end='')
    f = b[ys, xs] / 255.0
    mx = f.max(axis=1); mn = f.min(axis=1)
    print(f'{float(((mx-mn)/np.maximum(mx,1e-9)).mean())*100:.0f}%  mean V {float(mx.mean())*100:.0f}%')

print()
print('=== DARK swash stroke under name (target #e0bd7a, R1 was #d4af6c) ===')
for path, tag in ((R1D, 'R1'), (R2D, 'R2')):
    img = load(path)
    # swash band: below glyph baseline inside name bbox, y 172..188, x 428..539
    band = img[172:188, 428:539]
    f = band.astype(float) / 255.0
    mx = f.max(axis=2); mn = f.min(axis=2)
    gold = (mx - mn) / np.maximum(mx, 1e-9) >= 0.30
    if gold.sum() > 20:
        px = band[gold]
        print(f'{tag}: swash-band gold px {int(gold.sum())} mean {hx(px.mean(axis=0))} lum {px.mean():.0f}')

print()
print('=== AI divider crispness (R2 light+dark) ===')
for path, tag in ((R2L, 'R2-LIGHT'), (R2D, 'R2-DARK')):
    img = load(path)
    prof = img[343, 356:372, :].mean(axis=1)
    print(f'{tag}: divider x-profile {" ".join(f"{v:.0f}" for v in prof)}')

print()
print('=== LIGHT hero bottom-third means (R1 vs R2) ===')
for path, tag in ((R1L, 'R1'), (R2L, 'R2')):
    img = load(path)
    bt = img[73 + 150:73 + 220, 296 + 6:296 + 436]
    f = bt.astype(float) / 255.0
    mx = f.max(axis=2); mn = f.min(axis=2)
    s = ((mx - mn) / np.maximum(mx, 1e-9)).mean()
    print(f'{tag}: bottom-third mean {hx(bt.mean(axis=(0,1)))}  S={s*100:.0f}%')

print()
print('=== DARK Post-news / Add-marks full-tile (incl. badge zone excluded) Lab check ===')
def rgb2lab(c):
    c = np.array(c, dtype=float) / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ m.T
    wn = np.array([0.95047, 1.0, 1.08883])
    fv = np.where(xyz > 0.008856, xyz ** (1 / 3), 7.787 * xyz + 16 / 116)
    return np.array([116 * fv[1] - 16, 500 * (fv[0] - fv[1]), 200 * (fv[1] - fv[2])])
for path, tag in ((R1D, 'R1'), (R2D, 'R2')):
    img = load(path)
    am = img[73+14:73+108-14, 750+14:750+244-46].mean(axis=(0, 1))
    pn = img[191+14:191+108-14, 1004+14:1004+244-46].mean(axis=(0, 1))
    print(f'{tag}: dLabE(add,post) = {np.linalg.norm(rgb2lab(am)-rgb2lab(pn)):.1f}   add {hx(am)}  post {hx(pn)}')
