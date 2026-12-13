#!/usr/bin/env python3
"""COMBONI v7.6 TEACHER COCKPIT — SCULPTED CLAY BENTO + FULL IMAGE FIX deploy assembly.

Supersedes v7.5. Changes vs v7.5:
  · teacher-cockpit.tsx + globals.css reworked per the new sculptural spec:
    ivory/forest-emerald hero with emerald+gold wave ribbons + gold crown
    emblem, 2x2 asymmetric gold/jade/mint tiles with subtitles + right
    go-circles, full-width MENTOR AI emerald-jade capsule (gold-rimmed orb,
    sparkles, gold divider), KPI pods with stacked labels (22px numbers),
    dark sidebar warmed (#141619 -> #171411 family).
  · IMAGE FIX — the live deployment 404'd every /school/* asset (the repo
    mirror had silently dropped public/school). public/school (58 files)
    is now part of the repo-stage mirror and ships again, restoring the
    COMBONI OS crest, all gallery albums, student-home hero and hub art.
  · IMAGE FIX — /downloads/comboni-school-os-src.zip regenerated from the
    current source so the login "Download source" link serves fresh bytes.
  · IMAGE FIX — the seeded FileAsset uploads were missing their byte
    payloads (uploads/ dir was wiped while the DB rows remained). uploads/
    now ships in the package and start.sh seeds them into the writable
    data dir at boot, so /api/files/[id] serves all 13 attachments.

Rebuilds .deploy-prep/deploy-stage from the fresh repo-stage build:
  · the source mirror (src, public, prisma, scripts, assets-b64, configs)
  · db/custom.db refreshed from the LIVE dev database
  · uploads/ — the restored FileAsset byte payloads
  · the runtime .next subset (manifests + server/ + static/, stripped of
    *.map / *.d.ts / *.nft.json — matching the live stage layout)
  · node_modules from the union of the Turbopack NFT traces (mammoth +
    pdf-parse INCLUDED — the live profile requires them)
  · the @prisma/client-2c3a283f134fdcb6 shim as a TINY REAL DIR
    (default.js + package.json) — never a full copy, never a symlink
  · the proven root server.js + start.sh (start.sh now seeds uploads/)
"""
import glob
import json
import os
import shutil
import sys

RS = "repo-stage"
STAGE = "deploy-stage"
STRIP_EXT = (".map", ".d.ts", ".d.mts", ".d.cts")
NEXT_TOP = [
    "BUILD_ID", "app-path-routes-manifest.json", "build-manifest.json",
    "package.json", "prerender-manifest.json", "required-server-files.json",
    "routes-manifest.json",
]
MIRROR_DIRS = ["assets-b64", "prisma", "public", "scripts", "src", "uploads"]
MIRROR_FILES = [
    "README.md", "SETUP.md", "components.json", "eslint.config.mjs",
    "next.config.ts", "package-lock.json", "package.json", "postcss.config.mjs",
]


def detect_shim_hash():
    """The Turbopack ssr chunk externalizes the generated prisma client as a
    require of `@prisma/client-<hash>` — the hash changes whenever the
    prisma client is regenerated. Scan the fresh build for the current
    name so the tiny real-dir shim always matches."""
    hits = set()
    for p in glob.glob(f"{RS}/.next/server/chunks/ssr/*.js", recursive=True):
        try:
            text = open(p, encoding="utf-8", errors="ignore").read()
        except Exception:
            continue
        idx = 0
        while True:
            idx = text.find('@prisma/client-', idx)
            if idx == -1:
                break
            end = idx + len("@prisma/client-")
            hash_ = ""
            while end < len(text) and (text[end].isalnum() or text[end] in "-"):
                hash_ += text[end]
                end += 1
            if hash_:
                hits.add(hash_)
            idx = end
    if len(hits) == 1:
        return "client-" + hits.pop()
    raise SystemExit(f"expected exactly one prisma shim hash, found: {sorted(hits)}")


def collect_traces():
    files = set()
    patterns = [
        f"{RS}/.next/standalone/.deploy-prep/repo-stage/.next/server/**/*.nft.json",
        f"{RS}/.next/*.nft.json",
    ]
    for pat in patterns:
        for p in glob.glob(pat, recursive=True):
            try:
                d = json.load(open(p))
            except Exception:
                continue
            for f in d.get("files", []):
                if isinstance(f, dict):
                    f = f.get("file", "")
                if f:
                    files.add(f)
    return files


def copy_stripped(src, dst):
    if src.endswith(STRIP_EXT) or src.endswith(".nft.json"):
        return
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy2(src, dst)


def main():
    traced = collect_traces()
    print(f"traced entries: {len(traced)}")

    if os.path.exists(STAGE):
        shutil.rmtree(STAGE)
    os.makedirs(STAGE)

    # 1 · the mirror
    for d in MIRROR_DIRS:
        src = os.path.join(RS, d)
        if os.path.exists(src):
            print(f"mirror {d}/ …")
            shutil.copytree(src, os.path.join(STAGE, d))
    for f in MIRROR_FILES:
        src = os.path.join(RS, f)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(STAGE, f))

    # 2 · db — refreshed from the LIVE dev database
    os.makedirs(os.path.join(STAGE, "db"), exist_ok=True)
    shutil.copy2("/home/z/my-project/db/custom.db", os.path.join(STAGE, "db", "custom.db"))
    print(f"db: live dev snapshot {os.path.getsize(os.path.join(STAGE, 'db', 'custom.db'))/1e6:.1f} MB")

    # 3 · the runtime .next subset
    print("mirror .next runtime subset …")
    os.makedirs(os.path.join(STAGE, ".next"), exist_ok=True)
    for f in NEXT_TOP:
        src = os.path.join(RS, ".next", f)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(STAGE, ".next", f))
    for sub in ("server", "static"):
        src_root = os.path.join(RS, ".next", sub)
        n = 0
        for base, _dirs, files in os.walk(src_root):
            for f in files:
                s = os.path.join(base, f)
                rel = os.path.relpath(s, src_root)
                copy_stripped(s, os.path.join(STAGE, ".next", sub, rel))
                n += 1
        print(f"  {sub}: {n} files")

    # 4 · node_modules from the trace union (mammoth + pdf-parse INCLUDED)
    print("assemble node_modules from traces …")
    nm_copied = 0
    for rel in sorted(traced):
        if "/node_modules/" not in rel:
            continue
        tail = rel.split("/node_modules/", 1)[1]
        src = os.path.join(RS, "node_modules", tail)
        if not os.path.exists(src):
            continue
        copy_stripped(src, os.path.join(STAGE, "node_modules", tail))
        nm_copied += 1
    print(f"  {nm_copied} files copied")

    # 5 · the @prisma shim — a TINY REAL DIR (default.js + package.json)
    #    matching the CURRENT build's externalized client hash
    SHIM = detect_shim_hash()
    print(f"prisma shim target: @prisma/{SHIM}")
    shim = os.path.join(STAGE, "node_modules", "@prisma", SHIM)
    os.makedirs(shim, exist_ok=True)
    for f in ("default.js", "package.json"):
        shutil.copy2(os.path.join(RS, "node_modules", "@prisma", "client", f),
                     os.path.join(shim, f))
    print("prisma shim: tiny real dir OK")

    # 6 · the proven bootstrap files (start.sh now seeds uploads/ into $DATA_DIR)
    shutil.copy2("/tmp/server.js", os.path.join(STAGE, "server.js"))
    shutil.copy2("/tmp/start.sh", os.path.join(STAGE, "start.sh"))
    os.chmod(os.path.join(STAGE, "start.sh"), 0o755)

    total = sum(len(fs) for _, _, fs in os.walk(STAGE))
    size = sum(os.path.getsize(os.path.join(b, f)) for b, _, fs in os.walk(STAGE) for f in fs)
    print(f"STAGE ASSEMBLED: {total} files, {size/1e6:.1f} MB unpacked")
    if total > 20000:
        print("ERROR: over the 20000-file package limit", file=sys.stderr)
        sys.exit(1)
    if size > 400 * 1e6:
        print("ERROR: over the 400MB unpacked size limit", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
