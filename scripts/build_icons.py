#!/usr/bin/env python3
"""Item pictures of the site: icons/<item id>.png, from maplestory.io's Classic World data (region MCW, same ids as the game).

Every equip (ICON_RAW in src/icons.js), scroll, throwing star and arrow, the other items in the list (MORE_ITEMS in src/droplist.js), and what monsters drop or quests give
(drops.json, quests.json). Only what isn't in icons/ yet is fetched; run it again after adding items.
An item that is not in here yet is shown straight from maplestory.io (src/icons.js).
usage: python3 scripts/build_icons.py
"""
import json, os, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "icons")
rd = lambda f: open(os.path.join(ROOT, f), encoding="utf-8").read()


def wanted():
    js = rd("src/icons.js")
    ids = set(re.findall(r"=(\d{7})", re.search(r'ICON_RAW = "(.*?)"', js).group(1)))
    for n in re.findall(r":(\d{7})", re.search(r"SCROLL_INT = \{(.*?)\}", js).group(1)):
        ids |= {str(int(n) + d) for d in (-1, 0, 1, 2)}
    ids |= set(re.findall(r'"(20[67]\d{4})"', rd("src/stars.js")))
    ids |= set(re.findall(r"[\"|](\d{7})=", re.search(r'MORE_ITEMS = "(.*?)";', rd("src/droplist.js")).group(1).join('""')))
    ids |= {str(x[1]) for v in json.loads(rd("drops.json"))["m"].values() for x in v if x[1]}
    ids |= set(re.findall(r'\["(\d{7})", ?"', rd("quests.json")))
    return ids


def fetch(i):
    for _ in range(3):
        try:
            req = urllib.request.Request(f"https://maplestory.io/api/MCW/3.1/item/{i}/icon", headers={"User-Agent": "item-icon-builder"})
            b = urllib.request.urlopen(req, timeout=40).read()
            if b[:4] == b"\x89PNG":
                open(os.path.join(OUT, i + ".png"), "wb").write(b)
                return None
        except Exception:
            pass
    return i


os.makedirs(OUT, exist_ok=True)
todo = sorted(i for i in wanted() if not os.path.exists(os.path.join(OUT, i + ".png")))
with ThreadPoolExecutor(4) as ex:
    bad = [i for i in ex.map(fetch, todo) if i]
print(f"{len(todo) - len(bad)} fetched, {len(bad)} not found:", " ".join(bad))
