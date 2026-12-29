#!/usr/bin/env python3
"""Trigger a production Vercel deployment from GitHub for Comboni
School OS and poll it to READY. Mirrors the flow used for the
original deploy (POST /v13/deployments with gitSource + repoId).

Usage:  VERCEL_TOKEN=... python3 scripts/vercel-deploy.py [commit_sha]
"""
import json
import os
import sys
import time
import urllib.error
import urllib.request

API = "https://api.vercel.com"
PROJECT_NAME = "comboni-school-os"
REPO_ID = 1503299986  # github.com/factsdoyouknow3-sketch/comboni-school-os


def call(method: str, path: str, body: dict | None = None):
    req = urllib.request.Request(
        API + path,
        method=method,
        headers={
            "Authorization": f"Bearer {os.environ['VERCEL_TOKEN']}",
            "Content-Type": "application/json",
        },
        data=json.dumps(body).encode() if body is not None else None,
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read() or b"{}")
        except Exception:
            return e.code, {}


def main() -> int:
    if "VERCEL_TOKEN" not in os.environ:
        print("Set VERCEL_TOKEN in the environment first")
        return 1

    # resolve the commit to deploy (default: local HEAD)
    import subprocess

    sha = sys.argv[1] if len(sys.argv) > 1 else subprocess.run(
        ["git", "rev-parse", "HEAD"], capture_output=True, text=True, check=True
    ).stdout.strip()
    short = sha[:7]
    # FORCE_NEW=1 → `forceNew=1` on the create call: the build runs WITHOUT
    # restoring the previous deployment's build cache (fresh modules, fresh
    # route manifest). Use when the cached build produces stale output.
    force_new = bool(os.environ.get("FORCE_NEW"))
    suffix = " (fresh build — build cache bypassed)" if force_new else ""
    print(f"Deploying {PROJECT_NAME} @ {short} (production, gitSource){suffix}")

    status, dep = call(
        "POST",
        "/v13/deployments" + ("?forceNew=1" if force_new else ""),
        {
            "name": PROJECT_NAME,
            "target": "production",
            "gitSource": {"type": "github", "repoId": str(REPO_ID), "ref": sha},
        },
    )
    if status not in (200, 201, 202):
        print(f"Create failed: {status}")
        print(json.dumps(dep)[:600])
        return 1
    dep_id = dep.get("id") or dep.get("uid")
    url = dep.get("url", "")
    print(f"Deployment created: {dep_id} ({url})")

    # poll until READY / ERROR (build can take several minutes)
    deadline = time.time() + 900
    last = None
    while time.time() < deadline:
        time.sleep(15)
        s, d = call("GET", f"/v13/deployments/{dep_id}")
        state = (d.get("readyState") or d.get("state") or "").upper()
        if state != last:
            print(f"  state: {state or '...'}")
            last = state
        if state == "READY":
            print(f"LIVE: https://{d.get('url') or url}")
            return 0
        if state in ("ERROR", "CANCELED"):
            print(f"FAILED ({state})")
            s2, events = call("GET", f"/v2/deployments/{dep_id}/events?limit=10&types=error")
            if isinstance(events, list):
                for ev in events[:5]:
                    payload = ev.get("payload", {})
                    txt = (payload.get("text") or "")[:300] if isinstance(payload, dict) else ""
                    if txt:
                        print(f"  - {txt}")
            return 1
    print("Timed out waiting for the deployment")
    return 1


if __name__ == "__main__":
    sys.exit(main())
