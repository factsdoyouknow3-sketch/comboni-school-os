#!/usr/bin/env python3
"""Round-2 re-judge forensics: verify the 26 CSS fixes landed on the round-2
Teacher Home screenshots. Identical methodology/coords as round 1 (.tmp-judge/forensics*.py),
now run on BOTH round1 and round2 PNGs for direct before/after comparison.
Also saves evidence crops under .tmp-judge/round2/. Read-only on shots."""
from PIL import Image
import numpy as np
import os

R1L = '/home/z/my-project/shots/round1-light.png'
R1D = '/home/z/my-project/shots/round1-dark.png'
R2L = '/home/z/my-project/shots/round2-light.png'
R2D = '/home/z/my-project/shots/round2-dark.png'
OUT = '/home/z/my-project/.tmp-judge/round2'

# DOM rects verified live (match round 1 exactly)
G = {
    'hero': (296, 73, 442, 226),
    'name': (428, 147, 111, 43),
    'greeting': (319, 147, 396, 43),
    'sub': (319, 241, 396, 18),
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

def reg(img, r, inset=0):
    x, y, w, h = r
    return img[y + inset:y + h - inset, x + inset:x + w - inset]

def crop_save(img, r, name, inset=0):
    x, y, w, h = r
    Image.fromarray(img[y + inset:y + h - inset, x + inset:x + w - inset].astype(np.uint8)).save(f'{OUT}/{name}.png')

def load(p):
    return np.asarray(Image.open(p).convert('RGB')).astype(int)

def sat_mean(reg_):
    f = reg_.astype(float) / 255.0
    mx = f.max(axis=2); mn = f.min(axis=2)
    return float(((mx - mn) / np.maximum(mx, 1e-9)).mean())

def line(): print('-' * 78)

# ============================================================ VERIF 1
print('=' * 78)
print('VERIF 1 — LIGHT hero clay: BL/BR quadrant saturation (R1: ~25%, target >=38%)')
print('=' * 78)
hx_, hy_, hw_, hh_ = G['hero']
for path, tag in ((R1L, 'R1'), (R2L, 'R2')):
    img = load(path)
    hero = img[hy_:hy_ + hh_, hx_:hx_ + hw_]
    print(f'{tag} hero quadrant means:')
    for q, (ox, oy, w, h) in {'top-left': (6, 6, hw_//2-6, hh_//2-6),
                              'top-right': (hw_//2, 6, hw_//2-6, hh_//2-6),
                              'bot-left': (6, hh_//2, hw_//2-6, hh_//2-10),
                              'bot-right': (hw_//2, hh_//2, hw_//2-6, hh_//2-10)}.items():
        r = hero[oy:oy+h, ox:ox+w]
        print(f'   {q:10s} {hx(r.mean(axis=(0,1)))}  S={sat_mean(r)*100:.0f}%')
    # clay-only: drop strongly green px (ribbons) + very dark px (text) to isolate clay
    h_, s_, v_ = hsv(hero)
    clay = ~(((h_ >= 95) & (h_ <= 175) & (s_ >= 0.12)) | (v_ < 0.55))
    if clay.sum() > 100:
        print(f'   clay-only S (excl green ribbons + dark text): {s_[clay].mean()*100:.0f}%  n={int(clay.sum())}')
    low = hero[hh_//2:, :]  # whole lower half
    print(f'   lower-half mean {hx(low.mean(axis=(0,1)))}  S={sat_mean(low)*100:.0f}%')
crop_save(load(R2L), G['hero'], 'r2-hero-light')

# ============================================================ VERIF 2
print()
print('=' * 78)
print('VERIF 2 — LIGHT gap strips below tiles (R1: lum 199-221, G-R +7..+16; target lum>=230, G-R<=+6)')
print('=' * 78)
for path, tag in ((R1L, 'R1'), (R2L, 'R2')):
    img = load(path)
    # content-area page bg reference: right margin + band between capsule & KPIs
    bg_right = img[100:280, 1256:1279]
    print(f'{tag} content page-bg ref (right margin): {hx(bg_right.mean(axis=(0,1)))} lum {bg_right.mean():.0f} G-R {float((bg_right[:,:,1]-bg_right[:,:,0]).mean()):+.1f}')
    for key, tname in TILES:
        x, y, w, h = G[key]
        strip = img[y+h+1:y+h+12, x+10:x+w-10]  # 10-11px strip below tile, skip AA row
        lum = strip.mean(axis=2).mean()
        gr = float((strip[:, :, 1] - strip[:, :, 0]).mean())
        gb = float((strip[:, :, 1] - strip[:, :, 2]).mean())
        mn = strip.mean(axis=2).min()
        print(f'   below {tname:11s} strip {strip.shape[0]}x{strip.shape[1]}px: lum {lum:.0f} (min-row {mn:.0f})  G-R {gr:+.1f}  G-B {gb:+.1f}')
    # gap between bottom tiles and AI capsule (299->311)
    strip = img[300:311, 300:1240]
    print(f'   tiles->AIcapsule band: lum {strip.mean(axis=2).mean():.0f}  G-R {float((strip[:,:,1]-strip[:,:,0]).mean()):+.1f}')

# ============================================================ VERIF 3+4
print()
print('=' * 78)
print('VERIF 3/4 — DARK tile pairwise distinctness (R1: addmarks-vs-postnews 2.2 target >=8; timetable-vs-attendance 13.8 target >=18)')
print('=' * 78)
def tile_labs(img):
    out = {}
    for key, tname in TILES:
        x, y, w, h = G[key]
        body = img[y+14:y+h-14, x+14:x+w-46]
        out[key] = (body.mean(axis=(0, 1)), body)
    return out
for path, tag in ((R1D, 'R1'), (R2D, 'R2'), (R2L, 'R2-light'), (R1L, 'R1-light')):
    img = load(path)
    tm = tile_labs(img)
    labs = {k: rgb2lab(v[0]) for k, v in tm.items()}
    print(f'{tag}:')
    for key, tname in TILES:
        m, body = tm[key]
        print(f'   {tname:11s} body mean {hx(m)}  lum {body.mean(axis=2).mean():.0f}  S={sat_mean(body)*100:.0f}%')
    for a, b in (('tile_addmarks', 'tile_postnews'), ('tile_timetable', 'tile_attendance'), ('tile_addmarks', 'tile_timetable')):
        de = np.linalg.norm(labs[a] - labs[b])
        print(f'   deltaE {a.replace("tile_","")} vs {b.replace("tile_","")}: {de:.1f}')
imgd = load(R2D)
crop_save(imgd, G['tile_addmarks'], 'r2-dark-tile-addmarks', inset=0)
crop_save(imgd, G['tile_postnews'], 'r2-dark-tile-postnews')
crop_save(imgd, G['tile_timetable'], 'r2-dark-tile-timetable')
crop_save(imgd, G['tile_attendance'], 'r2-dark-tile-attendance')
imgl = load(R2L)
crop_save(imgl, G['tile_attendance'], 'r2-light-tile-attendance')
crop_save(imgl, G['tile_postnews'], 'r2-light-tile-postnews')

# ============================================================ VERIF 5
print()
print('=' * 78)
print('VERIF 5 — DARK name gold (R1: #cfb373 S=44%; target closer to #e8c986, S>=55%)')
print('=' * 78)
for path, tag in ((R1D, 'R1'), (R2D, 'R2')):
    img = load(path)
    name = reg(img, G['name'])
    name_bg = np.median(name.reshape(-1, 3), axis=0)
    txt = np.abs(name - name_bg).sum(axis=2) > 90
    px = name[txt]
    f = px / 255.0
    mx = f.max(axis=1); mn = f.min(axis=1)
    ns = float(((mx - mn) / np.maximum(mx, 1e-9)).mean())
    print(f'{tag}: text px={int(txt.sum())} mean {hx(px.mean(axis=0))} lum {px.mean():.0f} S={ns*100:.0f}%')
crop_save(imgd, (428, 140, 130, 58), 'r2-dark-name-zoom')

# ============================================================ VERIF 6
print()
print('=' * 78)
print('VERIF 6 — LIGHT wave ribbons (R1: ~1309 green px, target >=5000; pill/sub boxes must stay 0)')
print('=' * 78)
def ribbon_count(img, dark=False):
    hero = reg(img, G['hero'])
    h_, s_, v_ = hsv(hero)
    smin = 0.18 if dark else 0.12
    green = (h_ >= 95) & (h_ <= 175) & (s_ >= smin) & (v_ >= 0.05)
    return green, hero
for path, tag in ((R1L, 'R1'), (R2L, 'R2')):
    img = load(path)
    green, _ = ribbon_count(img)
    ys, xs = np.argwhere(green)[:, 0], np.argwhere(green)[:, 1]
    print(f'{tag}: green px in hero: {int(green.sum())}  extent x {xs.min()}-{xs.max()} y {ys.min()}-{ys.max()}')
    for tb, (ox, oy, tw, th) in {'greeting': (23, 74, 419, 44), 'pills': (23, 129, 210, 33), 'sub': (23, 168, 310, 20)}.items():
        ov = int(((xs >= ox) & (xs < ox+tw) & (ys >= oy) & (ys < oy+th)).sum())
        print(f'   green px inside {tb:9s} box: {ov}')
for path, tag in ((R1D, 'R1'), (R2D, 'R2')):
    img = load(path)
    green, _ = ribbon_count(img, dark=True)
    print(f'{tag} DARK green px in hero: {int(green.sum())}')

# ============================================================ VERIF 7
print()
print('=' * 78)
print('VERIF 7 — LIGHT bottom-row sub-label contrast (R1: spread 40-42, target >=50)')
print('=' * 78)
for path, tag in ((R1L, 'R1'), (R2L, 'R2')):
    img = load(path)
    print(f'{tag} label-zone (same zones as round 1):')
    for key, tname in TILES:
        x, y, w, h = G[key]
        lz = img[y+h-34:y+h-8, x+12:x+120].mean(axis=2)
        p10, p90 = np.percentile(lz, 10), np.percentile(lz, 90)
        print(f'   {tname:11s} p10-p90 lum spread {p90-p10:.0f}  (p10 {p10:.0f} p90 {p90:.0f})')
    # dedicated sub-label rows only (lower half of label zone, where sub text sits)
    for key, tname in (('tile_attendance', 'Attendance'), ('tile_postnews', 'Post news')):
        x, y, w, h = G[key]
        sz = img[y+h-24:y+h-8, x+12:x+140].mean(axis=2)
        p10, p90 = np.percentile(sz, 10), np.percentile(sz, 90)
        print(f'   {tname:11s} SUB-ROW ONLY spread {p90-p10:.0f}  (p10 {p10:.0f} p90 {p90:.0f})')

# ============================================================ VERIF 8
print()
print('=' * 78)
print('VERIF 8 — KPI pods (R1 light S 25/20/28 dE 40.8/36.3/31.3; R1 dark S 75/58/71 dE 51.4/37.4/35.9; targets dE>=25 pairwise, more saturated)')
print('=' * 78)
for path, tag in ((R1L, 'R1-light'), (R2L, 'R2-light'), (R1D, 'R1-dark'), (R2D, 'R2-dark')):
    img = load(path)
    print(f'{tag}:')
    labs = {}
    for key, tname in (('stat_classes', 'My Classes'), ('stat_marks', 'Needs Marks'), ('stat_homeroom', 'Homeroom')):
        x, y, w, h = G[key]
        body = img[y+6:y+h-6, x+6:x+w-6]
        m = body.mean(axis=(0, 1))
        labs[key] = rgb2lab(m)
        print(f'   {tname:12s} body {hx(m)}  S={sat_mean(body)*100:.0f}%')
    for a, b in (('stat_classes', 'stat_marks'), ('stat_marks', 'stat_homeroom'), ('stat_classes', 'stat_homeroom')):
        print(f'   dE {a.replace("stat_","")}/{b.replace("stat_","")}: {np.linalg.norm(labs[a]-labs[b]):.1f}')
crop_save(imgl, G['stat_classes'], 'r2-light-kpi-classes')
crop_save(imgd, G['stat_classes'], 'r2-dark-kpi-classes')
print()
print('DONE part 1 (verifications 1-8)')
