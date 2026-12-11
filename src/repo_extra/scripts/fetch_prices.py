#!/usr/bin/env python3
"""Fetch usual Free Market prices from the Cozy Markets Data API and keep only
the items Mob-Filer shows (gear, scrolls, stars). Runs in GitHub Actions.

The API key is read from the COZY_KEY environment variable (a GitHub Actions
repository secret). It is never written to disk or to the output file.
"""
import gzip, json, os, re, sys, urllib.request, urllib.error

API = "https://cozy.markets/trade-api/dev/v1/usual-prices"
WORLDS = ["windia", "zenith"]
OUT = "prices.json"

def norm(x):
    return re.sub(r"[^a-z0-9]", "", x.lower().replace("’", "'"))

def fetch(world, key):
    url = API + ("" if world == "windia" else "?world=" + world)
    req = urllib.request.Request(url, headers={
        "Authorization": "Bearer " + key,
        "Accept-Encoding": "gzip",
        "User-Agent": "Mob-Filer price sync (github.com/nilse1337/Mob-Filer)",
    })
    with urllib.request.urlopen(req, timeout=60) as r:
        raw = r.read()
        if r.headers.get("Content-Encoding") == "gzip":
            raw = gzip.decompress(raw)
    return json.loads(raw)

def main():
    key = os.environ.get("COZY_KEY", "").strip()
    if not key:
        print("COZY_KEY is not set: add it as a repository secret. Skipping.")
        return 0
    wanted = set(json.load(open("price_names.json")))
    out = {"source": "Cozy Markets", "attribution": "Prices from Cozy Markets (https://cozy.markets)", "w": {}}
    for world in WORLDS:
        try:
            d = fetch(world, key)
        except urllib.error.HTTPError as e:
            print(f"{world}: HTTP {e.code}", file=sys.stderr)
            if e.code in (401, 403):
                return 1
            continue
        out["updated_at"] = d.get("updated_at")
        out["next_update_at"] = d.get("next_update_at")
        rows = {}
        for it in d.get("items", []):
            n = norm(it.get("name", ""))
            if n not in wanted or not it.get("usual"):
                continue
            g = it.get("gender")
            k = n + ("|" + g[0] if g else "")
            # [usual mesos, sales this week, listings this week, Cozy item id, basis l/s]
            rows[k] = [it["usual"], it.get("sales", 0), it.get("listings", 0), it.get("item_id"), (it.get("basis") or "l")[0]]
        out["w"][world] = rows
        print(f"{world}: {len(rows)} priced items of {len(d.get('items', []))}")
    if not out["w"]:
        return 1
    json.dump(out, open(OUT, "w"), separators=(",", ":"), sort_keys=True)
    return 0

if __name__ == "__main__":
    sys.exit(main())
