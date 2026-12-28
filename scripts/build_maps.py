#!/usr/bin/env python3
"""Large map pictures and every spawn point, from maplestory.io's MapleStory Classic World data (region MCW).

For every map in MAP_NAMES that has monsters (src/mapspawns.js) and every other map with an NPC (towns, shops) or next to one of these:
  maps/<id>.webp      the map as the game draws it (platforms, trees, ladders; no background), at most MAX_W x MAX_H
  maps/small/<id>.webp  a small cut-out for the map list
  src/spawns.js       MOB_SPAWNS_RAW: map size and the spots of every monster, in % of the picture;
                      spots that are in there already stay (they came from MeowDB, which is more up to date)
                      MAP_NPCS: per map its NPCs as [id, name, x %, y %, picture width in %]; NPC_MAPS: [map, street] of the maps MAP_NAMES lacks;
                      MAP_LINKS: per map the maps its portals lead to as [map, x %, y %] of the portal
  maps/npc/<id>.webp  the picture of every NPC

maplestory.io cuts its picture to what is drawn on it, without saying where. The place is found by laying the picture
over the map's own minimap (1 minimap pixel = 16 map pixels). Maps that don't fit well are printed.

Run by hand after the game gets new maps:  python3 scripts/build_maps.py [cache folder]   (needs Pillow and numpy)
"""
import base64, io, json, os, re, subprocess, sys, tempfile, time
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageOps

Image.MAX_IMAGE_PIXELS = None
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
API = "https://maplestory.io/api/MCW/3.1/"
UA = "damagecheck.it/1.0 (+https://damagecheck.it)"
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), "mcw-maps")
MAX_W, MAX_H = 1600, 2400
SAME = {27: 26, 28: 26, 700010: 700009}   # the same monster under a second id: Fairy, King Clang
MIN_FIT = .75   # below this the picture is not used
S = 4   # the search runs at 1/4 size


def get(path, name):
    f = os.path.join(CACHE, name)
    for k in range(4):
        if os.path.exists(f):
            break
        r = subprocess.run(["curl", "-sf", "-m", "100", "-A", UA, "-o", f + ".t", API + path if not path.startswith("wz/") else API.replace("api/", "api/wz/") + path[3:]])
        if r.returncode == 0:
            os.replace(f + ".t", f)
        else:
            time.sleep(4 * (k + 1))
    return f


def fetch(mid):
    get(f"map/{int(mid)}", f"{mid}.json"); get(f"map/{int(mid)}/render", f"{mid}.png")


def npcs(mid):
    """the NPCs of a map, each name once; "Exit" is only a sign"""
    out, f = {}, os.path.join(CACHE, f"{mid}.json")
    for q in os.path.exists(f) and json.load(open(f, encoding="utf-8")).get("npcs") or []:   # no file: listed, but not in the game
        if (q.get("name") or "").strip() not in ("", "Exit"):
            out.setdefault(q["name"].strip(), q)
    return out


def gates(mid):
    """every portal as (name, type, map it leads to, portal there, x, y); a portal the API leaves empty is read from the game file itself"""
    out, f = [], os.path.join(CACHE, f"{mid}.json")
    for i, p in enumerate(os.path.exists(f) and json.load(open(f, encoding="utf-8")).get("portals") or []):
        out.append([p.get(k) for k in ("portalName", "type", "toMap", "toName", "x", "y")] if p else
                   [json.load(open(get(f"wz/Map/Map/Map{mid[0]}/{mid}.img/portal/{i}/{k}", f"{mid}-p{i}{k}.json"), encoding="utf-8")).get("value") for k in ("pn", "pt", "tm", "tn", "x", "y")])
    return out


def portals(mid):
    """{map: (x, y)} of the first portal to each other map"""
    out = {}
    for _, _, to, _, x, y in gates(mid):
        if to is not None and to != 999999999 and to != int(mid):
            out.setdefault(f"{to:09d}", (x, y))
    return out


def doors(ids):
    """{map: {other map: (x, y)}} of the portals run by a script (type 7, or 8 = unseen): the game file doesn't say where they go, but the portal back names them"""
    out, all_ = {}, {k: gates(k) for k in ids}
    for frm, L in all_.items():
        for _, _, to, there, _, _ in L:
            to = f"{to or 0:09d}"
            for name, kind, t, _, x, y in all_.get(to, []):
                if name == there and kind in (7, 8) and t == 999999999 and frm not in portals(to):
                    at = out.setdefault(to, {})
                    at[frm] = min(at.get(frm, (9,)), (kind, x, y))   # the one you can see first
    return {to: {frm: q[1:] for frm, q in L.items()} for to, L in out.items()}


def rgba(im, size):
    a = np.asarray(im.convert("RGBa").resize(size, Image.BOX), dtype=np.float32) / 255   # premultiplied: see-through = 0
    return a


def place(im, canvas):
    mini = Image.open(io.BytesIO(base64.b64decode(canvas)))
    small, ref = rgba(im, (max(1, im.width // S), max(1, im.height // S))), rgba(mini, (mini.width * 16 // S, mini.height * 16 // S))
    h, w = small.shape[0] + ref.shape[0], small.shape[1] + ref.shape[1]
    c = sum(np.fft.irfft2(np.fft.rfft2(ref[..., k], (h, w)) * np.conj(np.fft.rfft2(small[..., k], (h, w))), (h, w)) for k in range(4))
    y, x = np.unravel_index(np.argmax(c), c.shape)
    fit = float(c[y, x]) / max(1e-6, float(np.sqrt((small ** 2).sum() * (ref ** 2).sum())))
    return int(x - w if x > ref.shape[1] else x) * S, int(y - h if y > ref.shape[0] else y) * S, fit


def build(mid, more={}):
    d = json.load(open(os.path.join(CACHE, f"{mid}.json"), encoding="utf-8"))
    im, v = Image.open(os.path.join(CACHE, f"{mid}.png")), d["vrBounds"]
    m = d.get("miniMap") or {"width": v["width"], "height": v["height"], "centerX": -v["x"], "centerY": -v["y"]}
    if not m["width"]:   # a room without a size: that of its picture
        m = {"width": im.width, "height": im.height, "centerX": im.width // 2, "centerY": im.height // 2}
    W, H = m["width"], m["height"]
    x, y, fit = place(im, m["canvas"]) if "canvas" in m else (m["centerX"] - im.width // 2, m["centerY"] - im.height // 2, 0)   # no minimap (a dark cabin): 0,0 is the middle
    out = os.path.join(ROOT, "maps", f"{mid}.webp")
    full = Image.new("RGBA", (W, H)); at = (x, y); full.paste(im.convert("RGBA"), at)
    k = min(1, MAX_W / W, MAX_H / H)
    if k < 1:
        full = full.convert("RGBa").resize((round(W * k), round(H * k)), Image.LANCZOS).convert("RGBA")
    full.save(out, "WEBP", quality=65, alpha_quality=50, method=6)
    mobs = {}
    for q in d.get("mobs") or []:
        mobs.setdefault(str(SAME.get(q["id"], q["id"])), []).append((round((q["x"] + m["centerX"]) / W * 100, 1), round((q["y"] + m["centerY"]) / H * 100, 1)))
    who = []
    for name, q in npcs(mid).items():
        pic = Image.open(get(f"npc/{q['id']}/icon", f"npc{q['id']}.png")).convert("RGBA")
        pic.save(os.path.join(ROOT, "maps", "npc", f"{q['id']}.webp"), "WEBP", quality=80, method=6)
        who.append([q["id"], name, round((q["x"] + m["centerX"]) / W * 100, 1), round((q["y"] + m["centerY"]) / H * 100, 1), round(pic.width / W * 100, 1)])
    pct = lambda x, y: [round((x + m["centerX"]) / W * 100, 1), round((y + m["centerY"]) / H * 100, 1)]
    links = [[to, *pct(*at)] for to, at in {**portals(mid), **more}.items()]
    small = full if not 0 < fit < MIN_FIT else Image.open(io.BytesIO(base64.b64decode(m["canvas"]))).convert("RGBA")
    w = min(small.width, round(1000 * small.width / W)); h = min(small.height, w * 72 // 116)   # about one game screen, round the middle monster (or NPC)
    spots = [p for L in mobs.values() for p in L] or [q[2:4] for q in who] or [(50, 50)]
    x, y = (sorted(p[i] for p in spots)[len(spots) // 2] / 100 for i in (0, 1))
    x, y = (round(min(max(0, p * s - q / 2), s - q)) for p, s, q in ((x, small.width, w), (y, small.height, h)))
    ImageOps.fit(small.crop((x, y, x + w, y + h)).convert("RGBa"), (116, 72), Image.LANCZOS).convert("RGBA").save(os.path.join(ROOT, "maps", "small", f"{mid}.webp"), "WEBP", quality=70)
    if 0 < fit < MIN_FIT: os.remove(out)   # Parched Land: maplestory.io draws a cliff in the wrong place; the site shows the minimap
    return mid, fit, at, (W, H), mobs, os.path.exists(out) and os.path.getsize(out), who, links


def main():
    src = open(os.path.join(ROOT, "src", "mapspawns.js"), encoding="utf-8").read()
    names, maps = (json.loads(re.search(r"const %s = (\{.*?\});?\n" % k, src).group(1)) for k in ("MAP_NAMES", "MOB_MAPS"))
    ids = sorted({q[0] for L in maps.values() for q in L if q[0] in names})
    for d in (CACHE, *(os.path.join(ROOT, "maps", k) for k in ("small", "npc"))):
        os.makedirs(d, exist_ok=True)
    # Maple Island, Victoria Island and the instances (80..., 88...), without the Free Market rooms and a party quest's exit room (its picture can't be placed)
    every = {f"{q['id']:09d}": q for q in json.load(open(get("map", "list.json"), encoding="utf-8")) if q["id"] < 11000000 or 88000000 <= q["id"] < 89000000 or 80000000 <= q["id"] < 81000000 and not 80002000 < q["id"] < 80003000 and q["id"] != 80000600}
    with ThreadPoolExecutor(3) as p:
        list(p.map(fetch, {*ids, *every}))
    ids += sorted(k for k in every if k not in ids and npcs(k))
    with ThreadPoolExecutor(3) as p:
        near = {to for L in p.map(portals, ids) for to in L}
    ids += sorted(k for k in near if k not in ids and k in every)
    with ProcessPoolExecutor() as p:
        script = doors(ids)
        done = list(p.map(build, ids, [script.get(k, {}) for k in ids]))
    num = lambda v: f"{v:g}"
    f = os.path.join(ROOT, "src", "spawns.js"); s = open(f, encoding="utf-8").read()
    old = {b.split("=")[0]: dict(q.split(":") for q in b.split("|")[1:]) for b in re.search(r'const MOB_SPAWNS_RAW="([^"]*)"', s)[1].split("#")}
    raw = "#".join(f"{mid}={W},{H}" + "".join(f"|{k}:{v}" for k, v in ({k: ";".join(f"{num(a)},{num(b)}" for a, b in v) for k, v in sorted(mobs.items())} | old.get(mid, {})).items()) for mid, _, _, (W, H), mobs, *_ in done)
    s = re.sub(r'const MOB_SPAWNS_RAW="[^"]*"', lambda _: f'const MOB_SPAWNS_RAW="{raw}"', s, count=1)
    js = lambda v: json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    s = re.sub(r"const MAP_NPCS = .*\nconst NPC_MAPS = .*\n(const MAP_LINKS = .*\n)?", "", s).rstrip("\n") + "\n"
    s += f"const MAP_NPCS = {js({q[0]: q[6] for q in done if q[6]})};\nconst NPC_MAPS = {js({k: [every[k]['name'].strip(), every[k]['streetName'].strip()] for k in ids if k not in names})};\n"
    s += f"const MAP_LINKS = {js({q[0]: L for q in done if (L := [p for p in q[7] if p[0] in ids])})};\n"
    open(f, "w", encoding="utf-8").write(s)
    for mid, fit, off, size, mobs, *_ in sorted(done, key=lambda q: q[1] or 1)[:15]:
        print(f"fit {fit:.2f} {mid} {names[mid][0] if mid in names else every[mid]['name']} at {off} on {size}")
    print(len(done), "maps,", sum(q[5] for q in done) // 1024 // 1024, "MB")


if __name__ == "__main__":
    main()
