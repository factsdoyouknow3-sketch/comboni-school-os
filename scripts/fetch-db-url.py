#!/usr/bin/env python3
"""Development helper: rebuild /tmp/neon-db-url from the Neon API by
revealing the CURRENT role password (no reset, production untouched).

Usage: VERCEL_TOKEN=<token> python3 scripts/fetch-db-url.py
(VERCEL_TOKEN is only used to double-check the Vercel env var names —
the DATABASE_URL itself comes from the Neon API below.)

Recovery recipe when the sandbox recycles and /tmp is gone:
  1. NEON_API_KEY=<key> python3 scripts/fetch-db-url.py   (writes /tmp/neon-db-url)
  2. export DATABASE_URL=$(cat /tmp/neon-db-url)
  3. (nohup bun run dev > /dev/null 2>&1 &)
The password never appears in terminal output or any tracked file.
"""
import json
import os
import sys
import urllib.parse
import urllib.request

NEON_API_KEY = os.environ.get("NEON_API_KEY")
PROJECT = "floral-butterfly-74245712"
BRANCH = "br-rough-snow-bgibbfgn"
ROLE = "neondb_owner"
DIRECT = "ep-twilight-tooth-bge72a0d.c-9.eu-central-1.aws.neon.tech"
POOLER = "ep-twilight-tooth-bge72a0d-pooler.c-9.eu-central-1.aws.neon.tech"

if not NEON_API_KEY:
    print("Set NEON_API_KEY in the environment first")
    sys.exit(1)

req = urllib.request.Request(
    f"https://console.neon.tech/api/v2/projects/{PROJECT}/branches/{BRANCH}/roles/{ROLE}/reveal_password",
    headers={"Authorization": f"Bearer {NEON_API_KEY}", "Accept": "application/json"},
)
try:
    data = json.load(urllib.request.urlopen(req, timeout=30))
except Exception as e:
    print(f"reveal failed: {e}")
    sys.exit(1)

pw = data.get("password")
if not pw:
    print("no password in response")
    sys.exit(1)

pooled = (
    f"postgresql://{ROLE}:{urllib.parse.quote(pw, safe='')}@{POOLER}"
    f"/neondb?sslmode=require&pgbouncer=true&connection_limit=1"
)
with open("/tmp/neon-db-url", "w") as f:
    f.write(pooled)
os.chmod("/tmp/neon-db-url", 0o600)
print("DATABASE_URL written to /tmp/neon-db-url (value hidden), length:", len(pooled))

