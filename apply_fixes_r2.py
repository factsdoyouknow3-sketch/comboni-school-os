#!/usr/bin/env python3
"""Apply exactly 26 string replacements to globals.css (round-2 fixes).
Each replacement asserts the old string occurs exactly the stated number of
times before replacing. Aborts (no write) on any mismatch.
"""
import sys

CSS_PATH = "/home/z/my-project/src/app/globals.css"

# (old, new, expected_count)
REPLACEMENTS = [
    # 1
    ("linear-gradient(180deg, #7a5522 0%, #483216 55%, #241708 100%);",
     "linear-gradient(180deg, #7c4715 0%, #4d2c09 55%, #281604 100%);", 1),
    # 2
    ("radial-gradient(120% 90% at 100% 100%, rgba(126, 141, 112, .12), transparent 56%),",
     "radial-gradient(120% 90% at 100% 100%, rgba(126, 141, 112, .06), transparent 56%),", 1),
    # 3
    ("linear-gradient(180deg, #fffbea 0%, #fff0c0 58%, #f2d285 100%);",
     "linear-gradient(180deg, #fffbea 0%, #ffedb4 58%, #f0c96e 100%);", 1),
    # 4
    ("0 12px 24px -12px rgba(8, 123, 89, .32),",
     "0 12px 22px -14px rgba(8, 123, 89, .24),", 1),
    # 5
    ("0 12px 24px -12px rgba(32, 190, 145, .34),",
     "0 12px 22px -14px rgba(32, 190, 145, .26),", 1),
    # 6
    ("0 12px 26px -12px rgba(217, 170, 85, .36),",
     "0 12px 24px -14px rgba(217, 170, 85, .3),", 1),
    # 7
    ("0 12px 26px -12px rgba(200, 155, 75, .4),",
     "0 12px 24px -14px rgba(200, 155, 75, .34),", 1),
    # 8
    ("0 14px 30px -12px rgba(217, 170, 85, .38),",
     "0 14px 28px -14px rgba(217, 170, 85, .3),", 1),
    # 9  (ruling: trailing COMMA, not semicolon)
    ("0 16px 30px -12px rgba(217, 170, 85, .44),",
     "0 16px 28px -14px rgba(217, 170, 85, .38),", 1),
    # 10  (ruling: trailing COMMA, not semicolon)
    ("0 14px 28px -12px rgba(8, 123, 89, .4),",
     "0 14px 26px -14px rgba(8, 123, 89, .34),", 1),
    # 11  (ruling: trailing COMMA, not semicolon)
    ("0 16px 34px -12px rgba(217, 170, 85, .48),",
     "0 16px 30px -14px rgba(217, 170, 85, .4),", 1),
    # 12
    ("linear-gradient(180deg, #12805f 0%, #07543f 55%, #04352a 100%);",
     "linear-gradient(180deg, #1a9a72 0%, #0a6047 55%, #053a2c 100%);", 1),
    # 13
    ("inset 0 1px 0 rgba(117, 232, 197, .66),",
     "inset 0 1px 0 rgba(117, 232, 197, .72),", 1),
    # 14
    ("inset 0 1px 1px rgba(150, 240, 208, .36),",
     "inset 0 1px 1px rgba(150, 240, 208, .42),", 1),
    # 15
    ("border-color: rgba(46, 190, 145, .5);",
     "border-color: rgba(52, 200, 154, .55);", 1),
    # 16
    ("background: linear-gradient(94deg, #f0d28a 8%, #d4af6c 92%);",
     "background: linear-gradient(94deg, #f6dd90 8%, #dcb670 92%);", 1),
    # 17
    (".dark .tc8-swash path { stroke: #d4af6c; }",
     ".dark .tc8-swash path { stroke: #e0bd7a; }", 1),
    # 18
    (".tc8-wv-a { fill: rgba(0, 108, 74, .13); }",
     ".tc8-wv-a { fill: rgba(0, 108, 74, .26); }", 1),
    # 19
    (".tc8-wv-b { fill: rgba(8, 120, 84, .22); }",
     ".tc8-wv-b { fill: rgba(8, 120, 84, .34); }", 1),
    # 20
    (".tc8-tile-mint .tc8-tile-sub { color: rgba(5, 61, 47, .72); }",
     ".tc8-tile-mint .tc8-tile-sub { color: rgba(5, 61, 47, .82); }", 1),
    # 21
    (".tc8-tile-gold .tc8-tile-sub { color: rgba(92, 58, 14, .74); }",
     ".tc8-tile-gold .tc8-tile-sub { color: rgba(92, 58, 14, .84); }", 1),
    # 22
    ("linear-gradient(180deg, #c4f1e1 0%, #aaecd6 52%, #8cdcbc 100%);",
     "linear-gradient(180deg, #c2f1de 0%, #9fe8ce 52%, #7fd9b2 100%);", 1),
    # 23
    ("linear-gradient(180deg, #fcdde5 0%, #f7c4d0 52%, #efa8ba 100%);",
     "linear-gradient(180deg, #fbd9e2 0%, #f4b9c9 52%, #eb9cae 100%);", 1),
    # 24
    ("linear-gradient(180deg, #fff8d2 0%, #fff1b8 52%, #f5d67f 100%);",
     "linear-gradient(180deg, #fff7cc 0%, #ffedb0 52%, #f2ce6c 100%);", 1),
    # 25 REPLACE-ALL (ruling: expect 4 — includes .tc8-stat base rule)
    ("0 9px 20px -11px", "0 9px 18px -12px", 4),
    # 26
    ("linear-gradient(180deg, #fffaeb 0%, #f7e5b8 55%, #f0cd7f 100%);",
     "linear-gradient(180deg, #fffaeb 0%, #f6e0ab 55%, #ecc66e 100%);", 1),
]

def main():
    apply = "--apply" in sys.argv

    with open(CSS_PATH, "r", encoding="utf-8") as f:
        css = f.read()

    # Pass 1: verify all counts against the ORIGINAL text.
    failures = []
    for i, (old, new, expected) in enumerate(REPLACEMENTS, 1):
        actual = css.count(old)
        status = "OK" if actual == expected else "FAIL"
        print(f"[{status}] #{i}: expected {expected}, actual {actual} :: {old[:70]}")
        if actual != expected:
            failures.append((i, old, expected, actual))

    if failures:
        print(f"\nABORT: {len(failures)} count assertion(s) failed. No changes written.")
        for (i, old, expected, actual) in failures:
            print(f"  - Replacement #{i}: expected {expected}, got {actual} :: {old[:80]}")
        sys.exit(1)

    if not apply:
        print("\nDry-run only: all 26 count assertions passed. Re-run with --apply to write.")
        return

    # Pass 2: apply each replacement sequentially.
    applied = 0
    for i, (old, new, expected) in enumerate(REPLACEMENTS, 1):
        count = css.count(old)
        assert count == expected, f"Race condition on #{i}: {count} != {expected}"
        css = css.replace(old, new)
        # confirm the new string is present and old is gone
        assert old not in css, f"Old string still present after replace #{i}"
        applied += 1

    # Sanity: brace balance
    ob, cb = css.count("{"), css.count("}")
    print(f"\nApplied {applied} replacements.")
    print(f"Brace balance: {{ = {ob}, }} = {cb} -> {'BALANCED' if ob == cb else 'MISMATCH'}")

    with open(CSS_PATH, "w", encoding="utf-8") as f:
        f.write(css)

    if ob != cb:
        print("ERROR: brace mismatch after replacement — file written but flagged.")
        sys.exit(2)
    print(f"Written {len(css)} chars to {CSS_PATH}")

if __name__ == "__main__":
    main()
