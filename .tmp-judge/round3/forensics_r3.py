#!/usr/bin/env python3
"""Round-3 re-judge forensics: verify the 7 round-3 CSS fixes landed on
round3-{light,dark}.png. Identical methodology/coords as rounds 1-2.
R1 = round1 shots (historical baseline), R2 = round2 shots, R3 = round3.
Crops saved under .tmp-judge/round3/. Read-only."""
from PIL import Image
import numpy as np

R1L = '/home/z/my-project/shots/round1-light.png'
R1D = '/home/z/my-project/shots/round1-dark.png'
R2L = '/home/z/my-project/shots/round2-light.png'
R2D = '/home/z/my-project/shots/round2-dark.png'
R3L = '/home/z/my-project/shots/round3-light.png'
R3D = '/home/z/my-project/shots/round3-dark.png'
OUT = '/home/z/my-project/.tmp-judge/round3'

G = {
    'hero': (296, 73, 442, 226),
    'name': (428, 147, 111, 43),
    'tile_addmarks':   (750, 73, 244, 108),
    'tile_timetable':  (1004, 73, 244, 108),
    'tile_attendance': (750, 191, 244, 108),
    'tile_postnews':   (1004, 191, 244, 108),
    'ai': (296, 311, 952, 64),
    'stat_classes':  (296, 387, 311, 68),
    'stat_marks':     (617, 387, 311, 68),
    'stat_homeroom':  (937, 387, 311, 68),
}
TILES = [('tile_addmarks', 'Add marks'), ('tile_timetable', 'Timetable'),
         ('tile_attendance', 'Attendance'), ('tile_postnews', 'Post news')]

def hx(rgb): return '#%02x%02x%02x' % tuple(int(round(c)) for c in rgb)
def load(p): return np.asarray(Image.open(p).convert('RGB')).astype(int)
def reg(img, r, inset=0):
    x, y, w, h = r
    return img[y+inset:y+h-inset, x+inset:x+w-inset]
def sat_px(a):
    a = a.reshape(-1, 3).astype(float) / 255.0
    mx = a.max(axis=1); mn = a.min(axis=1)
    return float(((mx - mn) / np.maximum(mx, 1e-9)).mean())
def hsv(arr):
    f = arr.astype(float) / 255.0
    mx = f.max(axis=2); mn = f.min(axis=2); d = mx - mn
    sat = np.where(mx > 0, d / np.maximum(mx, 1e-9), 0)
    hue = np.zeros_like(mx)
    m = d > 1e-9
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    rr, gg, bb, dd, mxm = r[m], g[m], b[m], d[m], mx[m]
    h = np.where(mxm == rr, ((gg - bb) / dd) % 6,
        np.where(mxm == gg, (bb - rr) / dd + 2, (rr - gg) / dd + 4)) * 60
    hue[m] = h
    return hue, sat, mx
def rgb2lab(c):
    c = np.array(c, dtype=float) / 255.0
    c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    xyz = c @ m.T
    wn = np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 0.008856, xyz ** (1 / 3), 7.787 * xyz + 16 / 116)
    return np.array([116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])])
def crop_save(img, r, name, inset=0):
    x, y, w, h = r
    Image.fromarray(img[y+inset:y+h-inset, x+inset:x+w-inset].astype(np.uint8)).save(f'{OUT}/{name}.png')

# ============================ FIX 1: hero lower-half saturation ============================
print('=' * 78)
print('FIX 1 — LIGHT hero lower-half saturation (R1: 25%, R2: 29-30%, bar >=38%)')
print('=' * 78)
for path, tag in ((R1L, 'R1'), (R2L, 'R2'), (R3L, 'R3')):
    img = load(path)
    hero = img[73:73+226, 296:296+442]
    bl = hero[113:113+103, 6:6+209]
    br = hero[113:113+103, 221:221+209]
    print(f'{tag}: BL {hx(bl.mean(axis=(0,1)))} S={sat_px(bl)*100:.0f}%  |  BR {hx(br.mean(axis=(0,1)))} S={sat_px(br)*100:.0f}%')
    h_, s_, v_ = hsv(hero)
    clay = ~(((h_ >= 95) & (h_ <= 175) & (s_ >= 0.12)) | (v_ < 0.55))
    bt = img[73+150:73+220, 296+6:296+436]
    print(f'      clay-only S={s_[clay].mean()*100:.0f}%  |  bottom-third {hx(bt.mean(axis=(0,1)))} S={sat_px(bt)*100:.0f}%')
crop_save(load(R3L), G['hero'], 'r3-light-hero')

# ============================ FIX 2: gap strips ============================
print()
print('=' * 78)
print('FIX 2 — LIGHT gap strips below tiles (R2: G-R +7.6/+1.2/+7.9/-6.0, lum 222-230; bar G-R<=+6, lum>=230)')
print('=' * 78)
for path, tag in ((R2L, 'R2'), (R3L, 'R3')):
    img = load(path)
    bg = img[100:280, 1256:1279]
    print(f'{tag} page-bg ref: {hx(bg.mean(axis=(0,1)))} lum {bg.mean():.0f} G-R {float((bg[:,:,1]-bg[:,:,0]).mean()):+.1f}')
    for key, tname in TILES:
        x, y, w, h = G[key]
        strip = img[y+h+1:y+h+12, x+10:x+w-10]
        lum = strip.mean(axis=2).mean()
        gr = float((strip[:, :, 1] - strip[:, :, 0]).mean())
        print(f'   below {tname:11s}: lum {lum:.0f}  G-R {gr:+.1f}')
    strip = img[300:311, 300:1240]
    print(f'   tiles->capsule band: lum {strip.mean(axis=2).mean():.0f}  G-R {float((strip[:,:,1]-strip[:,:,0]).mean()):+.1f}')

# ============================ FIX 3: dark addmarks vs postnews ============================
print()
print('=' * 78)
print('FIX 3 — DARK Add-marks vs Post-news dE (R1: 2.2, R2: 7.5, bar >=8)')
print('=' * 78)
for path, tag in ((R1D, 'R1'), (R2D, 'R2'), (R3D, 'R3')):
    img = load(path)
    print(f'{tag}:')
    means = {}
    for key, tname in TILES:
        x, y, w, h = G[key]
        body = img[y+14:y+h-14, x+14:x+w-46]
        m = body.mean(axis=(0, 1))
        means[key] = m
        print(f'   {tname:11s} body {hx(m)}  lum {body.mean(axis=2).mean():.0f}  S={sat_px(body)*100:.0f}%')
    for a, b in (('tile_addmarks', 'tile_postnews'), ('tile_timetable', 'tile_attendance'), ('tile_addmarks', 'tile_timetable')):
        print(f'   dE {a.replace("tile_","")}/{b.replace("tile_","")}: {np.linalg.norm(rgb2lab(means[a])-rgb2lab(means[b])):.1f}')
imgd = load(R3D)
for k in ('tile_addmarks', 'tile_postnews', 'tile_timetable', 'tile_attendance'):
    crop_save(imgd, G[k], f'r3-dark-tile-{k.replace("tile_","")}')

# ============================ FIX 4: dark name gold ============================
print()
print('=' * 78)
print('FIX 4 — DARK name gold (R2: mean #d5bb77 S44%, core #eed186; sensible bar ~48%+ glyph-core S)')
print('=' * 78)
for path, tag in ((R1D, 'R1'), (R2D, 'R2'), (R3D, 'R3')):
    img = load(path)
    name = reg(img, G['name'])
    name_bg = np.median(name.reshape(-1, 3), axis=0)
    txt = np.abs(name - name_bg).sum(axis=2) > 90
    px = name[txt]
    lums = px.mean(axis=1)
    core = px[lums >= np.percentile(lums, 50)]
    print(f'{tag}: text px={int(txt.sum())} mean {hx(px.mean(axis=0))} S={sat_px(px)*100:.0f}% lum {px.mean():.0f} | core {hx(core.mean(axis=0))} S={sat_px(core)*100:.0f}% lum {core.mean():.0f}')
# swash band
for path, tag in ((R2D, 'R2'), (R3D, 'R3')):
    img = load(path)
    band = img[170:188, 424:544]
    f = band.astype(float)/255.0
    mx = f.max(axis=2); mn = f.min(axis=2)
    s = (mx-mn)/np.maximum(mx,1e-9)
    gold = (s >= 0.30) & (mx >= 0.5)
    if gold.sum() > 10:
        px = band[gold]
        lums = px.mean(axis=1)
        core = px[lums >= np.percentile(lums, 60)]
        print(f'{tag} swash: visible-gold mean {hx(px.mean(axis=0))} | core {hx(core.mean(axis=0))} lum {core.mean():.0f}')
crop_save(load(R3D), (428, 140, 130, 58), 'r3-dark-name-zoom')

# ============================ FIX 7 first (ribbons) ============================
print()
print('=' * 78)
print('FIX 7 — LIGHT wave ribbons (R1: 1309, R2: 5023 green px; floor >=5k; pill/sub boxes 0)')
print('=' * 78)
for path, tag in ((R2L, 'R2'), (R3L, 'R3')):
    img = load(path)
    hero = reg(img, G['hero'])
    h_, s_, v_ = hsv(hero)
    green = (h_ >= 95) & (h_ <= 175) & (s_ >= 0.12) & (v_ >= 0.05)
    ys, xs = np.argwhere(green)[:, 0], np.argwhere(green)[:, 1]
    print(f'{tag}: green px in hero: {int(green.sum())}')
    for tb, (ox, oy, tw, th) in {'greeting': (23, 74, 419, 44), 'pills': (23, 129, 210, 33), 'sub': (23, 168, 310, 20)}.items():
        ov = int(((xs >= ox) & (xs < ox+tw) & (ys >= oy) & (ys < oy+th)).sum())
        print(f'   green px inside {tb:9s} box: {ov}')
# glyph-overlap check for R3
img = load(R3L)
hero = reg(img, G['hero'])
h_, s_, v_ = hsv(hero)
green = (h_ >= 95) & (h_ <= 175) & (s_ >= 0.12) & (v_ >= 0.05)
ys, xs = np.argwhere(green)[:, 0], np.argwhere(green)[:, 1]
gbox = (xs >= 23) & (xs < 442) & (ys >= 74) & (ys < 118)
if gbox.sum():
    print(f'R3 greeting-box green px x-range: {xs[gbox].min()}-{xs[gbox].max()} (glyphs end ~x300; box ends 419)')

# ============================ FIX 5: sub-labels ============================
print()
print('=' * 78)
print('FIX 5 — LIGHT bottom-row sub-label contrast (R2: 46/43, sub-rows 38/41; bar >=50)')
print('=' * 78)
for path, tag in ((R2L, 'R2'), (R3L, 'R3')):
    img = load(path)
    print(f'{tag}:')
    for key, tname in TILES:
        x, y, w, h = G[key]
        lz = img[y+h-34:y+h-8, x+12:x+120].mean(axis=2)
        p10, p90 = np.percentile(lz, 10), np.percentile(lz, 90)
        print(f'   {tname:11s} label-zone spread {p90-p10:.0f}  (p10 {p10:.0f} p90 {p90:.0f})')
    for key, tname in (('tile_attendance', 'Attendance'), ('tile_postnews', 'Post news')):
        x, y, w, h = G[key]
        sz = img[y+h-24:y+h-8, x+12:x+140].mean(axis=2)
        p10, p90 = np.percentile(sz, 10), np.percentile(sz, 90)
        print(f'   {tname:11s} SUB-ROW spread {p90-p10:.0f}  (p10 {p10:.0f} p90 {p90:.0f})')
imgl = load(R3L)
crop_save(imgl, G['tile_attendance'], 'r3-light-tile-attendance')
crop_save(imgl, G['tile_postnews'], 'r3-light-tile-postnews')

# ============================ FIX 6: light gold-vs-bronze ============================
print()
print('=' * 78)
print('FIX 6 — LIGHT gold-vs-bronze distinctness (R1: 16.6, R2: 13.4; floor >=12)')
print('=' * 78)
for path, tag in ((R1L, 'R1'), (R2L, 'R2'), (R3L, 'R3')):
    img = load(path)
    means = {}
    for key, tname in TILES:
        x, y, w, h = G[key]
        body = img[y+14:y+h-14, x+14:x+w-46]
        means[key] = body.mean(axis=(0, 1))
        if tag == 'R3':
            print(f'   R3 {tname:11s} body {hx(means[key])} lum {body.mean(axis=2).mean():.0f} S={sat_px(body)*100:.0f}%')
    print(f'{tag}: dE add/post {np.linalg.norm(rgb2lab(means["tile_addmarks"])-rgb2lab(means["tile_postnews"])):.1f} | '
          f'dE tim/att {np.linalg.norm(rgb2lab(means["tile_timetable"])-rgb2lab(means["tile_attendance"])):.1f} | '
          f'dE add/tim {np.linalg.norm(rgb2lab(means["tile_addmarks"])-rgb2lab(means["tile_timetable"])):.1f}')
crop_save(imgl, G['tile_addmarks'], 'r3-light-tile-addmarks')
crop_save(imgd, G['tile_timetable'], 'r3-dark-tile-timetable')

# ============================ KPI pods (regression check) ============================
print()
print('=' * 78)
print('KPI pods regression check (R2 light S 28/22/31 dE 46/40/34.2; dark S 75/58/71 dE 51.4/37.4/35.9)')
print('=' * 78)
for path, tag in ((R2L, 'R2-light'), (R3L, 'R3-light'), (R2D, 'R2-dark'), (R3D, 'R3-dark')):
    img = load(path)
    labs = {}
    parts = []
    for key, tname in (('stat_classes', 'classes'), ('stat_marks', 'marks'), ('stat_homeroom', 'homeroom')):
        x, y, w, h = G[key]
        body = img[y+6:y+h-6, x+6:x+w-6]
        m = body.mean(axis=(0, 1))
        labs[key] = rgb2lab(m)
        parts.append(f'{tname} {hx(m)} S={sat_px(body)*100:.0f}%')
    print(f'{tag}: ' + ' | '.join(parts))
    print(f'   dE: {np.linalg.norm(labs["stat_classes"]-labs["stat_marks"]):.1f} / {np.linalg.norm(labs["stat_marks"]-labs["stat_homeroom"]):.1f} / {np.linalg.norm(labs["stat_classes"]-labs["stat_homeroom"]):.1f}')
crop_save(imgl, G['stat_classes'], 'r3-light-kpi-classes')
print('\nDONE round-3 fix verifications')
