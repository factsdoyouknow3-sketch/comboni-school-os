#!/usr/bin/env python3
"""Round-2 re-judge, part 2: global invariants + deeper diagnostics.
Same methodology as round-1 forensics. Saves crops under .tmp-judge/round2/."""
from PIL import Image
import numpy as np

R1L = '/home/z/my-project/shots/round1-light.png'
R1D = '/home/z/my/shots-dummy' if False else '/home/z/my-project/shots/round1-dark.png'
R2L = '/home/z/my-project/shots/round2-light.png'
R2D = '/home/z/my-project/shots/round2-dark.png'
R2M = '/home/z/my-project/shots/round2-light-mobile.png'
OUT = '/home/z/my-project/.tmp-judge/round2'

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
    'ai_badge': (307, 322, 42, 42),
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
def hue_mask(arr, h0, h1, s_min, v_min):
    f = arr.astype(float) / 255.0
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    mx = f.max(axis=2); mn = f.min(axis=2); d = mx - mn
    sat = np.where(mx > 0, d / np.maximum(mx, 1e-9), 0)
    hue = np.zeros_like(mx)
    m = d > 1e-9
    rr, gg, bb, dd, mxm = r[m], g[m], b[m], d[m], mx[m]
    h = np.where(mxm == rr, ((gg - bb) / dd) % 6,
        np.where(mxm == gg, (bb - rr) / dd + 2, (rr - gg) / dd + 4)) * 60
    hue[m] = h
    return (hue >= h0) & (hue <= h1) & (sat >= s_min) & (mx >= v_min), hue, sat, mx
def sat_mean(reg_):
    a = reg_.reshape(-1, 3).astype(float) / 255.0
    mx = a.max(axis=1); mn = a.min(axis=1)
    return float(((mx - mn) / np.maximum(mx, 1e-9)).mean())
def crop_save(img, r, name, inset=0):
    x, y, w, h = r
    Image.fromarray(img[y+inset:y+h-inset, x+inset:x+w-inset].astype(np.uint8)).save(f'{OUT}/{name}.png')

for path, tag in ((R1L, 'R1-LIGHT'), (R2L, 'R2-LIGHT'), (R1D, 'R1-DARK'), (R2D, 'R2-DARK')):
    img = load(path)
    print(f'\n{"="*78}\n{tag}\n{"="*78}')
    gray = img.mean(axis=2)
    print(f'GLOBAL mean luminance: {gray.mean():.1f}/255')
    bp, _, _, _ = hue_mask(img, 195, 300, 0.18, 0.10)
    print(f'BLUE/PURPLE/INDIGO share (hue 195-300, s>=18%): {100*bp.mean():.2f}%  count={int(bp.sum())}')
    loc = np.argwhere(bp)
    if len(loc) > 30:
        ys, xs = loc[:, 0], loc[:, 1]
        print(f'   bbox x {xs.min()}-{xs.max()} y {ys.min()}-{ys.max()}  mean {hx(img[loc[:,0], loc[:,1]].mean(axis=0))}')
    dark_mask = (img.max(axis=2) <= 10)
    print(f'PURE-BLACK (max RGB<=10) share: {100*dark_mask.mean():.2f}%')

    # --- crown check: solid gold glyph clusters in hero, esp. top-right corner
    hero = reg(img, G['hero'])
    cg, hue, sat, val = hue_mask(hero, 30, 55, 0.45, 0.60)
    print(f'CROWN-ISH solid-gold px in hero (S>=45%,V>=60%): {int(cg.sum())}')
    if cg.sum():
        cys, cxs = np.argwhere(cg)[:, 0], np.argwhere(cg)[:, 1]
        hist_y = np.histogram(cys, bins=12, range=(0, hero.shape[0]))[0]
        print(f'   distribution over 12 y-bands: {hist_y.tolist()}')
        # top-right corner 60x60 of hero (old crown location)
        tr = cg[0:60, hero.shape[1]-60:hero.shape[1]]
        print(f'   top-right 60x60 corner gold-glyph px: {int(tr.sum())}')

    # --- name gold: glyph core (upper half of text px by luminance) + swash
    name = reg(img, G['name'])
    name_bg = np.median(name.reshape(-1, 3), axis=0)
    txt = np.abs(name - name_bg).sum(axis=2) > 90
    px = name[txt]
    if len(px) > 50:
        lums = px.mean(axis=1)
        hi = px[lums >= np.percentile(lums, 50)]
        print(f'NAME: all text-px mean {hx(px.mean(axis=0))} S={sat_mean(px)*100:.0f}% | glyph-core(bright 50%) mean {hx(hi.mean(axis=0))} S={sat_mean(hi)*100:.0f}%')

    # --- right-of-edge halo profiles
    print('TILE right-of-edge lum/G-R (dx0..17):')
    for key in ('tile_timetable', 'tile_postnews', 'tile_addmarks', 'tile_attendance'):
        x, y, w, h = G[key]
        ym = y + h // 2
        prof = [img[ym, x+w+dx].mean() for dx in range(0, 18) if x+w+dx < 1280]
        tint = [img[ym, x+w+dx][1]-img[ym, x+w+dx][0] for dx in range(0, 18) if x+w+dx < 1280]
        print(f'   {key.replace("tile_",""):11s} lum {" ".join(f"{v:.0f}" for v in prof)} | G-R {" ".join(f"{v:+d}" for v in tint)}')

    # --- go button rings
    print('GO BUTTON radial lum r1..16 (crisp ring = sharp rise at r3-4, dark plate inside):')
    for key in ('go_addmarks', 'go_timetable', 'go_attendance', 'go_postnews'):
        x, y, w, h = G[key]
        sub = img[y-2:y+h+2, x-2:x+w+2].astype(float)
        g = sub.mean(axis=2)
        cy, cx = g.shape[0]/2, g.shape[1]/2
        ys_, xs_ = np.mgrid[0:g.shape[0], 0:g.shape[1]]
        rr_ = np.sqrt((ys_-cy)**2 + (xs_-cx)**2)
        prof = [g[(rr_ >= r-.5) & (rr_ < r+.5)].mean() for r in np.arange(1, 17, 1)]
        print(f'   {key.replace("go_",""):11s} {" ".join(f"{v:.0f}" for v in prof)}')

    # --- typography: name edge strength + tile label Laplacian
    ny, nx = 147, 428
    zone = img[ny+8:ny+34, nx:nx+111].mean(axis=2)
    edges = []
    for row in zone[::4]:
        for i in range(len(row)-1):
            if abs(row[i]-row[i+1]) > 25:
                edges.append(abs(row[i]-row[i+1]))
    print(f'NAME glyph edge strengths: n={len(edges)} mean {np.mean(edges) if edges else 0:.0f} lum/px')
    def lap(g):
        l = (np.roll(g,1,0)+np.roll(g,-1,0)+np.roll(g,1,1)+np.roll(g,-1,1)-4*g)
        return np.abs(l[1:-1,1:-1]).mean()
    for key, tname in TILES:
        x, y, w, h = G[key]
        lz = img[y+h-34:y+h-8, x+12:x+120].mean(axis=2)
        print(f'   {tname:11s} label Laplacian {lap(lz):5.2f}')

    # --- catchlights: hero top, tile rims, capsule rim, pod rims
    hx_, hy_, hw_, hh_ = G['hero']
    inside_top = gray[hy_:hy_+14, hx_+10:hx_+hw_-10]
    body = gray[hy_+30:hy_+hh_-10, hx_+20:hx_+hw_-20]
    print(f'HERO catchlight gain: {inside_top.max()-body.mean():+.0f} (>=25 wanted)')
    for key, tname in TILES:
        x, y, w, h = G[key]
        top8 = gray[y+2:y+10, x+20:x+w-46]
        mid = gray[y+h//2, x+20:x+w-46]
        print(f'   {tname:11s} rim gain {top8.mean()-mid.mean():+.0f}')
    ax, ay, aw, ah = G['ai']
    cap = img[ay:ay+ah, ax:ax+aw]
    print(f'AI CAPSULE rim gain {cap[1:4, 80:-80].mean() - cap[20:-20, 200:800].mean():+.0f}')
    for key in ('stat_classes', 'stat_marks', 'stat_homeroom'):
        x, y, w, h = G[key]
        rim = img[y+1:y+4, x+20:x+w-20].mean()
        bod = img[y+10:y+h-6, x+20:x+w-20].mean()
        print(f'   KPI {key.replace("stat_",""):12s} rim gain {rim-bod:+.0f}')

# --- greeting-box green px localization (light R2)
print(f'\n{"="*78}\nGREETING-BOX green px localization (R2-LIGHT): are they on glyphs or at box edge?\n{"="*78}')
img = load(R2L)
hero = reg(img, G['hero'])
_, hue, sat, val = hue_mask(hero, 95, 175, 0.12, 0.05)
green = (hue >= 95) & (hue <= 175) & (sat >= 0.12) & (val >= 0.05)
gb = green[74:118, 23:442]  # greeting box rows
ys, xs = np.argwhere(gb)[:, 0], np.argwhere(gb)[:, 1]
if len(xs):
    print(f'green px in greeting box: {len(xs)}; x-range {xs.min()}-{xs.max()} (box 0-419); histogram by x-band of 42px:')
    print('   ' + str(np.histogram(xs, bins=10, range=(0, 420))[0].tolist()))
# glyph columns: 'Good afternoon,' roughly x 23-260 hero-local; report green px x<300 (on/near text) vs x>=350 (edge zone)
print(f'green px at x<300 (over text glyphs area): {int((xs < 300).sum())} / at x>=350: {int((xs >= 350).sum())}')

# --- dark Post-news vs Add-marks: extra evidence, hue split
print(f'\n{"="*78}\nDARK tile hue check (R1 vs R2): bronze Post-news must diverge from gold Add-marks\n{"="*78}')
for path, tag in ((R1D, 'R1'), (R2D, 'R2')):
    img = load(path)
    for key, tname in (('tile_addmarks', 'Add marks (gold)'), ('tile_postnews', 'Post news (bronze)')):
        x, y, w, h = G[key]
        body = img[y+14:y+h-14, x+14:x+w-46]
        _, hue, sat, val = hue_mask(body, 0, 360, 0, 0)
        warm = body[(hue >= 15) & (hue <= 50)]
        print(f'{tag} {tname:20s} body {hx(body.mean(axis=(0,1)))}  warm-hue px mean {hx(warm.mean(axis=0))} ({100*len(warm)/warm.size:.0f}%)')

# --- mobile sanity
print(f'\n{"="*78}\nMOBILE (390x844) sanity: R2-LIGHT-MOBILE\n{"="*78}')
m = load(R2M)
print(f'size {m.shape[1]}x{m.shape[0]}  global lum {m.mean(axis=2).mean():.0f}')
bp, _, _, _ = hue_mask(m, 195, 300, 0.18, 0.10)
print(f'blue/purple share {100*bp.mean():.2f}%')
Image.fromarray(m.astype(np.uint8)[0:500, :]).save(f'{OUT}/r2-mobile-top.png')
Image.fromarray(m.astype(np.uint8)[420:844, :]).save(f'{OUT}/r2-mobile-bottom.png')
crop_save(load(R2L), (296, 73, 442, 226), 'r2-light-hero')
crop_save(load(R2L), (750, 73, 498, 226), 'r2-light-tiles')
crop_save(load(R2D), (750, 73, 498, 226), 'r2-dark-tiles')
crop_save(load(R2L), (296, 311, 952, 64), 'r2-light-capsule')
crop_save(load(R2D), (296, 73, 442, 226), 'r2-dark-hero')
print('crops saved')
