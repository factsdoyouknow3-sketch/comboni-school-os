#!/usr/bin/env python3
"""Verify the Pusher REST trigger (same signing as src/lib/realtime.ts) works
with the configured app credentials. Triggers a harmless test event on a
non-subscribed test channel, then queries the app's channel list."""
import hashlib
import hmac
import json
import time
import urllib.request
import urllib.parse

from pathlib import Path

secrets = {}
for line in Path("/home/z/my-project/scripts/.deploy-secrets").read_text().splitlines():
    if "=" in line:
        k, v = line.split("=", 1)
        secrets[k] = v

APP_ID = secrets["PUSHER_APP_ID"]
KEY = secrets["PUSHER_APP_KEY"]
SECRET = secrets["PUSHER_APP_SECRET"]
CLUSTER = secrets["PUSHER_CLUSTER"]

BASE = f"https://api-{CLUSTER}.pusher.com"
APP_PATH = f"/apps/{APP_ID}"

def signed(method, path, params):
    q = dict(params)
    q.update({
        "auth_key": KEY,
        "auth_timestamp": str(int(time.time())),
        "auth_version": "1.0",
    })
    # Pusher signature: method\nfull-path\nsorted-querystring
    items = sorted((k, v) for k, v in q.items())
    qs = urllib.parse.urlencode(items)
    to_sign = f"{method}\n{path}\n{qs}"
    sig = hmac.new(SECRET.encode(), to_sign.encode(), hashlib.sha256).hexdigest()
    return f"{BASE}{path}?{qs}&auth_signature={sig}", qs

# 1) trigger a test event — same signing as src/lib/realtime.ts (body_md5 param)
import hashlib as _hl
body = json.dumps({"name": "sandbox-verify", "channels": ["sandbox-verify-channel"], "data": json.dumps({"hello": "from sandbox"})})
path = f"{APP_PATH}/events"
q = {
    "auth_key": KEY,
    "auth_timestamp": str(int(time.time())),
    "auth_version": "1.0",
    "body_md5": _hl.md5(body.encode()).hexdigest(),
}
items = sorted((k, v) for k, v in q.items())
qs = urllib.parse.urlencode(items)
sig = hmac.new(SECRET.encode(), f"POST\n{path}\n{qs}".encode(), hashlib.sha256).hexdigest()
url = f"{BASE}{path}?{qs}&auth_signature={sig}"
req = urllib.request.Request(url, method="POST", data=body.encode(), headers={"Content-Type": "application/json"})
try:
    with urllib.request.urlopen(req, timeout=20) as r:
        print("trigger status:", r.status, r.read()[:100])
except urllib.error.HTTPError as e:
    print("trigger FAILED:", e.code, e.read()[:200])

# 2) channel query (confirms app id valid)
url2, _ = signed("GET", f"{APP_PATH}/channels", {"filter_by_prefix": "sandbox-verify"})
try:
    with urllib.request.urlopen(url2, timeout=20) as r:
        print("channels:", r.read()[:200])
except urllib.error.HTTPError as e:
    print("channels query FAILED:", e.code, e.read()[:200])
