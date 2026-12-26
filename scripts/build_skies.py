#!/usr/bin/env python3
"""What you see behind a border: the background of a map of the game (Niels, 26 Dec: every border the place where its monster lives), put together from the
map's own layers on maplestory.io. Run by hand (needs Pillow): python3 scripts/build_skies.py [border ...] -> borders/<border>-sky.webp, a picture for 1400 x 240 on the page."""
import json, os, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
CACHE = os.path.join(tempfile.gettempdir(), "maplestory-io-back"); os.makedirs(CACHE, exist_ok=True)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "borders")
W, H, SHARP, CLASSIC, LATER = 1400, 240, 1.5, "MCW/3.1", "GMS/233"
# border: map, the spot in the map in the middle of the lower side (x, y), size. skip = layers left out, tile = layers that repeat (the game shows only one screen of them): {layer: how far apart, 0 = side by side and every second one mirrored}, fill = colour behind it all
SKIES = {
    "slime": ("104040000", -770, 210, .24), "orange": ("100020000", 0, 310, .26, {"tile": {3: 0}, "skip": [4]}), "horny": ("010005062", 0, 285, .35, {"r": CLASSIC}),
    "rotten": ("010006161", 100, 300, .27, {"fill": "#2b2c17", "r": CLASSIC, "skip": [1, 3, 5], "tile": {2: 1317, 4: 1317, 9: 1977, 10: 1977, 11: 1977}}), "zombie": ("010005066", 0, 265, .35, {"r": CLASSIC}),
    "bat": ("105090900", 0, 120, .38), "zakum": ("211042300", 0, -90, .3, {"fill": "#40120a"}), "pinkbean": ("270050000", 1180, -10, .22, {"skip": [0], "tile": {1: 0}, "fill": "#1c0a3c"}),
    "lith": ("104000000", 0, 150, .35, {"skip": [0, 16, 17], "fill": "#1f4f9b"}), "garden": ("100000000", 1450, 170, .24, {"tile": {4: 0}, "skip": [5, 6, 7]}), "ellinia": ("101000000", 0, 100, .32),
    "perion": ("102000000", -150, 430, .24, {"tile": {1: 0, **{n: 2400 for n in (3, 5, 6, 8, 10, 12, 14, 16)}}}), "kerning": ("103000000", 0, 100, .32, {"fill": "#f3b9a6"}), "sleepy": ("105040300", 0, 170, .45), "hollow": ("010006010", 300, 290, .28, {"r": CLASSIC, "skip": [7, 8], "tile": {3: 1960, 4: 1960, 5: 1960, 6: 1960, 9: 2940, 10: 2940, 11: 2940}}),
    "sea": ("230010000", -1000, 330, .2, {"skip": [48, 49, 50, 51, 52, 53]}), "clock": ("220000000", -900, 150, .25, {"fill": "#3450d2", "skip": [14]}), "xmas": ("209000000", -855, 150, .27, {"fill": "#04000c"}), "tiger": ("222010000", -1150, 190, .25), "cherry": ("800000000", -900, 130, .22, {"skip": [6, 7, 8]}),
    "bronze": ("222000000", 0, 310, .27), "silver": ("200000000", -1300, 160, .22), "gold": ("260010000", 0, 250, .3), "diamond": ("211060000", 0, 60, .28, {"r": LATER}),
    "garnet": ("260020500", -1140, 240, .28), "amethyst": ("450003000", -1200, 80, .25, {"r": LATER}), "aqua": ("101050000", 0, -20, .22, {"r": LATER, "skip": [0, *range(7, 20), *range(39, 46)], "tile": {n: 1560 for n in range(28, 39)}}), "emerald": ("300010000", 0, 90, .3),
    "opal": ("450002000", 0, 170, .25, {"fill": "#b6c3fa", "r": LATER}), "sapphire": ("230000000", 0, 440, .25), "topaz": ("211041600", 0, 200, .35), "brilliant": ("140000000", 0, 70, .27), "black": ("261000000", -950, 180, .2, {"skip": [0, 3], "fill": "#04040a"})}

# things on the ground beside the clock (Niels, 26 Dec): picture, middle (0 = the clock), size, how high (two planes in the sky). The feet stand on the border
TOYS = {"clock": [(f"Mob/{m}/0" if m[0].isdigit() else f"Map/Obj/acc4.img/toyCastle/{m}/0", *q) for m, *q in (
    ("artificiality/18", -640, .3), ("3230400.img/stand", -575, .8), ("pet/3", -520, .7), ("nature/17", -455, .75), ("3000005.img/stand", -405, .8), ("pet/7", -310, .5), ("4230113.img/stand", -205, .8), ("nature/3", -150, .7),
    ("3230400.img/stand", 150, .8), ("pet/5", 225, .62), ("3230305.img/stand", 320, .62), ("nature/18", 380, .6), ("pet/6", 440, .55), ("4230111.img/stand", 520, .75), ("artificiality/19", 575, .27), ("pet/1", 612, .7), ("3000005.img/stand", 655, .8),
    ("3230304.img/fly", 255, .6, 88), ("3230303.img/fly", -240, .6, 92))]}
# what swims in Aqua Road's sea: 6 pictures next to each other, one kind below the other
FISH = ["Mob/2230109.img/fly", "Mob/2230107.img/fly", "Mob/3230104.img/fly", "Mob/2230106.img/move", "Map/Obj/acc5.img/aquarium/foot/21", "Map/Obj/acc5.img/aquaRoad/fish/12", "Map/Obj/acc5.img/aquaRoad/fish/19"]

def get(region, path, img=False):   # {} or None: the map has nothing there
    f = os.path.join(CACHE, f"{region}/{path}".replace("/", "_") + (".png" if img else ".json"))
    if not os.path.exists(f): subprocess.run(["curl", "-sSf", "-m", "60", "--retry", "3", f"https://maplestory.io/api/wz/{'img/' if img else ''}{region}/{path}", "-o", f], stderr=subprocess.DEVNULL)
    if not os.path.exists(f): return None if img else {}
    return Image.open(f).convert("RGBA") if img else json.load(open(f))

def layers(m, r):
    path = f"Map/Map/Map{m[0]}/{m}.img/back"; ids = sorted(get(r, path)["children"], key=int); keys = "bS no ani x y type cx front f a".split()
    with ThreadPoolExecutor(16) as p: v = list(p.map(lambda q: get(r, f"{path}/{q[0]}/{q[1]}").get("value"), [(i, k) for i in ids for k in keys]))
    return [dict(zip(keys, v[i * len(keys):])) for i in range(len(ids))]

def picture(l, r):   # and its zero point
    if not l["bS"]: return None
    path = f"Map/Back/{l['bS']}.img/" + (f"ani/{l['no']}/0" if l["ani"] else f"back/{l['no']}"); im = get(r, path, True)
    if not im: return None
    if im.width < 3 and "_outlink" in get(r, path)["children"]: im = get(r, get(r, path + "/_outlink")["value"], True)   # Classic World keeps some pictures elsewhere
    o = get(r, path + "/origin")["value"]; x = o["x"]
    if l["f"]: im = im.transpose(Image.FLIP_LEFT_RIGHT); x = im.width - x
    if l["a"] not in (None, 255): im.putalpha(im.getchannel("A").point(lambda v: v * l["a"] // 255))
    return im, x, o["y"]

def sky(m, x0, y0, size, o={}):
    r = o.get("r", "GMS/83"); w, h = round(W / size), round(H / size); im = Image.new("RGBA", (w, h), o.get("fill", (0, 0, 0, 0))); L = layers(m, r)
    with ThreadPoolExecutor(12) as p: P = list(p.map(lambda l: picture(l, r) if not l["front"] else None, L))
    for n, (l, q) in enumerate(zip(L, P)):
        if not q or n in o.get("skip", ()): continue
        a, ox, oy = q; t = l["type"] or 0; x, y = l["x"] - ox - x0 + w // 2, l["y"] - oy - y0 + h; again = o.get("tile", {}).get(n); cx, mirror = again or l["cx"] or a.width, again == 0
        xs = range(x - (x + a.width) // cx * cx - cx, w, cx) if again is not None or t in (1, 3, 4, 6, 7) else [x]
        ys = range(y - (y + a.height) // a.height * a.height - a.height, h, a.height) if t in (2, 3, 5, 6, 7) else [y]
        for i in xs:
            b = a.transpose(Image.FLIP_LEFT_RIGHT) if mirror and (i - x) // cx % 2 else a
            for j in ys:
                if -a.width < i < w and -a.height < j < h: im.alpha_composite(b, (max(0, i), max(0, j)), (max(0, -i), max(0, -j)))
    return im

def fish():
    w, h, r = 112, 72, "GMS/83"; im = Image.new("RGBA", (6 * w, len(FISH) * h))
    for y, f in enumerate(FISH):
        n = len([k for k in get(r, f)["children"] if k.isdigit()]); F = []
        for i in range(6): p = f"{f}/{i if n > 5 else (0, 1, 2, 3, 2, 1)[i]}"; o = get(r, p + "/origin")["value"]; F.append((get(r, p, True), -o["x"], -o["y"]))
        x0, y0, x1, y1 = min(q[1] for q in F), min(q[2] for q in F), max(q[1] + q[0].width for q in F), max(q[2] + q[0].height for q in F)
        for i, (a, ax, ay) in enumerate(F): im.alpha_composite(a, (i * w + (w - x1 + x0) // 2 + ax - x0, y * h + (h - y1 + y0) // 2 + ay - y0))
    im.save(os.path.join(OUT, "sea-fish.webp"), lossless=True, method=6)
    get(r, "Map/Obj/acc5.img/aquaRoad/waterdrop/1/0", True).crop((3, 11, 14, 22)).save(os.path.join(OUT, "sea-bubble.webp"), lossless=True, method=6)

if __name__ == "__main__":
    for k in sys.argv[1:] or [*SKIES, "fish"]:
        if k == "fish": fish(); continue
        im = sky(*SKIES[k]); holes = im.getchannel("A").histogram(); im = im.resize((round(W * SHARP), round(H * SHARP)), Image.LANCZOS)
        for p, x, z, *up in TOYS.get(k, ()):
            a = get("GMS/83", p, True); a = a.resize((round(a.width * z * SHARP), round(a.height * z * SHARP)), Image.LANCZOS); im.alpha_composite(a, (round((W / 2 + x) * SHARP - a.width / 2), im.height - a.height - round((up or [2])[0] * SHARP)))
        im.convert("RGB").save(os.path.join(OUT, k + "-sky.webp"), quality=80, method=6); print(k, "see-through:", sum(holes[:255]))
