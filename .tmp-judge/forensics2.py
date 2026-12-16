#!/usr/bin/env python3
"""Corrected + extended forensics: proper ribbon/text overlap, halo bleed with
valid page references, hero gold richness by quadrant, capsule/orb rims,
crown-region check, KPI pod rim lights. TEMP — deleted after run."""
from PIL import Image
import numpy as np

LIGHT = '/home/z/my-project/shots/round1-light.png'
DARK  = '/home/z/my-project/shots/round1-dark.png'

def hue_sat_val(arr):
    f = arr.astype(float) / 255.0
    mx = f.max(axis=2); mn = f.min(axis=2); d = mx - mn
    sat = np.where(mx > 0, d / np.maximum(mx, 1e-9), 0)
    hue = np.zeros_like(mx)
    m = d > 1e-9
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    rr, gg, bb, dd, mxm = r[m], g[m], b[m], d[m], mx[m]
    h = np.where(mxm == rr, ((gg - bb) / dd) % 6, np.where(mxm == gg, (bb - rr) / dd + 2, (rr - gg) / dd + 4)) * 60
    hue[m] = h
    return hue, sat, mx

def hx(rgb): return '#%02x%02x%02x' % tuple(int(round(c)) for c in rgb)

def analyze(path, label):
    img = np.asarray(Image.open(path).convert('RGB')).astype(int)
    print(f'\n{"="*70}\n{label} — corrected measurements\n{"="*70}')
    HX, HY, HW, HH = 296, 73, 442, 226
    hero = img[HY:HY+HH, HX:HX+HW]

    # --- 1. Ribbon vs text overlap (PROPER mask: green AND saturated AND visible)
    hue, sat, val = hue_sat_val(hero)
    if label.startswith('LIGHT'):
        green = (hue >= 95) & (hue <= 175) & (sat >= 0.12) & (val >= 0.05)
    else:
        green = (hue >= 95) & (hue <= 175) & (sat >= 0.18) & (val >= 0.05)
    ys, xs = np.argwhere(green)[:, 0], np.argwhere(green)[:, 1]
    print(f'RIBBON green px in hero: {int(green.sum())}; extent hero-local x {xs.min()}-{xs.max()} (hero width {HW}), y {ys.min()}-{ys.max()}')
    print(f'  hero-local x-percentiles of green: p5={np.percentile(xs,5):.0f} p50={np.percentile(xs,50):.0f} p95={np.percentile(xs,95):.0f}  (text zone ends ~x420)')
    # text boxes hero-local
    boxes = {'greeting': (23, 74, 419, 44), 'pills': (23, 129, 210, 33), 'sub': (23, 168, 310, 20)}
    for tb, (ox, oy, tw, th) in boxes.items():
        ov = ((xs >= ox) & (xs < ox + tw) & (ys >= oy) & (ys < oy + th)).sum()
        print(f'  green px inside {tb} box: {int(ov)}')
    # gold stroke line extent
    goldline = (hue >= 30) & (hue <= 55) & (sat >= 0.30) & (val >= 0.55)
    if goldline.sum():
        gy, gx = np.argwhere(goldline)[:, 0], np.argwhere(goldline)[:, 1]
        print(f'  gold ribbon-stroke px: {int(goldline.sum())}, extent x {gx.min()}-{gx.max()}, y {gy.min()}-{gy.max()}')

    # --- 2. Hero gold richness by quadrant (is it pale/chalky?)
    quads = {'top-left': (6, 6, HW//2-6, HH//2-6), 'top-right': (HW//2, 6, HW//2-6, HH//2-6),
             'bot-left': (6, HH//2, HW//2-6, HH//2-10), 'bot-right': (HW//2, HH//2, HW//2-6, HH//2-10)}
    print('HERO quadrant means (base clay):')
    for q, (ox, oy, w, h) in quads.items():
        reg = hero[oy:oy+h, ox:ox+w]
        f = reg.astype(float)/255.0
        mx = f.max(axis=2); mn = f.min(axis=2)
        s = ((mx-mn)/np.maximum(mx,1e-9)).mean()
        print(f'  {q:10s} {hx(reg.mean(axis=(0,1)))}  V={mx.mean()*100:.0f}% S={s*100:.0f}%')
    print(f'  SPEC anchors: light base #FFFBEA/#FFF0C0/#F2D285 (S of #F2D285 = 45%); dark base #12301F/#0E2018')

    # --- 3. Halo bleed: vertical profiles below each tile + horizontal right of tile
    # Page baseline: sample x 40-120 (left margin, no content) at the same y-bands
    print('TILE EDGES — bleed profiles (lum + green-tint G-R along outward normal):')
    tiles = {'Add marks': (750, 73, 244, 108), 'Timetable': (1004, 73, 244, 108),
             'Attendance': (750, 191, 244, 108), 'Post news': (1004, 191, 244, 108)}
    for t, (x, y, w, h) in tiles.items():
        xm = x + w // 2
        prof_lum, prof_gr, prof_gb = [], [], []
        for dy in range(0, 26):
            yy = y + h + dy
            if yy >= 900: break
            px = img[yy, xm]
            prof_lum.append(px.mean()); prof_gr.append(px[1]-px[0]); prof_gb.append(px[1]-px[2])
        # page baseline at left margin for same rows
        base = img[y+h:y+h+26, 40:120]
        bl = base.mean(axis=(0,1))
        bgr = (base[:,:,1]-base[:,:,0]).mean(); bgb = (base[:,:,1]-base[:,:,2]).mean()
        print(f'  {t:11s} below-edge lum: {" ".join(f"{v:.0f}" for v in prof_lum)}  | page baseline lum {bl.mean():.0f} G-R {bgr:+.1f}')
        print(f'               G-R tints: {" ".join(f"{v:+.0f}" for v in prof_gr)} | G-B: {" ".join(f"{v:+.0f}" for v in prof_gb)} | page G-R {bgr:+.1f} G-B {bgb:+.1f}')
    # right-of-tile profiles for right column (margin to viewport edge 1248->1280)
    for t in ('Timetable', 'Post news'):
        x, y, w, h = tiles[t]
        ym = y + h // 2
        prof = [img[ym, x + w + dx].mean() for dx in range(0, 30) if x + w + dx < 1280]
        tint = [(img[ym, x+w+dx][1]-img[ym, x+w+dx][0]) for dx in range(0, 30) if x+w+dx < 1280]
        print(f'  {t:11s} right-of-edge lum: {" ".join(f"{v:.0f}" for v in prof)} | G-R: {" ".join(f"{v:+d}" for v in tint)}')

    # --- 4. AI capsule rim + orb sparkles
    ax, ay, aw, ah = 296, 311, 952, 64
    cap = img[ay:ay+ah, ax:ax+aw]
    rim = cap[1:4, 80:-80].mean(); body = cap[20:-20, 200:800].mean(axis=(0,1))
    print(f'AI CAPSULE: top rim lum {rim:.0f} vs body lum {img[ay:ay+ah, ax:ax+aw][20:-20, 200:800].mean():.0f} (rim gain {rim - img[ay:ay+ah, ax:ax+aw][20:-20, 200:800].mean():+.0f})')
    # orb sparkle: bright gold pixels near orb
    obx, oby = 307, 322
    orbzone = img[oby-8:oby+50, obx-8:obx+50]
    ohue, osat, oval = hue_sat_val(orbzone)
    spark = (ohue >= 35) & (ohue <= 60) & (osat >= 0.30) & (oval >= 0.72)
    print(f'  orb zone bright-gold (sparkle/rim) px: {int(spark.sum())} of {orbzone.shape[0]*orbzone.shape[1]}')

    # --- 5. KPI pod top rim (lit?)
    stats = {'My Classes': (296, 387, 311, 68), 'Needs Marks': (617, 387, 311, 68), 'Homeroom': (937, 387, 311, 68)}
    for t, (x, y, w, h) in stats.items():
        rim = img[y+1:y+4, x+20:x+w-20].mean()
        bod = img[y+10:y+h-6, x+20:x+w-20].mean()
        print(f'KPI {t:12s} top-rim lum {rim:.0f} vs body {bod:.0f} (rim gain {rim-bod:+.0f})')

    # --- 6. Crown-region: old crown sat at hero top-right (per git history it was
    # an absolute span in hero). Scan hero corners for isolated solid gold clusters
    # that are NOT part of ribbons: small dense blobs S>=45% V>=60% hue 30-55
    hue2, sat2, val2 = hue_sat_val(hero)
    crownish = (hue2 >= 30) & (hue2 <= 55) & (sat2 >= 0.45) & (val2 >= 0.60)
    print(f'CROWN-ISH solid-gold glyph px in hero (S>=45%,V>=60%): {int(crownish.sum())}')
    if crownish.sum():
        cys, cxs = np.argwhere(crownish)[:, 0], np.argwhere(crownish)[:, 1]
        # cluster into row bands to see where they live
        hist_y = np.histogram(cys, bins=12, range=(0, HH))[0]
        print(f'  distribution over 12 y-bands of hero: {hist_y.tolist()} (text name band is y-band ~3-4)')

    # --- 7. Text crispness at 4x zoom: 'Yonas' glyph edge width
    # sample horizontal profile across a letter stroke
    ny, nx = 147, 428  # name bbox
    zone = img[ny+8:ny+34, nx:nx+111].mean(axis=2)
    edges = []
    for row in zone[::4]:
        for i in range(len(row)-1):
            if abs(row[i] - row[i+1]) > 25:
                edges.append(abs(row[i] - row[i+1]))
    print(f'NAME glyph edge strengths: n={len(edges)}, mean jump {np.mean(edges) if edges else 0:.0f} lum/px (crisp vector text: >40/px with 1px AA)')

for p, l in ((LIGHT, 'LIGHT MODE'), (DARK, 'DARK MODE')):
    analyze(p, l)
