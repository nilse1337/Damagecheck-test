#!/usr/bin/env python3
"""Fetch what every monster drops from Maple Classic Tracker into mctdrops.json: which items have a page there, and about how many kills one drop takes.
Runs in GitHub Actions, after fetch_exprates.py (same MCT_KEY). Docs: https://mapleclassictracker.app/developers
Their API has no item stats, pictures or item ids, so items go by name; a scroll's tier goes behind it like in drops.json ("Cape DEX Scroll: Lesser").

mctdrops.json: {"t": worked out, "m": {"<monster id>": {"<item>": [1 confirmed / 0 likely, kills per drop or 0 = not known]}}}
"""
import json, os, sys, urllib.error

from fetch_exprates import fetch

OUT = "mctdrops.json"

def names(d):
    return [f"{d['item']}: {t}" for t in d["tiers"]] or [d["item"]]

def table(monsters):
    out = {}
    for m in monsters:
        for d in m["drops"]:
            L = names(d)
            for n in L:   # one number for several tiers together says nothing about one of them
                out.setdefault(str(m["monster_id"]), {})[n] = [int(d["status"] == "confirmed"), (d["kills_per_drop"] or 0) if len(L) == 1 else 0]
    return out

def main():
    key = os.environ.get("MCT_KEY", "").strip()
    if not key:
        print("::warning::MCT_KEY is not set: add it as a repository secret. Skipping.")
        return 0
    try:
        d = fetch("drops.json", key)
    except urllib.error.HTTPError as e:
        print(f"::error::drops.json: HTTP {e.code}")
        return 1
    out = table(d.get("monsters") or [])
    try:
        prev = json.load(open(OUT, encoding="utf-8"))["m"]
    except (OSError, ValueError, KeyError):
        prev = {}
    if d.get("made_up") or not out or len(out) < len(prev) * 0.7:
        print(f"::error::drops.json: {len(out)} monsters with drops (made up: {d.get('made_up')}), keeping the old file")
        return 1
    if out != prev:
        with open(OUT, "w", encoding="utf-8") as f:
            json.dump({"t": d.get("worked_out") or "", "m": out}, f, ensure_ascii=False, separators=(",", ":"), sort_keys=True)
    print(f"{OUT}: {len(out)} monsters, {sum(map(len, out.values()))} drops")
    return 0

if __name__ == "__main__":
    sys.exit(main())
