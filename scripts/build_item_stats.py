#!/usr/bin/env python3
"""src/itemstats.js: the stats equips have in the game that items.json and extra_items.txt lack (mostly defence, HP and MP), and what the scrolls outside scrolls.json give.
From maplestory.io's Classic World data (region MCW 3.1, same ids as the game), one request per equip, 3 at a time.
Only shown (Items list, item window); the scanner keeps comparing with items.json. Run again after adding equips: python3 scripts/build_item_stats.py"""
import json, os, re, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src")
rd = lambda f: open(os.path.join(SRC, f), encoding="utf-8").read()
norm = lambda n: n.lower().replace("’", "'").strip()
CODE = {"s":"incSTR", "d":"incDEX", "i":"incINT", "l":"incLUK", "w":"incWAT", "m":"incMAD", "a":"incACC", "c":"incCRT", "x":"incCRD", "v":"incEVA", "p":"incSpeed", "j":"incJump", "h":"incMHP", "n":"incMMP", "e":"incPDD", "f":"incMDD"}
ids = {norm(n): i for n, i in re.findall(r"([^|\"=]+)=(\d{7})", rd("icons.js"))}
have = {}
for n, code in [(x[0], x[6]) for x in json.loads(rd("items.json"))] + [(r.split("|")[0], r.split("|")[6]) for r in rd("extra_items.txt").strip().split(";")]: have.setdefault(norm(n), code)
for r in [r for L in json.loads(rd("../drops.json"))["m"].values() for r in L]:
    if re.search(r" (DEF|Weapon Def\.|Magic Def\.|HP|MP|Evasion|Speed|Jump) Scroll: ", r[2]): ids[norm(r[2])] = str(r[1]); have[norm(r[2])] = ""

def get(n):
    if n not in ids: return n, None
    for t in range(3):
        try:
            r = urllib.request.Request(f"https://maplestory.io/api/MCW/3.1/item/{ids[n]}", headers={"User-Agent": "item-stats-builder"})
            return n, json.load(urllib.request.urlopen(r, timeout=30))["metaInfo"]
        except Exception: time.sleep(2 * t + 1)
    return n, None

if __name__ == "__main__":
    out, none, other = [], [], []
    for n, m in ThreadPoolExecutor(3).map(get, have):
        if m is None: none.append(n); continue
        mine = dict((k, int(v)) for k, v in re.findall(r"([a-z])(-?\d+)", have[n]))
        add = "".join(k + str(m[a]) for k, a in CODE.items() if m.get(a) and k not in mine)
        other += [(n, k, mine[k], m.get(CODE[k])) for k in mine if k in CODE and mine[k] != (m.get(CODE[k]) or 0)]
        if add: out.append(f"{ids[n]}={add}")
    with open(os.path.join(SRC, "itemstats.js"), "w", encoding="utf-8") as f:
        f.write("/* stats that items.json and scrolls.json lack, by item id; made by scripts/build_item_stats.py from maplestory.io (MCW 3.1). Only shown, the scanner keeps comparing with items.json */\n")
        f.write('const MORE_ST = Object.fromEntries("' + "|".join(sorted(out)) + '".split("|").map(r => { const [id, c] = r.split("="); return [id, parseCode(c)]; }));\n')
    print(len(have), "equips,", len(out), "filled in; not found:", none); print("different numbers:", len(other), other[:40])
