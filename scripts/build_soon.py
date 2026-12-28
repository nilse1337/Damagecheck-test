#!/usr/bin/env python3
"""Monsters and maps that are not in the game yet (Orbis and El Nath) -> src/soon.json, used by src/soon.js.

Everything comes from maplestory.io's data of the Classic World closed test of August 2026 (region MCW, version CBT2): the monsters with their
stats, the maps with their spawns, people and portals. Pictures: maps/, maps/small/, maps/npc/ (through build_maps.py), maps/mark/ and icons/.
The test has no drops. Those are from the monster book of the old game (GMS v83), only the items that Classic World has under the same name
(scrolls are other ones there, so they are left out). That makes them a guess: the site says so everywhere.

When the update is really out: add its monsters to src/raw.js, run build_maps.py for the live version, and empty src/soon.json.
Run by hand:  python3 scripts/build_soon.py [cache folder]   (needs Pillow and numpy)
"""
import json, os, re, shutil, sys, tempfile
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), "mcw-soon")
sys.argv[1:] = [CACHE]   # build_maps reads its cache folder from here
import build_maps as B

TEST = B.API = "https://maplestory.io/api/MCW/CBT2/"
OLD, LIVE = "https://maplestory.io/api/GMS/83/", "https://maplestory.io/api/MCW/3.1/"
B.MIN_FIT = .25                      # the tall maps of El Nath have cliffs far outside the map, which lowers the score; checked by eye (28 Dec): they fit
B.SAME[25] = 26                       # a third Fairy
AREAS = {"020000": "Orbis", "020001": "El Nath"}
SHIP = 700005                         # Crimson Balrog attacks the ship to Orbis, so no map lists it
OLD_NAME = {"minor zombie": "miner zombie", "arrow for bow": "arrows for bows", "arrow for crossbow": "arrows for crossbows",
            "bronze arrow for bow": "bronze arrows for bows", "bronze arrow for crossbow": "bronze arrows for crossbows"}
norm = lambda s: re.sub(r"[^a-z0-9]", "", OLD_NAME.get((s or "").lower(), s or "").lower())


def load(path, name, api=TEST):
    B.API = api
    f = B.get(path, name)
    B.API = TEST
    return json.load(open(f, encoding="utf-8")) if os.path.exists(f) else None


def element(s):
    """H2F3 -> hF: 3 = weak (capital), 2 = strong, 1 = immune; S is poison"""
    return "".join({"3": k.upper(), "2": k.lower(), "1": k.lower() + "!"}[n] for k, n in re.findall(r"([FILHS])([123])", s or "")).replace("S", "P").replace("s", "p")


def main():
    for d in (CACHE, *(os.path.join(B.ROOT, "maps", k) for k in ("small", "npc", "mark"))):
        os.makedirs(d, exist_ok=True)
    every = {f"{q['id']:09d}": q for q in load("map", "list.json") if f"{q['id']:09d}"[:6] in AREAS}
    ids = sorted(every)
    with ThreadPoolExecutor(3) as p:
        list(p.map(B.fetch, ids))
    with ProcessPoolExecutor() as p:
        done = list(p.map(B.build, ids))

    where = {}   # monster -> {map: spawns}
    for mid in ids:
        for q in json.load(open(os.path.join(CACHE, f"{mid}.json"), encoding="utf-8")).get("mobs") or []:
            at = where.setdefault(B.SAME.get(q["id"], q["id"]), {})
            at[mid] = at.get(mid, 0) + 1
    live = {x["id"] for x in load("mob", "livemobs.json", LIVE)}
    mobs, area = [], lambda m: max(AREAS, key=lambda a: sum(n for k, n in where.get(m, {}).items() if k[:6] == a))
    for m in sorted({*where, SHIP} - {26}):
        d = (m in live and load(f"mob/{m}", f"live{m}.json", LIVE)) or load(f"mob/{m}", f"mob{m}.json"); s = d["meta"]   # the live game already has newer numbers for two
        mobs.append([m, d["name"], s["level"], s.get("evasion", 0), AREAS[area(m)], (1 if s.get("isBoss") else 0) + (2 if s.get("isUndead") else 0),
                     element(s.get("elementalAttributes")), s["maxHP"], s.get("physicalDefense", 0), s.get("magicDefense", 0), s.get("exp", 0)])
    mobs.sort(key=lambda r: (r[2], r[0]))

    items = {}
    for x in load("item?startPosition=0&count=60000", "items.json", LIVE):
        if not x.get("isCash"):
            items.setdefault((x["id"] // 1000000, norm(x["name"])), []).append(x["id"])
    names = {x["id"]: x["name"] for x in load("item?startPosition=0&count=60000", "items.json", LIVE)}
    old = {x["id"]: x["name"] for x in load("item?startPosition=0&count=60000", "items83.json", OLD)}
    book = set(load("wz/String/MonsterBook.img", "book.json", OLD)["children"])
    twin = {}
    for x in load("mob", "mobs83.json", OLD):
        if str(x["id"]) in book:
            twin.setdefault(norm(x["name"]), x["id"])

    def drops(m):
        o = twin.get(norm(m[1])); out = []
        if not o:
            return []
        for c in sorted(load(f"wz/String/MonsterBook.img/{o}/reward", f"rw{o}.json", OLD)["children"], key=int):
            i = load(f"wz/String/MonsterBook.img/{o}/reward/{c}", f"rw{o}_{c}.json", OLD)["value"]
            new = items.get((i // 1000000, norm(old.get(i))), [])
            if new and i // 10000 != 204:
                i = min(new, key=lambda n: (n != i, n // 10000 != i // 10000, -n))   # two with one name: the same id or kind first, then the newer one
                out.append([str(i), names[i], {1: "E", 2: "U", 3: "S"}.get(i // 1000000, "O")])
        return [r for k, r in enumerate(out) if r not in out[:k]]

    loot = {m[0]: L for m in mobs if (L := drops(m))}
    for i in {r[0] for L in loot.values() for r in L}:
        f = os.path.join(B.ROOT, "icons", f"{i}.png")
        if not os.path.exists(f):
            B.API = LIVE; shutil.copy(B.get(f"item/{i}/icon", f"item{i}.png"), f); B.API = TEST
    for a, mid in (("Orbis", 20000000), ("ElNath", 20001000)):
        shutil.copy(B.get(f"map/{mid}/icon", f"mark{a}.png"), os.path.join(B.ROOT, "maps", "mark", f"{a}.png"))

    num = lambda v: f"{v:g}"
    label = lambda k: [every[k]["name"].strip(), every[k]["streetName"].strip()]
    full = {mid for at in where.values() for mid in at}
    out = {
        "mobs": mobs,
        "mobMaps": {m: sorted(([k, n] for k, n in at.items()), key=lambda q: (-q[1], q[0])) for m, at in sorted(where.items())},
        "maps": {k: label(k) for k in ids if k in full},
        "npcMaps": {k: label(k) for k in ids if k not in full},
        "spawns": "#".join(f"{mid}={W},{H}" + "".join(f"|{k}:" + ";".join(f"{num(a)},{num(b)}" for a, b in v) for k, v in sorted(at.items())) for mid, _, _, (W, H), at, *_ in done),
        "npcs": {q[0]: q[6] for q in done if q[6]},
        "links": {q[0]: L for q in done if (L := [p for p in q[7] if p[0] in every])},
        "drops": loot,
    }
    with open(os.path.join(B.ROOT, "src", "soon.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
    for mid, fit, off, size, *_ in sorted(done, key=lambda q: q[1] or 1)[:12]:
        print(f"fit {fit:.2f} {mid} {every[mid]['name']} at {off} on {size}")
    print(len(mobs), "monsters,", len(done), "maps,", sum(q[5] for q in done) // 1024 // 1024, "MB,", sum(map(len, loot.values())), "drops; no drops:", [m[1] for m in mobs if m[0] not in loot])


if __name__ == "__main__":
    main()
