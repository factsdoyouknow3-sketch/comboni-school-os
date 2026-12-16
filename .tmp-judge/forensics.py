#!/usr/bin/env python3
"""Pixel forensics on Teacher Home screenshots (light + dark).
Uses exact DOM rects (from live agent-browser session) mapped 1:1 onto the
1280x900 screenshots (verified: live shots match round1 shots to mean diff <0.5).
Produces objective measurements for the 12-criterion design critique.
TEMP FILE — deleted after run. Read-only on project shots."""
from PIL import Image
import numpy as np
import json, colorsys

LIGHT = '/home/z/my-project/shots/round1-light.png'
DARK  = '/home/z/my-project/shots/round1-dark.png'

# DOM rects (x, y, w, h) from live session — identical in both themes
G = {
    'hero':        (296, 73, 442, 226),
    'overline':    (319, 120, 135, 15),
    'greeting':    (319, 147, 396, 43),
    'name':        (428, 147, 111, 43),
    'plate':       (319, 202, 96, 29),
    'day':         (423, 202, 85, 29),
    'sub':         (319, 241, 396, 18),
    'tile_addmarks':   (750, 73, 244, 108),
    'tile_timetable':  (1004, 73, 244, 108),
    'tile_attendance': (750, 191, 244, 108),
    'tile_postnews':   (1004, 191, 244, 108),
    'go_addmarks':  (951, 112, 30, 30),
    'go_timetable': (1205, 112, 30, 30),
    'go_attendance': (951, 230, 30, 30),
    'go_postnews': (1205, 230, 30, 30),
    'badge_addmarks': (763, 86, 42, 42),
    'badge_timetable': (1019, 85, 44, 44),
    'badge_attendance': (763, 204, 48, 34),
    'badge_postnews': (1017, 204, 42, 42),
    'ai':          (296, 311, 952, 64),
    'ai_badge':    (307, 322, 42, 42),
    'ai_divider':  (361, 327, 3, 32),
    'ai_go':       (1203, 327, 32, 32),
    'stat_classes': (296, 387, 311, 68),
    'stat_marks':  (617, 387, 311, 68),
    'stat_homeroom': (937, 387, 311, 68),
}

def hx(rgb):
    return '#%02x%02x%02x' % tuple(int(round(c)) for c in rgb)

def hsv_stats(arr):
    """arr: HxWx3 uint8 -> saturation/value means, hue histogram."""
    f = arr.astype(float) / 255.0
    mx = f.max(axis=2); mn = f.min(axis=2)
    v = mx.mean()
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-9), 0).mean()
    return v, sat

def hue_mask(arr, h0, h1, s_min=0.15, v_min=0.08):
    """pixels whose hue in [h0,h1] (degrees), sat>=s_min, val>=v_min"""
    f = arr.astype(float) / 255.0
    r, g, b = f[..., 0], f[..., 1], f[..., 2]
    mx = f.max(axis=2); mn = f.min(axis=2); d = mx - mn
    sat = np.where(mx > 0, d / np.maximum(mx, 1e-9), 0)
    hue = np.zeros_like(mx)
    m = d > 1e-9
    rr, gg, bb = r[m], g[m], b[m]
    dd = d[m]; mxm = mx[m]
    h = np.where(mxm == rr, ((gg - bb) / dd) % 6,
        np.where(mxm == gg, (bb - rr) / dd + 2, (rr - gg) / dd + 4)) * 60
    hue[m] = h
    return (hue >= h0) & (hue <= h1) & (sat >= s_min) & (mx >= v_min), hue, sat, mx

def region(img, rect, inset=0):
    x, y, w, h = rect
    return img[y+inset:y+h-inset, x+inset:x+w-inset]

def edge_transition_width(profile, bg_ref, body_ref):
    """Given a 1-D luminance profile crossing an edge, measure the 10-90%
    transition width in px between body level and bg level."""
    lo, hi = min(bg_ref, body_ref), max(bg_ref, body_ref)
    if hi - lo < 1e-6: return 0, []
    t10 = lo + 0.1 * (hi - lo); t90 = lo + 0.9 * (hi - lo)
    n = len(profile)
    body = np.mean(profile[:max(2, n // 5)])
    idx_in = None; idx_out = None
    for i, val in enumerate(profile):
        if abs(val - body) < abs(val - bg_ref) if False else False: pass
    # find longest run closest to body then closest to bg
    for i in range(n):
        if abs(profile[i] - body_ref) < abs(profile[i] - bg_ref):
            idx_in = i; break
    for i in range(n - 1, -1, -1):
        if abs(profile[i] - bg_ref) < abs(profile[i] - body_ref):
            idx_out = i; break
    if idx_in is None or idx_out is None: return 0, []
    seg = profile[idx_out:idx_in + 1] if idx_out < idx_in else profile[idx_in:idx_out + 1]
    rising = seg[-1] > seg[0]
    crossed = [i for i in range(len(seg) - 1) if
               (rising and seg[i] < t90 and seg[i + 1] >= t90) or
               (not rising and seg[i] > t90 and seg[i + 1] <= t90)]
    first = None
    for i in range(len(seg) - 1):
        if (rising and seg[i] <= t10 and seg[i + 1] > t10) or (not rising and seg[i] >= t10 and seg[i + 1] < t10):
            first = i; break
    if first is None or not crossed: return 0, seg
    return crossed[0] - first + 1, seg

def laplacian_sharpness(gray):
    """Mean |Laplacian| — higher = crisper edges."""
    lap = (np.roll(gray, 1, 0) + np.roll(gray, -1, 0) + np.roll(gray, 1, 1) + np.roll(gray, -1, 1) - 4 * gray)
    return np.abs(lap[1:-1, 1:-1]).mean()

def analyze(path, label):
    img = np.asarray(Image.open(path).convert('RGB')).astype(int)
    R = {}
    print(f'\n{"="*72}\n{label}: {path}\n{"="*72}')

    # ---------- global ----------
    gray = img.mean(axis=2)
    R['global_mean_lum'] = gray.mean()
    print(f"GLOBAL mean luminance: {gray.mean():.1f}/255  |  page bg sample (far corner 20,850): {hx(img[850,20])}")

    # blue/purple/indigo scan (hue 195-300, sat>=0.18) + near-black scan
    bp_mask, hue, sat, val = hue_mask(img, 195, 300, 0.18, 0.10)
    R['blue_purple_pct'] = 100 * bp_mask.mean()
    print(f"BLUE/PURPLE/INDIGO pixel share (hue 195-300, s>=18%): {100*bp_mask.mean():.2f}%  count={int(bp_mask.sum())}")
    bp_loc = np.argwhere(bp_mask)
    if len(bp_loc) > 30:
        ys, xs = bp_loc[:, 0], bp_loc[:, 1]
        print(f"   blue/purple cluster bbox: x {xs.min()}-{xs.max()}, y {ys.min()}-{ys.max()}  (n={len(bp_loc)})")
        # dominant hex of that cluster
        print(f"   cluster mean color: {hx(img[bp_loc[:,0], bp_loc[:,1]].mean(axis=0))}")
    dark_mask = (img.max(axis=2) <= 10)
    R['pure_black_pct'] = 100 * dark_mask.mean()
    print(f"PURE-BLACK (max RGB<=10) share: {100*dark_mask.mean():.2f}%")

    # ---------- HERO ----------
    hx_, hy, hw, hh = G['hero']
    hero = region(img, G['hero'], inset=6)
    print(f"\nHERO base (inset 6): mean {hx(hero.mean(axis=(0,1)))}  | top-third mean {hx(region(img,(hx_,hy,hw,hh//3),inset=6).mean(axis=(0,1)))}  | bottom-third mean {hx(region(img,(hx_,hy+2*hh//3,hw,hh//3),inset=6).mean(axis=(0,1)))}")
    hv, hs = hsv_stats(hero)
    print(f"   hero V={hv*100:.0f}%  S={hs*100:.0f}%")
    # gold radiance: saturation of warm-gold pixels
    goldm, _, _, _ = hue_mask(hero, 25, 62, 0.12, 0.3)
    R['hero_gold_share'] = 100 * goldm.mean()
    if goldm.sum() > 50:
        R['hero_gold_mean'] = hx(img[hy+6:hy+hh-6, hx_+6:hx_+hw-6][goldm].mean(axis=0))
        print(f"   hero gold-hue share {100*goldm.mean():.0f}%  gold mean {R['hero_gold_mean']}  (vivid gold target: S>=30%, V>=88%)")

    # top catchlight: rows 0-20 inside hero, luminance profile at mid-x
    x_mid = hx_ + hw // 2
    prof_top = img[hy - 12: hy + 26, x_mid, :].mean(axis=1)
    print(f"   hero top-edge vertical luminance profile (y {hy-12}..{hy+25}):")
    print('     ' + ' '.join(f'{v:.0f}' for v in prof_top))
    # catchlight = max luminance in first 14 rows inside hero minus hero body mean
    inside_top = gray[hy: hy + 14, hx_ + 10: hx_ + hw - 10]
    body = gray[hy + 30: hy + hh - 10, hx_ + 20: hx_ + hw - 20]
    R['hero_catchlight_gain'] = inside_top.max() - body.mean()
    R['hero_catchlight_row_mean'] = inside_top.mean(axis=1).max()
    R['hero_body_lum'] = body.mean()
    print(f"   catchlight: max top-14px lum {inside_top.max():.0f} vs body {body.mean():.0f}  -> gain +{inside_top.max()-body.mean():.0f} (spec: bright specular streak, want gain >= 25)")
    # border crispness: horizontal scan across left border at mid-y
    y_mid = hy + hh // 2
    prof_left = img[y_mid, hx_ - 10: hx_ + 24, :].mean(axis=1)
    w_transition, seg = edge_transition_width(img[y_mid, hx_ - 10: hx_ + 24, :].mean(axis=1), prof_left[0], prof_left[-1])
    R['hero_border_transition_px'] = w_transition
    print(f"   hero left-border luminance profile (x {hx_-10}..{hx_+23}): {' '.join(f'{v:.0f}' for v in prof_left)}")
    print(f"   -> 10-90% transition width: {w_transition}px (crisp hairline = 1-3px)")

    # shadow bleed outside hero bottom: sample band below hero
    band = img[hy + hh + 2: hy + hh + 12, hx_ + 30: hx_ + hw - 30]
    page = img[hy + hh + 40: hy + hh + 60, hx_ + 30: hx_ + hw - 30]
    print(f"   2-12px below hero: mean {hx(band.mean(axis=(0,1)))} lum {band.mean():.0f} vs 40-60px below: lum {page.mean():.0f} (drop>6 = visible shadow pool)")

    # ---------- NAME gradient ----------
    name = region(img, G['name'])
    nm_gray = name.mean(axis=2)
    # text pixels = those far from hero bg
    name_bg = np.median(name.reshape(-1, 3), axis=0)
    txt = np.abs(name - name_bg).sum(axis=2) > 90
    if txt.sum() > 20:
        name_txt_px = name[txt]
        R['name_text_mean'] = hx(name_txt_px.mean(axis=0))
        print(f"\nNAME 'Yonas': text px={int(txt.sum())} mean {hx(name_txt_px.mean(axis=0))} (light spec #c08f2e->#9f7020 / dark spec #f0d28a->#d4af6c)")
        # vividness: saturation of text pixels
        ff = name_txt_px / 255.0
        mx = ff.max(axis=1); mn = ff.min(axis=1)
        ns = ((mx - mn) / np.maximum(mx, 1e-9)).mean()
        print(f"   name text mean S={ns*100:.0f}% (muddy gray target avoided if S>=35%)")
    else:
        print("\nNAME 'Yonas': text pixels not detected by bg-diff")

    # ---------- PILLS ----------
    for pill in ('plate', 'day'):
        reg = region(img, G[pill], inset=3)
        top_row = reg[:3].mean(axis=(0, 1)); bot_row = reg[-3:].mean(axis=(0, 1))
        mid = reg.mean(axis=(0, 1))
        R[f'{pill}_top_bottom_delta'] = abs(float(top_row.mean() - bot_row.mean()))
        print(f"\nPILL {pill}: mid {hx(mid)} | top rim {hx(top_row)} lum {top_row.mean():.0f} vs bottom rim {hx(bot_row)} lum {bot_row.mean():.0f} -> rim delta {top_row.mean()-bot_row.mean():.0f} (glass depth: want >= 8)")
        print(f"   border px (inset 0 vs 2): outer {hx(region(img, G[pill])[0].mean(axis=0))}")

    # ---------- WAVE RIBBONS ----------
    hero_full = region(img, G['hero'])
    wm, whue, wsat, wval = hue_mask(hero_full, 95, 175, 0.10, 0.05)
    if wm.sum() > 50:
        ys, xs = np.argwhere(wm)[:, 0], np.argwhere(wm)[:, 1]
        # strongest ribbon pixels = saturated green
        strong = wsat > 0.25
        if strong.sum() > 20:
            ys2, xs2 = np.argwhere(strong)[:, 0], np.argwhere(strong)[:, 1]
            print(f"\nWAVE RIBBONS (green pixels in hero): strong-green n={int(strong.sum())} extent x {xs2.min()+hx_}-{xs2.max()+hx_} (hero right edge {hx_+hw}), y {ys2.min()+hy}-{ys2.max()+hy}")
            print(f"   strongest ribbon mean {hx(hero_full[strong].mean(axis=0))}")
            # text zone = x < 720 in hero; check overlap of strong green with text bbox (greeting 319..715 y 147..190, pills y 202..231, sub 241..259)
            txt_boxes = {'greeting': (23, 74, 400, 44), 'pills': (23, 129, 190, 32), 'sub': (23, 168, 300, 20)}
            for tb, (ox, oy, tw, th) in txt_boxes.items():
                overlap = ((xs2 >= ox) & (xs2 < ox + tw) & (ys2 >= oy) & (ys2 < oy + th)).sum()
                print(f"   ribbon-text overlap with {tb}: {int(overlap)} px (0 = clean)")
        else:
            print(f"\nWAVE RIBBONS: only {int(strong.sum())} strongly-green pixels — ribbons very faint!")
    else:
        print(f"\nWAVE RIBBONS: green pixel count low: {int(wm.sum())} — ribbons faint/invisible")

    # gold ribbon stroke (tc8-wv-c: champagne-gold line)
    gold_line, _, _, _ = hue_mask(hero_full, 30, 55, 0.25, 0.5)
    print(f"   gold ribbon stroke pixels (S>=25%,V>=50%): {int(gold_line.sum())}")

    # ---------- CROWN check ----------
    # crown was historically at hero top-right; scan whole hero for solid saturated gold glyph clusters
    print(f"\nCROWN CHECK: crown glyph = small solid saturated-gold cluster. Gold glyph px in hero (S>=40%,V>=55%,hue 30-55): ", end='')
    cg, _, _, _ = hue_mask(hero_full, 30, 55, 0.40, 0.55)
    print(int(cg.sum()))

    # ---------- TILES ----------
    print('\nTILES:')
    tile_means = {}
    for key, tname in (('tile_addmarks', 'Add marks (gold)'), ('tile_timetable', 'Timetable (jade)'), ('tile_attendance', 'Attendance (mint)'), ('tile_postnews', 'Post news (bronze)')):
        x, y, w, h = G[key]
        body = img[y + 14:y + h - 14, x + 14:x + w - 46]  # avoid badge + go zones
        m = body.mean(axis=(0, 1))
        tile_means[key] = m
        v, s = hsv_stats(body)
        # catchlight: top 8 rows inside tile
        top8 = gray[y + 2:y + 10, x + 20:x + w - 46]
        print(f"  {tname:26s} body mean {hx(m)}  V={v*100:.0f}% S={s*100:.0f}%  top-rim lum {top8.mean():.0f} vs mid {gray[y+h//2, x+20:x+w-46].mean():.0f} (rim gain {top8.mean()-gray[y+h//2, x+20:x+w-46].mean():+.0f})")
    # pairwise distinctness (deltaE-ish via Lab)
    def rgb2lab(c):
        c = np.array(c) / 255.0
        c = np.where(c > 0.04045, ((c + 0.055) / 1.055) ** 2.4, c / 12.92)
        m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
        xyz = c @ m.T
        wn = np.array([0.95047, 1.0, 1.08883])
        f = np.where(xyz > 0.008856, xyz ** (1 / 3), 7.787 * xyz + 16 / 116)
        return np.array([116 * f[1] - 16, 500 * (f[0] - f[1]), 200 * (f[1] - f[2])])
    labs = {k: rgb2lab(v) for k, v in tile_means.items()}
    for a, b in (('tile_addmarks', 'tile_postnews'), ('tile_timetable', 'tile_attendance'), ('tile_addmarks', 'tile_timetable')):
        de = np.linalg.norm(labs[a] - labs[b])
        print(f"  deltaE {a.replace('tile_','')} vs {b.replace('tile_','')}: {de:.1f}  (>=12 clearly distinct at a glance)")

    # halo bleed outside each tile: band beyond each edge vs page bg far away
    print('\nTILE HALO / SHADOW BLEED (band 3-11px outside tile vs page bg 40px+ away):')
    for key, tname in (('tile_addmarks', 'Add marks'), ('tile_timetable', 'Timetable'), ('tile_attendance', 'Attendance'), ('tile_postnews', 'Post news')):
        x, y, w, h = G[key]
        right = img[y + 10:y + h - 10, x + w + 3:x + w + 11]
        bottom = img[y + h + 3:y + h + 11, x + 10:x + w - 10]
        page_r = img[y + 10:y + h - 10, x + w + 40:x + w + 60]
        page_b = img[y + h + 25:y + h + 45, x + 10:x + w - 10]
        def tint(band, ref):
            d = band.mean(axis=(0, 1)) - ref.mean(axis=(0, 1))
            return float(band.mean() - ref.mean()), d
        dr, drc = tint(right, page_r); db, dbc = tint(bottom, page_b)
        green_shift_r = -drc[0] + drc[1]  # green gain vs red
        print(f"  {tname:12s} right-band lum {right.mean():5.1f} vs page {page_r.mean():5.1f} (d {dr:+.1f}, green-shift {green_shift_r:+.1f}) | bottom-band {bottom.mean():5.1f} vs page {page_b.mean():5.1f} (d {db:+.1f}, rgb-shift {hx(dbc + 128)})")

    # go buttons: ring crispness + shape
    print('\nGO BUTTONS (30px circles):')
    for key, tname in (('go_addmarks', 'Add marks'), ('go_timetable', 'Timetable'), ('go_attendance', 'Attendance'), ('go_postnews', 'Post news')):
        x, y, w, h = G[key]
        sub = img[y - 2:y + h + 2, x - 2:x + w + 2].astype(float)
        g = sub.mean(axis=2)
        cy, cx = g.shape[0] / 2, g.shape[1] / 2
        # radial profile: mean lum at radius r
        ys, xs = np.mgrid[0:g.shape[0], 0:g.shape[1]]
        rr = np.sqrt((ys - cy) ** 2 + (xs - cx) ** 2)
        prof = [g[(rr >= r - .5) & (rr < r + .5)].mean() for r in np.arange(1, 17, 1)]
        print(f"  {tname:12s} radial lum r1..16: {' '.join(f'{v:.0f}' for v in prof)}")
        # circle detection: edge energy should form ring at ~14-15px
        ring = np.abs(np.array(prof[13:16]) - np.array(prof[4:7])).max()

    # tile label text sharpness (Laplacian) + contrast
    print('\nTILE TEXT crispness + contrast:')
    for key, tname, lkey in (('tile_addmarks', 'Add marks', 'label_addmarks'), ('tile_timetable', 'Timetable', 'label_timetable'), ('tile_attendance', 'Attendance', 'label_attendance'), ('tile_postnews', 'Post news', 'label_postnews')):
        x, y, w, h = G[key]
        # label zone: bottom-left area of tile (badge top-left, copy bottom-left)
        lz = img[y + h - 34: y + h - 8, x + 12: x + 120]
        lg = lz.mean(axis=2)
        sharp = laplacian_sharpness(lg)
        # contrast between dark text & light bg via 10-90 percentile
        p10, p90 = np.percentile(lg, 10), np.percentile(lg, 90)
        print(f"  {tname:12s} label zone Laplacian|mean| {sharp:5.2f}  p10-p90 lum spread {p90-p10:.0f} (crisp text: Lap>=4, spread>=60)")

    # ---------- AI CAPSULE ----------
    print('\nAI CAPSULE:')
    x, y, w, h = G['ai']
    left_bg = img[y + 12:y + h - 12, x + 70: x + 300].mean(axis=(0, 1))
    right_bg = img[y + 12:y + h - 12, x + w - 220: x + w - 60].mean(axis=(0, 1))
    print(f"  capsule body left {hx(left_bg)}  right {hx(right_bg)} (champagne base + emerald wash right)")
    v, s = hsv_stats(img[y + 12:y + h - 12, x + 70:x + w - 60])
    print(f"  capsule V={v*100:.0f}% S={s*100:.0f}%")
    # orb
    obx, oby, obw, obh = G['ai_badge']
    orb = img[oby + 4:oby + obh - 4, obx + 4:obx + obw - 4]
    print(f"  AI orb body mean {hx(orb.mean(axis=(0,1)))} (deep emerald target)")
    om, _, _, _ = hue_mask(img[oby:oby+obh, obx:obx+obw], 95, 175, 0.20, 0.10)
    # gold rim: ring pixels around orb
    ring = img[oby:oby + obh, obx:obx + obw]
    rg, _, _, _ = hue_mask(ring, 30, 60, 0.25, 0.45)
    print(f"  orb gold-rim pixels (S>=25%,V>=45%): {int(rg.sum())} of {obw*obh} ({100*rg.sum()/(obw*obh):.0f}%) — gold rim present if >3%")
    # divider
    dvx, dvy, dvw, dvh = G['ai_divider']
    dv = img[dvy - 2:dvy + dvh + 2, dvx - 4:dvx + dvw + 4].mean(axis=2)
    prof_dv = img[dvy + dvh // 2, dvx - 5: dvx + dvw + 5, :].mean(axis=1)
    print(f"  divider horizontal lum profile (x {dvx-5}..{dvx+dvw+4}): {' '.join(f'{v:.0f}' for v in prof_dv)} (crisp gold line: 1 bright 2-4px spike, bg each side)")

    # ---------- KPI PODS ----------
    print('\nKPI PODS:')
    for key, tname in (('stat_classes', 'My Classes (mint)'), ('stat_marks', 'Needs Marks (rose)'), ('stat_homeroom', 'Homeroom (gold)')):
        x, y, w, h = G[key]
        body = img[y + 6:y + h - 6, x + 6:x + w - 6]
        m = body.mean(axis=(0, 1))
        v, s = hsv_stats(body)
        # glow outside pod
        below = img[y + h + 2:y + h + 8, x + 20:x + w - 20].mean()
        pageb = img[y + h + 20:y + h + 30, x + 20:x + w - 20].mean()
        # number zone: left-of-center big numeral — num rect known
        print(f"  {tname:20s} body {hx(m)}  V={v*100:.0f}% S={s*100:.0f}%  glow-below d {below-pageb:+.1f}")
    labpods = {k: rgb2lab(region(img, G[k], 6).mean(axis=(0, 1))) for k in ('stat_classes', 'stat_marks', 'stat_homeroom')}
    for a, b in (('stat_classes', 'stat_marks'), ('stat_marks', 'stat_homeroom'), ('stat_classes', 'stat_homeroom')):
        print(f"  deltaE {a.replace('stat_','')} vs {b.replace('stat_','')}: {np.linalg.norm(labpods[a]-labpods[b]):.1f}")
    # number crispness
    for key, tname, nrect in (('stat_classes', 'My Classes', (348, 397, 43, 22)), ('stat_marks', 'Needs Marks', (670, 397, 34, 22)), ('stat_homeroom', 'Homeroom', (989, 402, 59, 22))):
        x, y, w, h = nrect
        nz = img[y - 1:y + h + 1, x - 1:x + w + 1].astype(float)
        ng = nz.mean(axis=2)
        sharp = laplacian_sharpness(ng)
        p10, p90 = np.percentile(ng, 10), np.percentile(ng, 90)
        print(f"  number '{tname}': Laplacian {sharp:5.2f}  lum spread {p90-p10:.0f}")

    # ---------- dark-only: gold tile metallic catchlights ----------
    print('\nDONE', label)
    return R

rl = analyze(LIGHT, 'LIGHT MODE')
rd = analyze(DARK, 'DARK MODE')
