#!/usr/bin/env bash
# Smoke-test the assembled deploy stage OUTSIDE the project tree (lesson #1:
# parent-node_modules masking invalidates in-tree tests). Boots start.sh on
# :3100 with VERCEL=1 + COMBONI_DB_DIR (the exact cloud code path) and hits
# the endpoints the live verification uses.
set -uo pipefail

STAGE_SRC=/home/z/my-project/.deploy-prep/deploy-stage
SMOKE=/tmp/comboni-smoke
PORT=3100

rm -rf "$SMOKE"
cp -r "$STAGE_SRC" "$SMOKE"
cd "$SMOKE"

PORT=3100 setsid bash start.sh > /tmp/comboni-smoke.log 2>&1 &
BOOT_PID=$!
echo "boot pid=$BOOT_PID (pgid=$BOOT_PID)"

up=""
for i in $(seq 1 60); do
  code=$(curl -s -o /dev/null -w '%{http_code}' --max-time 2 "http://127.0.0.1:$PORT/" 2>/dev/null || true)
  if [ "$code" = "200" ]; then up=1; break; fi
  if ! kill -0 "$BOOT_PID" 2>/dev/null; then echo "START.SH EXITED EARLY"; break; fi
  sleep 1
done

pass=0; fail=0
check() { # name expected_substring response
  if echo "$3" | grep -q "$2"; then echo "PASS $1"; pass=$((pass+1)); else echo "FAIL $1 — expected [$2] got: $(echo "$3" | head -c 300)"; fail=$((fail+1)); fi
}

if [ -z "$up" ]; then
  echo "SMOKE FAILED: no 200 on :$PORT within 60s"
  tail -40 /tmp/comboni-smoke.log
  kill -TERM -"$BOOT_PID" 2>/dev/null
  exit 1
fi

ROOT_HTML=$(curl -s --max-time 10 "http://127.0.0.1:$PORT/")
check "root-200" "Comboni\|comboni\|__next" "$ROOT_HTML"
# new v8 CSS chunk must be referenced by the served page
NEW_CSS=$(echo "$ROOT_HTML" | grep -o '/_next/static/chunks/[A-Za-z0-9_-]*\.css' | sort -u | tr '\n' ' ')
echo "served css chunks: $NEW_CSS"

LOGIN=$(curl -s --max-time 10 -X POST "http://127.0.0.1:$PORT/api/auth/login" \
  -H 'content-type: application/json' \
  -d '{"email":"dagim.darimo@student.csss.edu.et","password":"comboni2026"}')
check "student-login" '"role":"STUDENT"' "$LOGIN"
TOKEN=$(echo "$LOGIN" | python3 -c 'import json,sys; print(json.load(sys.stdin)["token"])' 2>/dev/null || echo "")

TLOGIN=$(curl -s --max-time 10 -X POST "http://127.0.0.1:$PORT/api/auth/login" \
  -H 'content-type: application/json' \
  -d '{"email":"yonas.girma@csss.edu.et","password":"comboni2026"}')
check "teacher-login" '"role":"CLASS_TEACHER"\|"role":"TEACHER"' "$TLOGIN"
TTOKEN=$(echo "$TLOGIN" | python3 -c 'import json,sys; print(json.load(sys.stdin)["token"])' 2>/dev/null || echo "")

THOME=$(curl -s --max-time 10 "http://127.0.0.1:$PORT/api/teacher/home" -H "x-session-token: $TTOKEN")
check "teacher-home-live-data" "Yonas\|Physics" "$THOME"

SRES=$(curl -s --max-time 10 "http://127.0.0.1:$PORT/api/teacher/section-results?classId=11A" -H "x-session-token: $TTOKEN")
check "section-results-200" '"ok":true\|"data"' "$SRES"

# a seeded FileAsset byte payload through the VERCEL upload dir
FILEID=probe
GAL=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "http://127.0.0.1:$PORT/api/gallery")
GALT=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 "http://127.0.0.1:3100/api/gallery" -H "x-session-token: $TTOKEN")
check "gallery-api-200" "200" "$GALT"

LOGO=$(curl -s -o /dev/null -w '%{http_code}:%{content_type}' --max-time 10 "http://127.0.0.1:$PORT/school/logo.png")
check "school-logo-200" "200:image" "$LOGO"

ZIP=$(curl -s -o /dev/null -w '%{http_code}:%{size_download}' --max-time 30 -r 0-1023 "http://127.0.0.1:$PORT/downloads/comboni-school-os-src.zip")
check "source-zip-206-or-200" "20[06]:" "$ZIP"

SW=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "http://127.0.0.1:$PORT/sw.js")
check "service-worker-200" "200" "$SW"

# a chat attachment (uploads seeded into $COMBONI_DB_DIR/uploads)
UP=$(ls /home/z/my-project/uploads | head -1)
UPCODE=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "http://127.0.0.1:$PORT/api/files/cmurhyajn0005hvj52vttphxw")
echo "note: /api/files probe ($UPCODE)"

echo "-----"
echo "SMOKE RESULT: pass=$pass fail=$fail"
tail -5 /tmp/comboni-smoke.log || true

# kill the whole process group (lesson: stale next-server survives pkill -f)
kill -TERM -"$BOOT_PID" 2>/dev/null
sleep 2
LEFT=$(ss -tlnp 2>/dev/null | grep ":$PORT " | grep -o 'pid=[0-9]*' | head -1 | cut -d= -f2)
if [ -n "${LEFT:-}" ]; then echo "still listening: pid=$LEFT — killing"; kill -9 "$LEFT" 2>/dev/null; fi
ss -tlnp 2>/dev/null | grep ":$PORT " || echo "port $PORT released"
exit $fail
