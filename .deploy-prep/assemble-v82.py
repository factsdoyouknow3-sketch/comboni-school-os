#!/usr/bin/env python3
"""COMBONI v82 deploy assembly — Director Mode v7 JELLY CLAY FLAGSHIP.

Adapted from the proven v81 pipeline with ONE simplification: the build now
runs in the MAIN project (/home/z/my-project) instead of a nested repo-stage
(the sandbox blocks symlinks and the repo-stage build fights Turbopack's
package resolution). The main build's NFT traces are rooted at the project,
so every entry resolves directly.

Steps (byte-compatible with v81's stage layout):
  1 · source mirror (src, prisma, public, scripts, uploads, assets-b64)
  2 · live db snapshot
  3 · .next runtime subset (stripped of *.map / *.d.ts / *.nft.json)
  4 · node_modules assembled from the trace union (fatal on missing files)
  5 · tiny real-dir @prisma/client-<hash> shim (hash auto-detected)
  6 · the proven /tmp/server.js + /tmp/start.sh bootstrap
"""
import glob
import json
import os
import shutil
import sys

ROOT = "/home/z/my-project"
STAGE = "/home/z/my-project/.deploy-prep/deploy-stage"
PROJECT_NM = os.path.join(ROOT, "node_modules")
NEXT_DIR = os.path.join(ROOT, ".next")
STRIP_EXT = (".map", ".d.ts", ".d.mts", ".d.cts")
NEXT_TOP = [
    "BUILD_ID", "app-path-routes-manifest.json", "build-manifest.json",
    "package.json", "prerender-manifest.json", "required-server-files.json",
    "routes-manifest.json",
]
MIRROR_DIRS = ["assets-b64", "prisma", "public", "scripts", "src", "uploads"]
MIRROR_FILES = [
    "README.md", "SETUP.md", "components.json", "eslint.config.mjs",
    "next.config.ts", "package.json", "postcss.config.mjs",
]


def detect_shim_hash():
    """The Turbopack ssr chunk externalizes the generated prisma client as a
    require of `@prisma/client-<hash>` — the hash changes whenever the
    prisma client is regenerated. Scan the fresh build for the current
    name so the tiny real-dir shim always matches."""
    hits = set()
    for p in glob.glob(f"{NEXT_DIR}/server/chunks/ssr/*.js", recursive=True):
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
    """Union of every NFT trace file in the main build. Entries are either
    absolute paths or ../-relative to the trace file's own directory —
    both resolve inside /home/z/my-project."""
    files = set()
    patterns = [
        f"{NEXT_DIR}/server/**/*.nft.json",
        f"{NEXT_DIR}/*.nft.json",
    ]
    for pat in patterns:
        for p in glob.glob(pat, recursive=True):
            try:
                d = json.load(open(p))
            except Exception:
                continue
            base = os.path.dirname(p)
            for f in d.get("files", []):
                if isinstance(f, dict):
                    f = f.get("file", "")
                if not f:
                    continue
                if f.startswith("/"):
                    files.add(os.path.normpath(f))
                else:
                    files.add(os.path.normpath(os.path.join(base, f)))
    return files


def copy_stripped(src, dst):
    if src.endswith(STRIP_EXT) or src.endswith(".nft.json"):
        return
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy2(src, dst)


def main():
    traced = collect_traces()
    print(f"traced entries: {len(traced)}")
    inside = [t for t in traced if t.startswith(ROOT + "/")]
    print(f"  inside project: {len(inside)}")

    if os.path.exists(STAGE):
        shutil.rmtree(STAGE)
    os.makedirs(STAGE)

    # 1 · the mirror
    for d in MIRROR_DIRS:
        src = os.path.join(ROOT, d)
        if os.path.exists(src):
            print(f"mirror {d}/ …")
            shutil.copytree(src, os.path.join(STAGE, d), ignore=shutil.ignore_patterns("*.log", "*.zip"))
    for f in MIRROR_FILES:
        src = os.path.join(ROOT, f)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(STAGE, f))

    # 2 · db — refreshed from the LIVE dev database
    os.makedirs(os.path.join(STAGE, "db"), exist_ok=True)
    shutil.copy2(os.path.join(ROOT, "db", "custom.db"), os.path.join(STAGE, "db", "custom.db"))
    print(f"db: live dev snapshot {os.path.getsize(os.path.join(STAGE, 'db', 'custom.db'))/1e6:.1f} MB")

    # 3 · the runtime .next subset
    print("mirror .next runtime subset …")
    os.makedirs(os.path.join(STAGE, ".next"), exist_ok=True)
    for f in NEXT_TOP:
        src = os.path.join(NEXT_DIR, f)
        if os.path.exists(src):
            shutil.copy2(src, os.path.join(STAGE, ".next", f))
    for sub in ("server", "static"):
        src_root = os.path.join(NEXT_DIR, sub)
        n = 0
        for base, _dirs, fs in os.walk(src_root):
            for f in fs:
                s = os.path.join(base, f)
                rel = os.path.relpath(s, src_root)
                copy_stripped(s, os.path.join(STAGE, ".next", sub, rel))
                n += 1
        print(f"  {sub}: {n} files")

    # 5's hash first: the traced externalized package @prisma/client-<hash>
    # is provided as the tiny real-dir shim below, so its trace entries are
    # satisfied by construction, not by copy.
    SHIM = detect_shim_hash()
    SHIM_PKG = "@prisma/" + SHIM

    # 4 · node_modules from the trace union (mammoth + pdf-parse INCLUDED).
    print("assemble node_modules from traces …")
    nm_copied = 0
    missing = []
    for rel in sorted(traced):
        if not rel.startswith(PROJECT_NM + "/"):
            continue
        tail = rel[len(PROJECT_NM) + 1:]
        if tail == SHIM_PKG or tail.startswith(SHIM_PKG + "/"):
            continue  # satisfied by the tiny real-dir shim (step 5)
        src = os.path.join(PROJECT_NM, tail)
        if not os.path.exists(src):
            missing.append(tail)
            continue
        copy_stripped(src, os.path.join(STAGE, "node_modules", tail))
        nm_copied += 1
    print(f"  {nm_copied} files copied")
    if missing:
        print(f"ERROR: {len(missing)} traced node_modules files missing; first 10:", file=sys.stderr)
        for t in missing[:10]:
            print(f"    {t}", file=sys.stderr)
        sys.exit(1)

    # 5 · the @prisma shim — a TINY REAL DIR (default.js + package.json)
    print(f"prisma shim target: @prisma/{SHIM}")
    shim = os.path.join(STAGE, "node_modules", "@prisma", SHIM)
    os.makedirs(shim, exist_ok=True)
    for f in ("default.js", "package.json"):
        shutil.copy2(os.path.join(PROJECT_NM, "@prisma", "client", f), os.path.join(shim, f))
    print("prisma shim: tiny real dir OK")

    # 6 · the proven bootstrap files (start.sh seeds uploads/ into $DATA_DIR)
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
