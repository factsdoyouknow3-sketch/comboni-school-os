#!/usr/bin/env python3
"""Restyle the download gate: midnight navy -> jet black; champagne
title -> moonlit ivory white; navy/gold button -> ivory white / jet black.
Keeps textures (marble, grain), gold dust sparkles, crest, and all
interaction logic untouched. Also monochromes the install help sheet."""

GATE = "src/components/onboarding/download-gate.tsx"
SHEET = "src/components/onboarding/install-help-sheet.tsx"

def apply(path, pairs):
    src = open(path).read()
    for old, new in pairs:
        if old not in src:
            raise SystemExit(f"NOT FOUND in {path}:\n{old[:90]}...")
        if src.count(old) != 1:
            raise SystemExit(f"NOT UNIQUE ({src.count(old)}x) in {path}:\n{old[:90]}...")
        src = src.replace(old, new)
    open(path, "w").write(src)
    print(f"OK {path}: {len(pairs)} edits")

gate_edits = [
    # ---------- header comment ----------
    ("LUXURY ART DECO EDITION · midnight navy + champagne gold.",
     "LUXURY ART DECO EDITION · jet black + ivory white + gold dust."),
    ("     base     — deep midnight-navy radial (#0E1B33 heart →\n                #050914 edges)",
     "     base     — deep jet-black radial (#121212 heart →\n                #020202 edges)"),
    ("     title    — \"Comboni OS\" in Fraunces serif with a metallic\n                champagne gradient (cream → gold → bronze) and\n                a crisp dark drop shadow",
     "     title    — \"Comboni OS\" in Fraunces serif, moonlit ivory\n                white with a soft silver aura and a crisp dark\n                drop shadow"),
    ("     CTA      — DOWNLOAD APP: compact glossy dark-navy pill,\n                top specular sheen, double champagne-gold border,\n                warm gold outer glow, bare gold tray icon on\n                the left (no badge circle), off-white sans\n                label — placed directly beneath the wordmark",
     "     CTA      — DOWNLOAD APP: compact glossy ivory-white pill,\n                top specular sheen, double jet-black border,\n                soft white outer glow, bare black tray icon on\n                the left (no badge circle), jet-black sans\n                label — placed directly beneath the wordmark"),
    ("     • a real install → gold DOWNLOADED morph, then it hands",
     "     • a real install → ivory DOWNLOADED morph, then it hands"),

    # ---------- design constants ----------
    ("/* ---------- champagne & navy design language ---------- */",
     "/* ---------- jet black & ivory design language ---------- */"),
    ("const NAVY_CANVAS =\n  \"radial-gradient(125% 92% at 50% 42%, #0E1B33 0%, #0A1426 46%, #050914 100%)\";",
     "const BLACK_CANVAS =\n  \"radial-gradient(125% 92% at 50% 42%, #131313 0%, #090909 46%, #020202 100%)\";"),
    ("/* metallic champagne text ramp: cream highlight → warm gold → bronze */\nconst CHAMPAGNE_TEXT =\n  \"linear-gradient(180deg, #FDF6DF 0%, #F0DCA4 30%, #D9B96A 55%, #A8842F 78%, #7C5F1F 100%)\";",
     "/* moonlit ivory text ramp: pure white → soft silver falloff */\nconst IVORY_TEXT =\n  \"linear-gradient(180deg, #FFFFFF 0%, #FBFBFB 32%, #ECECEE 58%, #C2C2C8 100%)\";"),
    ("/* glossy dark-navy pill for the CTA */\nconst NAVY_BUTTON_BG =\n  \"linear-gradient(180deg, #1A2C49 0%, #0F1E38 48%, #0A1526 100%)\";",
     "/* glossy ivory-white pill for the CTA */\nconst IVORY_BUTTON_BG =\n  \"linear-gradient(180deg, #FFFFFF 0%, #F6F5F2 48%, #E9E7E2 100%)\";"),
    ("style={{ background: NAVY_CANVAS }}",
     "style={{ background: BLACK_CANVAS }}"),
    ("backgroundImage: CHAMPAGNE_TEXT,",
     "backgroundImage: IVORY_TEXT,"),

    # ---------- marble veins: navy threads -> silver/black threads ----------
    ("{/* lighter navy threads */}", "{/* lighter silver threads */}"),
    ('<g stroke="#2A4568" opacity="0.5">', '<g stroke="#3D3D42" opacity="0.55">'),
    ("{/* darker navy threads */}", "{/* darker black threads */}"),
    ('<g stroke="#07101F" opacity="0.6">', '<g stroke="#000000" opacity="0.7">'),

    # ---------- vignette ----------
    ('"radial-gradient(120% 100% at 50% 45%, transparent 52%, rgba(2, 6, 12, 0.5) 100%)"',
     '"radial-gradient(120% 100% at 50% 45%, transparent 52%, rgba(0, 0, 0, 0.58) 100%)"'),
    ('boxShadow: "inset 0 0 110px rgba(1, 4, 9, 0.5)",',
     'boxShadow: "inset 0 0 110px rgba(0, 0, 0, 0.55)",'),

    # ---------- root background ----------
    ('style={{ background: "#050914", WebkitTapHighlightColor: "transparent" }}',
     'style={{ background: "#020202", WebkitTapHighlightColor: "transparent" }}'),

    # ---------- title: moonlit white with aura ----------
    ('            filter: "drop-shadow(0 3px 5px rgba(2, 5, 10, 0.75))",',
     '            filter:\n                "drop-shadow(0 0 26px rgba(255, 255, 255, 0.10)) drop-shadow(0 3px 6px rgba(0, 0, 0, 0.9))",'),

    # ---------- button halo: gold -> soft white ----------
    ('"radial-gradient(closest-side, rgba(212, 175, 94, 0.30), rgba(212, 175, 94, 0.08) 64%, transparent 100%)"',
     '"radial-gradient(closest-side, rgba(255, 255, 255, 0.22), rgba(255, 255, 255, 0.05) 64%, transparent 100%)"'),
    ("{/* breathing warm gold halo behind the capsule */}",
     "{/* breathing soft white halo behind the capsule */}"),

    # ---------- DOWNLOADED morph: ivory pill, black text ----------
    ("/* ===== DOWNLOADED — champagne success morph ===== */",
     "/* ===== DOWNLOADED — ivory success morph ===== */"),
    ('border: "1.5px solid rgba(203, 166, 80, 0.8)",',
     'border: "1.5px solid rgba(12, 12, 14, 0.85)",'),
    ('                  background: NAVY_BUTTON_BG,\n                  boxShadow:\n                    "0 0 40px rgba(212, 175, 94, 0.32), 0 22px 44px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.14)",',
     '                  background: IVORY_BUTTON_BG,\n                  boxShadow:\n                    "0 0 40px rgba(255, 255, 255, 0.22), 0 22px 44px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.85)",'),
    ('style={{ border: "1px solid rgba(203, 166, 80, 0.45)" }}',
     'style={{ border: "1px solid rgba(12, 12, 14, 0.32)" }}'),
    ('<Check className="h-5 w-5" strokeWidth={2.4} style={{ color: "#E4C87F" }} aria-hidden />',
     '<Check className="h-5 w-5" strokeWidth={2.4} style={{ color: "#101014" }} aria-hidden />'),
    ('<span className="text-[15px] font-bold tracking-[0.08em]" style={{ color: "#F2DFA6" }}>',
     '<span className="text-[15px] font-bold tracking-[0.08em]" style={{ color: "#0D0D10" }}>'),

    # ---------- DOWNLOAD APP button: ivory pill, black text ----------
    ("/* ===== DOWNLOAD APP — glossy navy, double gold border ===== */",
     "/* ===== DOWNLOAD APP — glossy ivory, double black border ===== */"),
    ('border: "1.5px solid rgba(203, 166, 80, 0.85)",',
     'border: "1.5px solid rgba(12, 12, 14, 0.9)",'),
    ('                  background: NAVY_BUTTON_BG,\n                  boxShadow:\n                    "0 0 44px rgba(212, 175, 94, 0.30), 0 0 96px rgba(212, 175, 94, 0.14), 0 22px 44px rgba(0, 0, 0, 0.62), inset 0 1px 0 rgba(255, 255, 255, 0.16), inset 0 -10px 18px rgba(2, 6, 14, 0.5)",',
     '                  background: IVORY_BUTTON_BG,\n                  boxShadow:\n                    "0 0 44px rgba(255, 255, 255, 0.18), 0 0 96px rgba(255, 255, 255, 0.07), 0 22px 44px rgba(0, 0, 0, 0.66), inset 0 1px 0 rgba(255, 255, 255, 0.85), inset 0 -10px 18px rgba(24, 24, 28, 0.1)",'),
    ("{/* inner champagne line — the double border */}",
     "{/* inner black line — the double border */}"),
    ('style={{ border: "1px solid rgba(203, 166, 80, 0.5)" }}',
     'style={{ border: "1px solid rgba(12, 12, 14, 0.35)" }}'),
    ("{/* champagne gold tray icon — bare, no badge circle */}",
     "{/* jet-black tray icon — bare, no badge circle */}"),
    ('<Loader2 className="relative h-5 w-5 animate-spin" strokeWidth={2.2} style={{ color: "#E4C87F" }} aria-hidden />',
     '<Loader2 className="relative h-5 w-5 animate-spin" strokeWidth={2.2} style={{ color: "#101014" }} aria-hidden />'),
    ('<Download className="relative h-5 w-5" strokeWidth={2.2} style={{ color: "#E4C87F" }} aria-hidden />',
     '<Download className="relative h-5 w-5" strokeWidth={2.2} style={{ color: "#101014" }} aria-hidden />'),
    ('<span className="relative text-[15px] font-bold tracking-[0.08em]" style={{ color: "#F5F2E9" }}>',
     '<span className="relative text-[15px] font-bold tracking-[0.08em]" style={{ color: "#0D0D10" }}>'),
]

sheet_edits = [
    ("on the Art Deco download gate — styled in the same midnight\n   navy + champagne gold language.",
     "on the jet-black download gate — styled in the same black\n   + ivory monochrome language."),
    ('style={{ background: "rgba(2, 5, 11, 0.68)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" }}',
     'style={{ background: "rgba(0, 0, 0, 0.72)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" }}'),
    ('border: "1px solid rgba(203, 166, 80, 0.55)",',
     'border: "1px solid rgba(255, 255, 255, 0.18)",'),
    ('"radial-gradient(140% 120% at 50% 0%, #101E36 0%, #0A1526 58%, #070F1D 100%)"',
     '"radial-gradient(140% 120% at 50% 0%, #1A1B1E 0%, #0E0F12 58%, #08090B 100%)"'),
    ('"0 36px 72px rgba(0, 0, 0, 0.78), 0 0 36px rgba(212, 175, 94, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.06)"',
     '"0 36px 72px rgba(0, 0, 0, 0.8), 0 0 36px rgba(255, 255, 255, 0.07), inset 0 1px 0 rgba(255, 255, 255, 0.08)"'),
    ("{/* warm gold light bleed at the top of the card */}",
     "{/* soft white light bleed at the top of the card */}"),
    ('"radial-gradient(120% 100% at 50% -40%, rgba(212, 175, 94, 0.22), transparent 70%)"',
     '"radial-gradient(120% 100% at 50% -40%, rgba(255, 255, 255, 0.1), transparent 70%)"'),
    ("{/* fine gold inner line */}", "{/* fine white inner line */}"),
    ('style={{ border: "0.75px solid rgba(203, 166, 80, 0.28)" }}',
     'style={{ border: "0.75px solid rgba(255, 255, 255, 0.1)" }}'),
    ('style={{ color: "#F2DFA6" }}', 'style={{ color: "#FFFFFF" }}'),
    ('style={{ color: "#8DA0BC" }}', 'style={{ color: "#9AA0A8" }}'),
    ('background: "rgba(212, 175, 94, 0.12)",\n                    border: "1px solid rgba(203, 166, 80, 0.45)",\n                    color: "#E4C87F",',
     'background: "rgba(255, 255, 255, 0.08)",\n                    border: "1px solid rgba(255, 255, 255, 0.28)",\n                    color: "#F4F4F4",'),
    ('style={{ color: "#C4D0E2" }}', 'style={{ color: "#C9CDD2" }}'),
    ('color: "#101B2F",', 'color: "#0D0D10",'),
    ('background: "linear-gradient(180deg, #EED9A0 0%, #D5B065 55%, #C09A47 100%)",',
     'background: "linear-gradient(180deg, #FFFFFF 0%, #F5F4F1 55%, #E8E6E1 100%)",'),
    ('"0 0 26px rgba(212, 175, 94, 0.35), 0 14px 28px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.45)"',
     '"0 0 26px rgba(255, 255, 255, 0.22), 0 14px 28px rgba(0, 0, 0, 0.6), inset 0 1px 0 rgba(255, 255, 255, 0.9)"'),
]

apply(GATE, gate_edits)
apply(SHEET, sheet_edits)
print("restyled to monochrome black + ivory")
