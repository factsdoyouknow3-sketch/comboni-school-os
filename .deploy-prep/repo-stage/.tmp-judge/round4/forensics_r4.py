#!/usr/bin/env python3
"""Round-4 final forensic pass. Same coords/method as rounds 1-3.
Verifies the 5 round-4 changes + full regression battery on round4 shots."""
from PIL import Image
import numpy as np

R1L = '/home/z/my-project/shots/round1-light.png'
R1D = '/home/z/my-project/shots/round1-dark.png'
R2L = '/home/z/my-project/shots/round2-light.png'
R2D = '/home/z/my-project/shots/round2-dark.png'
R3L = '/home/z/my-project/shots/round3-light.png'
R3D = '/home/z/my-project/shots/round3-dark.png'
R4L = '/home/z/my-project/shots/round4-light.png'
R4D = '/home/z/my-project/shots/round4-dark.png'
OUT = '/home/z/my-project/.tmp-judge/round4'

G = {
    'hero': (296, 73, 442, 226),
    'name': (428, 147, 111, 43),
    'tile_addmarks':   (750, 73, 244, 108),
    'tile_timetable':  (1004, 73, 244, 108),
    'tile_attendance': (750, 191, 244, 108),
    'tile_postnews':   (1004, 191, 244, 108),
    'go_addmarks': (951, 112, 30, 30),
    'go_timetable': (1205, 112, 30, 30),
    'go_attendance': (951, 230, 30, 30),
    'go_postnews': (1205, 230, 30, 30),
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

imgl = load(R4L); imgd = load(R4D)

# ===================== CHECK 1: hero BL/BR saturation =====================
print('=' * 78)
print('CHECK 1 — LIGHT hero BL/BR quadrant S (R1 25, R2 29-30, R3 33-35; bar >=38; stops now #f6dc9a/#e6b755)')
print('=' * 78)
for path, tag in ((R3L, 'R3'), (R4L, 'R4')):
    img = load(path)
    hero = img[73:73+226, 296:296+442]
    bl = hero[113:113+103, 6:6+209]
    br = hero[113:113+103, 221:221+209]
    h_, s_, v_ = hsv(hero)
    clay = ~(((h_ >= 95) & (h_ <= 175) & (s_ >= 0.12)) | (v_ < 0.55))
    bt = img[73+150:73+220, 296+6:296+436]
    print(f'{tag}: BL {hx(bl.mean(axis=(0,1)))} S={sat_px(bl)*100:.0f}%  |  BR {hx(br.mean(axis=(0,1)))} S={sat_px(br)*100:.0f}%  |  clay-only {s_[clay].mean()*100:.0f}%  |  bottom-third {hx(bt.mean(axis=(0,1)))} S={sat_px(bt)*100:.0f}%')
crop_save(imgl, G['hero'], 'r4-light-hero')

# ===================== CHECK 2: Post-news sub spread =====================
print()
print('=' * 78)
print('CHECK 2 — LIGHT Post-news sub spread (R3: 46, bar >=50; color now rgba(66,41,7,.96))')
print('=' * 78)
for path, tag in ((R3L, 'R3'), (R4L, 'R4')):
    img = load(path)
    for key, tname in TILES:
        x, y, w, h = G[key]
        lz = img[y+h-34:y+h-8, x+12:x+120].mean(axis=2)
        p10, p90 = np.percentile(lz, 10), np.percentile(lz, 90)
        sz = img[y+h-24:y+h-8, x+12:x+140].mean(axis=2)
        q10, q90 = np.percentile(sz, 10), np.percentile(sz, 90)
        print(f'{tag} {tname:11s} label-zone {p90-p10:.0f} (p10 {p10:.0f} p90 {p90:.0f})  sub-row {q90-q10:.0f}')
crop_save(imgl, G['tile_postnews'], 'r4-light-tile-postnews')
crop_save(imgl, G['tile_attendance'], 'r4-light-tile-attendance')

# ===================== CHECK 3: wave green px =====================
print()
print('=' * 78)
print('CHECK 3 — LIGHT wave ribbons (R3: 5032; fills now .3/.4; pill/sub boxes 0)')
print('=' * 78)
for path, tag in ((R3L, 'R3'), (R4L, 'R4')):
    img = load(path)
    hero = reg(img, G['hero'])
    h_, s_, v_ = hsv(hero)
    green = (h_ >= 95) & (h_ <= 175) & (s_ >= 0.12) & (v_ >= 0.05)
    ys, xs = np.argwhere(green)[:, 0], np.argwhere(green)[:, 1]
    counts = {}
    for tb, (ox, oy, tw, th) in {'greeting': (23, 74, 419, 44), 'pills': (23, 129, 210, 33), 'sub': (23, 168, 310, 20)}.items():
        counts[tb] = int(((xs >= ox) & (xs < ox+tw) & (ys >= oy) & (ys < oy+th)).sum())
    print(f'{tag}: green px {int(green.sum())}  | boxes: greeting {counts["greeting"]} pills {counts["pills"]} sub {counts["sub"]}')

# ===================== CHECK 4: dark name core saturation =====================
print()
print('=' * 78)
print('CHECK 4 — DARK name gold (R3: mean S47 core S45 lum 191; sensible bar ~48 core; gradient now #f3d282->#d2a44c)')
print('=' * 78)
for path, tag in ((R1D, 'R1'), (R3D, 'R3'), (R4D, 'R4')):
    img = load(path)
    name = reg(img, G['name'])
    name_bg = np.median(name.reshape(-1, 3), axis=0)
    txt = np.abs(name - name_bg).sum(axis=2) > 90
    px = name[txt]
    lums = px.mean(axis=1)
    core = px[lums >= np.percentile(lums, 50)]
    print(f'{tag}: mean {hx(px.mean(axis=0))} S={sat_px(px)*100:.0f}% lum {px.mean():.0f}  |  core {hx(core.mean(axis=0))} S={sat_px(core)*100:.0f}% lum {core.mean():.0f}')
band = imgd[170:188, 424:544]
f = band.astype(float)/255.0
mx = f.max(axis=2); mn = f.min(axis=2)
s = (mx-mn)/np.maximum(mx,1e-9)
gold = (s >= 0.30) & (mx >= 0.5)
if gold.sum() > 10:
    px = band[gold]; lums = px.mean(axis=1)
    core = px[lums >= np.percentile(lums, 60)]
    print(f'R4 swash: visible-gold mean {hx(px.mean(axis=0))} | core {hx(core.mean(axis=0))} S={sat_px(core)*100:.0f}% lum {core.mean():.0f}')
crop_save(imgd, (428, 140, 130, 58), 'r4-dark-name-zoom')

# ===================== CHECK 5: dark add/post dE =====================
print()
print('=' * 78)
print('CHECK 5 — DARK add/post dE (R3: 9.8; top stop now #97550f)')
print('=' * 78)
def tile_means(img):
    out = {}
    for key, tname in TILES:
        x, y, w, h = G[key]
        body = img[y+14:y+h-14, x+14:x+w-46]
        out[key] = (body.mean(axis=(0, 1)), body)
    return out
for path, tag in ((R3D, 'R3'), (R4D, 'R4'), (R4L, 'R4-light'), (R3L, 'R3-light')):
    img = load(path)
    tm = tile_means(img)
    labs = {k: rgb2lab(v[0]) for k, v in tm.items()}
    print(f'{tag}: ' + ' | '.join(f'{k.replace("tile_","")} {hx(v[0])} S={sat_px(v[1])*100:.0f}%' for k, v in tm.items()))
    print(f'   dE add/post {np.linalg.norm(labs["tile_addmarks"]-labs["tile_postnews"]):.1f} | tim/att {np.linalg.norm(labs["tile_timetable"]-labs["tile_attendance"]):.1f} | add/tim {np.linalg.norm(labs["tile_addmarks"]-labs["tile_timetable"]):.1f}')
for k in ('tile_postnews', 'tile_addmarks'):
    crop_save(imgd, G[k], f'r4-dark-tile-{k.replace("tile_","")}')

# ===================== REGRESSION BATTERY =====================
print()
print('=' * 78)
print('REGRESSION BATTERY (R4 vs R3)')
print('=' * 78)
for path, tag in ((R4L, 'LIGHT'), (R4D, 'DARK')):
    img = load(path)
    gray = img.mean(axis=2)
    print(f'--- {tag} ---')
    hue, satv, mxv = hsv(img)
    bpm = (hue >= 195) & (hue <= 300) & (satv >= 0.18) & (mxv >= 0.10)
    print(f'blue/purple share {100*bpm.mean():.2f}%  pure-black {(img.max(axis=2)<=10).mean()*100:.2f}%  global lum {gray.mean():.0f}')
    hero = reg(img, G['hero'])
    h_, s_, v_ = hsv(hero)
    cg = (h_ >= 30) & (h_ <= 55) & (s_ >= 0.45) & (v_ >= 0.60)
    tr = cg[0:60, hero.shape[1]-60:hero.shape[1]]
    print(f'crown check: hero gold-glyph px {int(cg.sum())}, top-right 60x60: {int(tr.sum())}')
    inside_top = gray[73:73+14, 296+10:296+432]
    body = gray[73+30:73+216, 296+20:296+422]
    print(f'hero catchlight gain {inside_top.max()-body.mean():+.0f}')
    for key, tname in TILES:
        x, y, w, h = G[key]
        top8 = gray[y+2:y+10, x+20:x+w-46]
        mid = gray[y+h//2, x+20:x+w-46]
        print(f'   rim {tname:11s} {top8.mean()-mid.mean():+.0f}', end='')
    print()
    # go buttons
    for key in ('go_addmarks', 'go_timetable', 'go_attendance', 'go_postnews'):
        x, y, w, h = G[key]
        sub = img[y-2:y+h+2, x-2:x+w+2].astype(float).mean(axis=2)
        cy, cx = sub.shape[0]/2, sub.shape[1]/2
        ys_, xs_ = np.mgrid[0:sub.shape[0], 0:sub.shape[1]]
        rr_ = np.sqrt((ys_-cy)**2 + (xs_-cx)**2)
        prof = [sub[(rr_ >= r-.5) & (rr_ < r+.5)].mean() for r in np.arange(1, 17, 1)]
        print(f'   go {key.replace("go_",""):11s} {" ".join(f"{v:.0f}" for v in prof)}')
    # right-edge halo
    for key in ('tile_timetable', 'tile_postnews'):
        x, y, w, h = G[key]
        ym = y + h // 2
        prof = [img[ym, x+w+dx].mean() for dx in range(0, 10)]
        print(f'   right-of {key.replace("tile_",""):11s}: {" ".join(f"{v:.0f}" for v in prof)}')

# gaps (pure-gap definition from round 3)
print()
print('PURE-GAP strips (bars: G-R <= +6):')
for path, tag in ((R4L, 'LIGHT'),):
    img = load(path)
    strips = [('below Add marks (pure)', 182, 191, 760, 984), ('below Timetable (pure)', 182, 191, 1014, 1238),
              ('below Attendance', 300, 311, 760, 984), ('below Post news', 300, 311, 1014, 1238)]
    for nm, y0, y1, x0, x1 in strips:
        s = img[y0:y1, x0:x1]
        print(f'   {tag} {nm:26s}: lum {s.mean(axis=2).mean():.0f}  G-R {float((s[:,:,1]-s[:,:,0]).mean()):+.1f}')

# KPI pods
print()
print('KPI pods:')
for path, tag in ((R4L, 'LIGHT'), (R4D, 'DARK')):
    img = load(path)
    labs = {}
    parts = []
    for key, tname in (('stat_classes', 'classes'), ('stat_marks', 'marks'), ('stat_homeroom', 'homeroom')):
        x, y, w, h = G[key]
        body = img[y+6:y+h-6, x+6:x+w-6]
        m = body.mean(axis=(0, 1))
        labs[key] = rgb2lab(m)
        rim = img[y+1:y+4, x+20:x+w-20].mean()
        bod = img[y+10:y+h-6, x+20:x+w-20].mean()
        parts.append(f'{tname} {hx(m)} S={sat_px(body)*100:.0f}% rim{rim-bod:+.0f}')
    print(f'{tag}: ' + ' | '.join(parts))
    print(f'   dE: {np.linalg.norm(labs["stat_classes"]-labs["stat_marks"]):.1f} / {np.linalg.norm(labs["stat_marks"]-labs["stat_homeroom"]):.1f} / {np.linalg.norm(labs["stat_classes"]-labs["stat_homeroom"]):.1f}')
crop_save(imgl, G['stat_classes'], 'r4-light-kpi-classes')
crop_save(imgd, G['stat_classes'], 'r4-dark-kpi-classes')
crop_save(imgd, G['hero'], 'r4-dark-hero')
crop_save(imgl, (750, 73, 498, 226), 'r4-light-tiles')
crop_save(imgd, (750, 73, 498, 226), 'r4-dark-tiles')
print('\nDONE round-4 checks')
