#!/usr/bin/env python3
"""Fetch the EXP per hour of every map from Maple Classic Tracker and keep only what the Top 5 lists show.
Runs in GitHub Actions. Docs: https://mapleclassictracker.app/developers

The API key is read from the MCT_KEY environment variable (a GitHub Actions repository secret).
It is sent as a header and never written to disk or to the output file.

exprates.json: {"t": worked out, "r": {"<class or All>": {"<level>": {"<map id>": [exp per hour, players, mesos per hour, potion cost per hour]}}}}
(mesos and potions only per class; null = too few players)
"""
import json, os, sys, urllib.request, urllib.error

API = "https://mapleclassictracker.app/api/v1/"
OUT = "exprates.json"

def fetch(name, key):
    req = urllib.request.Request(API + name, headers={"X-Partner-Key": key, "User-Agent": "damagecheck.it EXP rate sync"})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)

def main():
    key = os.environ.get("MCT_KEY", "").strip()
    if not key:
        print("::warning::MCT_KEY is not set: add it as a repository secret. Skipping.")
        return 0
    rates, when = {}, ""
    for name in ("maps.json", "classes.json"):   # every class together, then per class
        try:
            d = fetch(name, key)
        except urllib.error.HTTPError as e:
            print(f"::error::{name}: HTTP {e.code}")
            return 1
        if d.get("made_up"):
            print(f"::error::{name}: made-up test numbers, not using them")
            return 1
        spots = d.get("spots") or []
        if not spots:
            print(f"::error::{name}: no spots in the answer, keeping the old file")
            return 1
        for s in spots:
            if s.get("exp_per_hour"):
                rates.setdefault(s.get("class") or "All", {}).setdefault(str(s["level"]), {})[str(s["map_id"])] = [s["exp_per_hour"], s["players"]] + ([s.get("mesos_per_hour"), s.get("potion_cost_per_hour")] if s.get("class") else [])
        when = max(when, d.get("worked_out") or "")
        print(f"{name}: {len(spots)} spots")
    with open(OUT, "w") as f:
        json.dump({"t": when, "r": rates}, f, separators=(",", ":"), sort_keys=True)
    return 0

if __name__ == "__main__":
    sys.exit(main())
