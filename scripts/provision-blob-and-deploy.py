#!/usr/bin/env python3
"""GO-LIVE for Comboni School OS, one command:

  VERCEL_TOKEN=... python3 scripts/provision-blob-and-deploy.py

Does, in order (production is never touched until the final deploy step):
  1. lists existing Blob stores — reuses `comboni-school-media` if present
  2. creates a PRIVATE Blob store connected to the project (this only ADDS
     env vars to the project for the NEXT deploy — the running deployment
     is untouched, zero downtime)
  3. reads back BLOB_READ_WRITE_TOKEN from the project env (never printed)
     and saves it to .env.local for local smoke-testing (scripts/test-blob.mjs)
  4. triggers the production deployment from the pushed main branch
     (scripts/vercel-deploy.py flow) and polls it to READY
  5. health-checks the deployed site

The token must come from the environment; it is never written anywhere.
"""
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request

API = "https://api.vercel.com"
PROJECT_NAME = "comboni-school-os"
PROJECT_ID = "prj_DNnSi1oi1afSKawWmZOODirG51I8"
STORE_NAME = "comboni-school-media"
REGION = "iad1"  # match the project's function region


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

    # ---- 1. existing store? -------------------------------------------------
    status, data = call("GET", "/v1/blob/stores")
    stores = data.get("stores", []) if status == 200 else []
    store = next((s for s in stores if s.get("name") == STORE_NAME), None)

    if store is None:
        print(f"creating private Blob store '{STORE_NAME}' (region {REGION}), "
              f"connected to {PROJECT_NAME}…")
        status, data = call(
            "POST",
            "/storage/stores/blob",
            {"name": STORE_NAME, "region": REGION, "access": "private",
             "projectId": PROJECT_ID},
        )
        if status not in (200, 201):
            print("store creation failed:", status, json.dumps(data)[:400])
            return 1
        store = data.get("store", data)
        print("created ✓  store id:", store.get("id"))
    else:
        print("store exists ✓  store id:", store.get("id"))
        # make sure the project is connected (idempotent)
        if PROJECT_ID not in [p.get("projectId") for p in store.get("projectsMetadata", []) or []]:
            status, data = call(
                "POST", "/v1/blob/stores/projectConnection",
                {"projectId": PROJECT_ID, "storeId": store["id"]},
            )
            print("project connection:", status)

    # ---- 2. read the read-write token back from the project env -------------
    status, data = call(
        "GET", f"/v9/projects/{PROJECT_ID}/env?decrypt=true"
    )
    token = None
    if status == 200:
        for e in data.get("envs", []):
            if e.get("key") == "BLOB_READ_WRITE_TOKEN":
                token = (e.get("value") or "").strip() or None
    if not token:
        print("BLOB_READ_WRITE_TOKEN could not be read back from the project —")
        print("open the Vercel dashboard → Storage → the store → .env.local tab")
        print("and paste the token into the project env yourself, then re-run.")
        return 1
    with open(".env.local", "a") as fh:
        fh.write(f"\nBLOB_READ_WRITE_TOKEN={token}\n")
    print("token saved to .env.local ✓ (value never printed)")
    print("optional local smoke test:  node scripts/test-blob.mjs")

    # ---- 3. deploy the pushed main ------------------------------------------
    import subprocess
    sys.argv = [sys.argv[0]]  # deploy HEAD of main, default behaviour
    import importlib.util
    spec = importlib.util.spec_from_file_location(
        "vercel_deploy", os.path.join(os.path.dirname(__file__), "vercel-deploy.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.main()


if __name__ == "__main__":
    sys.exit(main())
