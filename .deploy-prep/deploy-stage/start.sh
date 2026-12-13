#!/usr/bin/env bash
# ZCode Sites start.sh — Comboni School OS (Next.js standalone).
# Runs in the foreground on 0.0.0.0:3000. Dependencies ship in ./node_modules.
set -euo pipefail
cd "$(dirname "$BASH_SOURCE")"

export NODE_ENV=production
export PORT="${PORT:-3000}"
export HOST=0.0.0.0 HOSTNAME=0.0.0.0
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=768}"

# ---------------------------------------------------------------------------
# Pick a writable directory for the SQLite db + uploads BEFORE the server
# starts. Some container mounts stall instead of failing, so every probe is
# bounded with `timeout` — the whole block costs at most a few seconds.
# ---------------------------------------------------------------------------
WIN=""
for CAND in /data/comboni /dev/shm/comboni /tmp/comboni "$PWD/data/comboni"; do
  if timeout 3 mkdir -p "$CAND" 2>/dev/null \
     && timeout 3 sh -c "echo ok > '$CAND/.probe' && rm -f '$CAND/.probe'" 2>/dev/null; then
    WIN="$CAND"
    break
  fi
done
if [ -n "$WIN" ] && [ -f db/custom.db ]; then
  if [ ! -f "$WIN/custom.db" ]; then
    timeout 25 cp db/custom.db "$WIN/custom.db" 2>/dev/null || WIN=""
  fi
fi
# Seed the uploaded FileAsset byte payloads alongside the db copy so
# /api/files/[id] serves the seeded attachments (src/lib/upload-dir.ts
# resolves $COMBONI_DB_DIR/uploads under VERCEL).
if [ -n "$WIN" ] && [ -d uploads ]; then
  mkdir -p "$WIN/uploads"
  for f in uploads/*; do
    [ -f "$f" ] || continue
    base="$(basename "$f")"
    if [ ! -f "$WIN/uploads/$base" ]; then
      timeout 10 cp "$f" "$WIN/uploads/$base" 2>/dev/null || true
    fi
  done
fi
# The app reads COMBONI_DB_DIR and uses that copy directly — zero filesystem
# work inside request handling (src/lib/db.ts).
if [ -n "$WIN" ]; then
  export COMBONI_DB_DIR="$WIN"
fi

# Activate the app's serverless storage adaptation (same code path as Vercel).
export VERCEL=1

exec node server.js
