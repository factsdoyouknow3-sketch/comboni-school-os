#!/usr/bin/env python3
"""One-shot: prepare .env for the Vercel deployment.

- appends pgbouncer=true&connection_limit=1 to the pooled DATABASE_URL
  (serverless functions must multiplex through the Neon pooler)
- writes PG_URL (same pooled URL — scripts/vercel-setup.py pushes it as
  the Vercel DATABASE_URL)
- adds GEMINI_API_KEY and the PUSHER_* set from ENVIRONMENT arguments

Secrets are passed as env vars at runtime — nothing secret is stored in
this file (it is tracked in git).

Usage:
  GEMINI_API_KEY=... PUSHER_APP_ID=... PUSHER_APP_KEY=... \
  PUSHER_APP_SECRET=... PUSHER_CLUSTER=eu python3 scripts/set-deploy-env.py
"""
import os
import sys

REQUIRED = ["GEMINI_API_KEY", "PUSHER_APP_ID", "PUSHER_APP_KEY", "PUSHER_APP_SECRET", "PUSHER_CLUSTER"]
missing = [k for k in REQUIRED if not os.environ.get(k)]
if missing:
    print("missing env args:", ", ".join(missing))
    sys.exit(1)

gemini = os.environ["GEMINI_API_KEY"]
app_id = os.environ["PUSHER_APP_ID"]
app_key = os.environ["PUSHER_APP_KEY"]
app_secret = os.environ["PUSHER_APP_SECRET"]
cluster = os.environ["PUSHER_CLUSTER"]

lines = open(".env").read().splitlines()
existing = {l.split("=", 1)[0] for l in lines if "=" in l and not l.strip().startswith("#")}

out = []
pooled = None
for l in lines:
    if l.startswith("DATABASE_URL_UNPOOLED"):
        out.append(l)
        continue
    if l.startswith("DATABASE_URL="):
        v = l.split("=", 1)[1].strip().strip('"')
        if "pgbouncer" not in v:
            v += "&pgbouncer=true&connection_limit=1"
        pooled = v
        out.append(f'DATABASE_URL="{v}"')
        continue
    if l.startswith(("PG_URL=", "GEMINI_API_KEY=", "PUSHER_APP_ID=", "PUSHER_APP_KEY=", "PUSHER_APP_SECRET=", "PUSHER_CLUSTER=", "NEXT_PUBLIC_PUSHER_KEY=", "NEXT_PUBLIC_PUSHER_CLUSTER=", "GEMINI_MODEL=")):
        continue  # replaced below
    out.append(l)

adds = [
    ("PG_URL", pooled),
    ("GEMINI_API_KEY", gemini),
    ("GEMINI_MODEL", os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")),
    ("PUSHER_APP_ID", app_id),
    ("PUSHER_APP_KEY", app_key),
    ("PUSHER_APP_SECRET", app_secret),
    ("PUSHER_CLUSTER", cluster),
    ("NEXT_PUBLIC_PUSHER_KEY", app_key),
    ("NEXT_PUBLIC_PUSHER_CLUSTER", cluster),
]
for k, v in adds:
    if v is None:
        print("skip (no value):", k)
        continue
    out.append(f"{k}={v}")

open(".env", "w").write("\n".join(out) + "\n")
print("env updated. keys present:", ", ".join(k for k, _ in adds if k in open('.env').read()))
print("pooled url has pgbouncer params:", "pgbouncer" in (pooled or ""))
