#!/usr/bin/env python3
"""Inspect Vercel project config + env vars without printing secret values."""
import json

p = json.load(open("/tmp/vp.json"))
print("name:", p.get("name"), "| rootDir:", p.get("rootDirectory"))
print("orgId:", p.get("accountId"))
b = p.get("build") or {}
print("build cmd:", b.get("buildCommand"), "| install:", b.get("installCommand"), "| output:", p.get("outputDirectory"))
print("framework:", p.get("framework"), "| node:", p.get("nodeVersion"))

print("=== env vars ===")
d = json.load(open("/tmp/vpenv.json"))
envs = d.get("envs", d if isinstance(d, list) else [])
print("count:", len(envs))
for e in envs:
    key = e.get("key")
    typ = e.get("type")
    target = e.get("target")
    if typ == "encrypted":
        val = "(encrypted)"
    else:
        v = e.get("value") or ""
        val = (v[:10] + "…") if len(v) > 10 else v
    print(f"- [{typ}] {key} = {val} | target={target}")
