#!/usr/bin/env python3
"""src/npcprices.js: what a shop NPC pays for every item in the Items list (the price in the game files; potions cost 10x that in a shop).
From maplestory.io's Classic World data (region MCW 3.1, same ids as the game), one request per item, 3 at a time.
What a shop asks (NPC_ASK in src/droplist.js) is not in the game files. Run again after adding items: python3 scripts/build_npc_prices.py"""
import json, os, re, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
ids = {f[:-4] for f in os.listdir(os.path.join(ROOT, "icons")) if re.fullmatch(r"\d{7}\.png", f)}
ids |= {r[1] for L in json.load(open(os.path.join(ROOT, "drops.json")))["m"].values() for r in L if r[1]}

def get(i):
    for t in range(3):
        try:
            r = urllib.request.Request(f"https://maplestory.io/api/MCW/3.1/item/{i}", headers={"User-Agent": "item-stats-builder"})
            m = json.load(urllib.request.urlopen(r, timeout=30))["metaInfo"]
            return i, 0 if m.get("notSale") else m.get("price") or 0
        except Exception: time.sleep(2 * t + 1)
    return i, None

if __name__ == "__main__":
    out = dict(ThreadPoolExecutor(3).map(get, sorted(ids)))
    with open(os.path.join(ROOT, "src", "npcprices.js"), "w", encoding="utf-8") as f:
        f.write("/* what a shop NPC pays for an item, by item id; made by scripts/build_npc_prices.py from maplestory.io (MCW 3.1) */\n")
        f.write('const NPC_PAYS = Object.fromEntries("' + "|".join(f"{i}={p}" for i, p in out.items() if p) + '".split("|").map(r => r.split("=").map(Number)));\n')
    print(len(out), "items,", sum(1 for p in out.values() if p), "with a price; no answer:", [i for i, p in out.items() if p is None])
