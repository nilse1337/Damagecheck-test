#!/usr/bin/env python3
"""Large map pictures and every spawn point, from maplestory.io's MapleStory Classic World data (region MCW).

For every map in MAP_NAMES that has monsters (src/mapspawns.js):
  maps/<id>.webp      the map as the game draws it (platforms, trees, ladders; no background), at most MAX_W x MAX_H
  maps/small/<id>.webp  a small cut-out for the map list
  src/spawns.js       MOB_SPAWNS_RAW: map size and the spots of every monster, in % of the picture;
                      spots that are in there already stay (they came from MeowDB, which is more up to date)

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
API = "https://maplestory.io/api/MCW/3.1/map/"
UA = "damagecheck.it/1.0 (+https://damagecheck.it)"
CACHE = sys.argv[1] if len(sys.argv) > 1 else os.path.join(tempfile.gettempdir(), "mcw-maps")
MAX_W, MAX_H = 1600, 2400
S = 4   # the search runs at 1/4 size


def fetch(mid):
    for suffix, ext in (("", "json"), ("/render", "png")):
        f = os.path.join(CACHE, f"{mid}.{ext}")
        for k in range(4):
            if os.path.exists(f):
                break
            r = subprocess.run(["curl", "-sf", "-m", "100", "-A", UA, "-o", f + ".t", f"{API}{int(mid)}{suffix}"])
            if r.returncode == 0:
                os.replace(f + ".t", f)
            else:
                time.sleep(4 * (k + 1))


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


def build(mid):
    d = json.load(open(os.path.join(CACHE, f"{mid}.json"), encoding="utf-8"))
    im, v = Image.open(os.path.join(CACHE, f"{mid}.png")), d["vrBounds"]
    m = d.get("miniMap") or {"width": v["width"], "height": v["height"], "centerX": -v["x"], "centerY": -v["y"]}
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
        mobs.setdefault(str(q["id"]), []).append((round((q["x"] + m["centerX"]) / W * 100, 1), round((q["y"] + m["centerY"]) / H * 100, 1)))
    small = full if not 0 < fit < .75 else Image.open(io.BytesIO(base64.b64decode(m["canvas"]))).convert("RGBA")
    w = min(small.width, round(1000 * small.width / W)); h = min(small.height, w * 72 // 116)   # about one game screen, round the middle monster
    x, y = (sorted(p[i] for L in mobs.values() for p in L)[sum(map(len, mobs.values())) // 2] / 100 for i in (0, 1))
    x, y = (round(min(max(0, p * s - q / 2), s - q)) for p, s, q in ((x, small.width, w), (y, small.height, h)))
    ImageOps.fit(small.crop((x, y, x + w, y + h)).convert("RGBa"), (116, 72), Image.LANCZOS).convert("RGBA").save(os.path.join(ROOT, "maps", "small", f"{mid}.webp"), "WEBP", quality=70)
    if 0 < fit < .75: os.remove(out)   # Parched Land: maplestory.io draws a cliff in the wrong place; the site shows the minimap
    return mid, fit, at, (W, H), mobs, os.path.exists(out) and os.path.getsize(out)


def main():
    src = open(os.path.join(ROOT, "src", "mapspawns.js"), encoding="utf-8").read()
    names, maps = (json.loads(re.search(r"const %s = (\{.*?\});?\n" % k, src).group(1)) for k in ("MAP_NAMES", "MOB_MAPS"))
    ids = sorted({q[0] for L in maps.values() for q in L if q[0] in names})
    os.makedirs(CACHE, exist_ok=True); os.makedirs(os.path.join(ROOT, "maps", "small"), exist_ok=True)
    with ThreadPoolExecutor(3) as p:
        list(p.map(fetch, ids))
    with ProcessPoolExecutor() as p:
        done = list(p.map(build, ids))
    num = lambda v: f"{v:g}"
    f = os.path.join(ROOT, "src", "spawns.js"); s = open(f, encoding="utf-8").read()
    old = {b.split("=")[0]: dict(q.split(":") for q in b.split("|")[1:]) for b in re.search(r'const MOB_SPAWNS_RAW="([^"]*)"', s)[1].split("#")}
    raw = "#".join(f"{mid}={W},{H}" + "".join(f"|{k}:{v}" for k, v in ({k: ";".join(f"{num(a)},{num(b)}" for a, b in v) for k, v in sorted(mobs.items())} | old.get(mid, {})).items()) for mid, _, _, (W, H), mobs, _ in done)
    open(f, "w", encoding="utf-8").write(re.sub(r'const MOB_SPAWNS_RAW="[^"]*"', lambda _: f'const MOB_SPAWNS_RAW="{raw}"', s, count=1))
    for mid, fit, off, size, mobs, _ in sorted(done, key=lambda q: q[1])[:15]:
        print(f"fit {fit:.2f} {mid} {names[mid][0]} at {off} on {size}")
    print(len(done), "maps,", sum(q[5] for q in done) // 1024 // 1024, "MB")


if __name__ == "__main__":
    main()
