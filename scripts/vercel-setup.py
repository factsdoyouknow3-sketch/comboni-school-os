#!/usr/bin/env python3
"""Vercel project bootstrap for Comboni School OS.

Creates the `comboni-school-os` project (if missing) and upserts its
environment variables from the local .env file. Never prints secret
values. DATABASE_URL (Neon Postgres) is pushed only when PG_URL is set
in .env — everything else is required.

Usage:  VERCEL_TOKEN=... python3 scripts/vercel-setup.py
"""
import json
import os
import sys
import urllib.error
import urllib.request

API = "https://api.vercel.com"
PROJECT_NAME = "comboni-school-os"


def call(method: str, path: str, body: dict | list | None = None):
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
        with urllib.request.urlopen(req) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read() or b"{}")
        except Exception:
            return e.code, {}


def parse_env(path: str = ".env") -> dict:
    out = {}
    with open(path) as f:
        for line in f:
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            out[k.strip()] = v.strip().strip('"')
    return out


def main() -> int:
    if "VERCEL_TOKEN" not in os.environ:
        print("Set VERCEL_TOKEN in the environment first")
        return 1
    env = parse_env()

    # 1. find or create the project
    status, data = call("GET", "/v9/projects?limit=100")
    proj = next((p for p in data.get("projects", []) if p.get("name") == PROJECT_NAME), None)
    if proj is None:
        status, created = call("POST", "/v9/projects", {"name": PROJECT_NAME, "framework": "nextjs"})
        if status >= 300:
            print("project create failed:", status, created)
            return 1
        proj = created
        print(f"created project {PROJECT_NAME}")
    else:
        print(f"project exists: {PROJECT_NAME}")
    pid = proj["id"]

    # 2. env vars (production + preview); secrets stay out of the output
    push: list[dict] = []

    def add(key: str, value: str) -> None:
        push.append({"key": key, "value": value, "type": "encrypted", "target": ["production", "preview"]})

    required = [
        "CODE_ENC_KEY",
        "GEMINI_API_KEY",
        "PUSHER_APP_ID",
        "PUSHER_APP_KEY",
        "PUSHER_APP_SECRET",
        "PUSHER_CLUSTER",
        "NEXT_PUBLIC_PUSHER_KEY",
        "NEXT_PUBLIC_PUSHER_CLUSTER",
    ]
    for k in required:
        if not env.get(k):
            print(f"missing required env var in .env: {k}")
            return 1
        add(k, env[k])

    add("GEMINI_MODEL", env.get("GEMINI_MODEL", "gemini-3.5-flash-lite"))
    add("LLM_TIMEOUT_MS", "45000")  # stay under the Vercel 60s function cap
    if env.get("PG_URL"):
        add("DATABASE_URL", env["PG_URL"])  # Neon POOLED connection string
    else:
        print("note: PG_URL not set in .env — DATABASE_URL skipped (add before deploying)")

    status, res = call("POST", f"/v10/projects/{pid}/env?upsert=true", push)
    print("env push:", status, "->", ", ".join(e["key"] for e in push))
    if status >= 300:
        print(json.dumps(res)[:400])
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
