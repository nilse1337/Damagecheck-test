#!/usr/bin/env python3
"""Fetch the confirmed monster drops from MeowDB (NiaDB) into drops.json.

Players report drops on meowdb.com and up/down vote them, so the list changes.
For every monster on the site (the ids in index.html) this asks
    https://meowdb.com/msclassic/api/drops?monsterId=<id>
and keeps the drops with a positive score (more up than down votes), best first.

drops.json: {"t": "<UTC time>", "m": {"<monster id>": [[itemId, iconId, name, type, up, down], ...]}}
  itemId = MeowDB's item page id (meowdb.com/msclassic/item-db/<itemId>)
  iconId = game item id (cdn.meowdb.com/icons/<iconId>.png)
  type   = E (equip), U (use), S (setup), O (etc)

The old file stays when MeowDB does not answer for too many monsters or the
result is much smaller than before (a glitch must not wipe every list).
"""
import json, os, re, sys, time, urllib.request, urllib.error
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "drops.json")
API = "https://meowdb.com/msclassic/api/drops?monsterId={}"
# Cloudflare in front of meowdb.com refuses urllib's default agent
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0 Safari/537.36 damagecheck.it"
PAUSE = 1.5           # seconds between requests: be gentle with MeowDB
TYPES = {"Equip": "E", "Use": "U", "Setup": "S", "Etc": "O"}


def monster_ids():
    html = open(os.path.join(ROOT, "index.html"), encoding="utf-8").read()
    ids = {int(x) for x in re.findall(r'\["m(\d+)",', html)}
    try:
        ids |= {int(k) for k in json.load(open(OUT, encoding="utf-8"))["m"]}
    except (OSError, ValueError, KeyError):
        pass
    return sorted(ids)


def get(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=40) as r:
                return json.loads(r.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            if e.code in (403, 429):        # blocked or rate limited: stop, keep the old file
                sys.exit(f"::warning::MeowDB answered HTTP {e.code}; drops.json not updated")
            if e.code == 404:
                return None
        except (urllib.error.URLError, TimeoutError, ValueError):
            pass
        time.sleep(5 * (attempt + 1))
    return False


def confirmed(payload):
    rows, seen = [], set()
    for d in payload.get("drops") or []:
        up, down = d.get("upvotes") or 0, d.get("downvotes") or 0
        score = d.get("score")
        score = up - down if score is None else score
        name = (d.get("itemName") or "").strip()
        if score <= 0 or not name or name in seen:
            continue
        seen.add(name)
        rows.append((score, up, [d.get("itemId"), str(d.get("itemIconKey") or ""), name,
                                 TYPES.get(d.get("itemType"), "O"), round(up, 2), round(down, 2)]))
    rows.sort(key=lambda r: (-r[0], -r[1]))
    return [r[2] for r in rows]


def main():
    ids = monster_ids()
    out, failed = {}, 0
    for n, mid in enumerate(ids, 1):
        if n > 1:
            time.sleep(PAUSE)
        data = get(API.format(mid))
        if data is False or (data is not None and not isinstance(data, dict)):
            failed += 1
            print(f"{n}/{len(ids)} monster {mid}: no answer")
            continue
        rows = confirmed(data or {})
        if rows:
            out[str(mid)] = rows
        print(f"{n}/{len(ids)} monster {mid}: {len(rows)} confirmed drops")
    try:
        prev = json.load(open(OUT, encoding="utf-8"))["m"]
    except (OSError, ValueError, KeyError):
        prev = {}
    if failed > len(ids) * 0.1:
        sys.exit(f"::warning::{failed} of {len(ids)} monsters unanswered; drops.json not updated")
    if prev and len(out) < len(prev) * 0.7:
        sys.exit(f"::warning::only {len(out)} monsters with drops, down from {len(prev)}; drops.json not updated")
    if out == prev:
        print("No drop changes.")
        return
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    with open(OUT + ".tmp", "w", encoding="utf-8") as f:
        json.dump({"t": stamp, "m": out}, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(OUT + ".tmp", OUT)
    print(f"drops.json: {len(out)} monsters, {sum(map(len, out.values()))} drops")


if __name__ == "__main__":
    main()
