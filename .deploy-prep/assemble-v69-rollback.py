#!/usr/bin/env python3
"""PRISM v6.9 ROLLBACK — assemble node_modules into the git-restored v6.9 stage.

The v6.9 deploy-stage tree was restored byte-exact from git commit da5100c
(.next runtime + src + db + public + server.js + start.sh — everything the
original deployment 2129144602999214080 shipped except node_modules, which was
never tracked). This script rebuilds ONLY the missing node_modules into that
stage, from the NFT trace union of a fresh `next build` of the same reverted
v6.9 source in repo-stage:

  · node_modules = union of all *.nft.json "files" entries (v6.9 imports —
    INCLUDING mammoth + pdf-parse, which the v6.9 source requires; the v7.0
    assembler dropped them, v6.9 did not), stripped of *.map / *.d.ts /
    *.d.mts / *.d.cts / *.nft.json — matching the original v6.9 stage layout
  · the @prisma/client-cdaf3085a11616f2 shim as a TINY REAL DIR
    (default.js + package.json from the real @prisma/client) — the hash is
    verified identical between the original stage .next (79 refs) and the
    fresh v6.9 build
  · everything else in the stage is left untouched
"""
import glob
import json
import os
import shutil
import sys

RS = "repo-stage"
STAGE = "deploy-stage"
STRIP_EXT = (".map", ".d.ts", ".d.mts", ".d.cts")
SHIM = "client-cdaf3085a11616f2"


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
        return False
    os.makedirs(os.path.dirname(dst), exist_ok=True)
    shutil.copy2(src, dst)
    return True


def main():
    traced = collect_traces()
    print(f"traced entries: {len(traced)}")

    if not os.path.isdir(os.path.join(STAGE, ".next", "server")):
        print("ERROR: stage not restored from git yet", file=sys.stderr)
        sys.exit(1)

    nm_copied = nm_missing = 0
    for rel in sorted(traced):
        if "/node_modules/" not in rel:
            continue
        tail = rel.split("/node_modules/", 1)[1]
        src = os.path.join(RS, "node_modules", tail)
        if not os.path.exists(src):
            nm_missing += 1
            continue
        if copy_stripped(src, os.path.join(STAGE, "node_modules", tail)):
            nm_copied += 1
    print(f"node_modules: {nm_copied} copied, {nm_missing} missing in repo-stage")

    # the @prisma shim — a TINY REAL dir (default.js + package.json)
    shim = os.path.join(STAGE, "node_modules", "@prisma", SHIM)
    os.makedirs(shim, exist_ok=True)
    for f in ("default.js", "package.json"):
        shutil.copy2(os.path.join(RS, "node_modules", "@prisma", "client", f),
                     os.path.join(shim, f))
    print("prisma shim: tiny real dir OK")

    total = sum(len(fs) for _, _, fs in os.walk(STAGE))
    size = sum(os.path.getsize(os.path.join(b, f)) for b, _, fs in os.walk(STAGE) for f in fs)
    print(f"STAGE COMPLETE: {total} files, {size/1e6:.1f} MB unpacked")
    if total > 20000:
        print("ERROR: over the 20000-file package limit", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
