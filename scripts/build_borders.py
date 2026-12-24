#!/usr/bin/env python3
"""Borders made only of MapleStory's own pictures, from maplestory.io (Niels, 24 Dec): map tiles for the four sides, things from the maps on the
corners and on top. Run by hand (needs Pillow): python3 scripts/build_borders.py [border ...] -> borders/<border>.webp + borders/<border>-top.webp,
and it prints the sizes for FRAME_TOPS in src/frames.js.
<border>.webp is a border-image with slices of 90: corners 90 x 90 (50 outside the block, 40 along it), sides of 180 and 120 long that repeat."""
import io, os, subprocess, sys, tempfile
from PIL import Image
API = "https://maplestory.io/api/wz/img/GMS/83/"
CACHE = os.path.join(tempfile.gettempdir(), "maplestory-io"); os.makedirs(CACHE, exist_ok=True)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "borders"); os.makedirs(OUT, exist_ok=True)

def pic(path):   # "acc1/dryRock/nature/11" = a thing from a map, "tile/dryRock/enH0/0" = ground, "mob/8130100/stand/0" = a monster
    a, *b = path.split("/")
    url = f"Map/Tile/{b[0]}.img/{'/'.join(b[1:])}" if a == "tile" else f"Mob/{b[0]}.img/{'/'.join(b[1:])}" if a == "mob" else f"Map/Obj/{a}.img/{'/'.join(b)}/0"
    f = os.path.join(CACHE, url.replace("/", "_") + ".png")
    if not os.path.exists(f): subprocess.run(["curl", "-sSf", "-m", "60", "--retry", "3", "-A", "damagecheck.it/1.0", API + url, "-o", f], check=True)
    im = Image.open(f).convert("RGBA")
    return im if a == "tile" else im.crop(im.getchannel("A").point(lambda v: 255 * (v > 40)).getbbox())

def size(im, k, flip=False):
    if k != 1: im = im.convert("RGBa").resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS).convert("RGBA")
    return im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im

def put(to, im, x, y): to.alpha_composite(im, (max(0, x), max(0, y)), (max(0, -x), max(0, -y)))   # x, y may lie outside

def pair(tile, part, k, down):   # the two kinds of a tile behind each other (some have only one), as the piece that repeats
    n = 1 if os.path.exists(os.path.join(CACHE, f"{tile}-{part}-one")) else 2; L = []
    for i in range(n):
        try: L.append(size(pic(f"tile/{tile}/{part}/{i}"), k))
        except subprocess.CalledProcessError: open(os.path.join(CACHE, f"{tile}-{part}-one"), "w").close()
    w, h = (max(i.width for i in L), sum(i.height for i in L)) if down else (sum(i.width for i in L), max(i.height for i in L))
    im = Image.new("RGBA", (w, h)); at = 0
    for i in L: put(im, i, 0 if down else at, at if down else 0); at += i.height if down else i.width
    return im.resize((w, 120) if down else (180, h), Image.LANCZOS)

# tile = ground, or [top, sides, bottom]; k = its size; out = how far it sticks out: top, sides, bottom
# a thing: (picture, middle, size, turned round?, lower by). top: middle from the middle of the block; up / low = the upper and lower left corner, middle from the
# block's edge (minus = outside), at most 38 and 50 high, standing on the upper and lower side. The right side is the same, mirrored
BORDERS = {
  "garden": dict(tile="grassySoil", k=.75, out=(18, 14, 12),
    top=[("acc1/grassySoil/artificiality/3", -78, .62), ("acc1/grassySoil/artificiality/3", 78, .62), ("acc1/grassySoil/nature/14", -62, .62), ("acc1/grassySoil/nature/23", 64, .75), ("acc1/grassySoil/nature/10", -98, .5), ("acc1/grassySoil/nature/7", 98, .7), ("acc1/grassySoil/artificiality/8", 0, 1)],
    up=[("acc1/grassySoil/nature/17", 0, .55)], low=[("acc1/grassySoil/artificiality/14", -26, .6), ("acc1/grassySoil/nature/1", -12, .55)]),
  "ellinia": dict(tile=["woodBridge", "darkWood", "darkWood"], k=.75, out=(18, 14, 12),
    top=[("acc1/midForest/nature/7", -72, .26), ("acc1/midForest/nature/7", 72, .26, 1), ("acc2/shineWood/foot/5", -92, .5), ("acc2/shineWood/foot/5", 92, .5, 1), ("houseSW/house2/basic/0", -46, .26), ("houseSW/house4/basic/0", 46, .21), ("houseSW/house6/basic/0", 0, .165), ("acc2/shineWood/foot/3", -22, .4), ("acc2/shineWood/foot/3", 22, .4, 1)],
    up=[("acc2/shineWood/foot/2", -4, .6, 0, 8)], low=[("acc1/midForest/nature/9", -24, .3), ("acc2/shineWood/foot/3", -24, .45, 0, 4)]),
  "perion": dict(tile="dryRock", k=1, out=(16, 14, 14),
    top=[("acc1/dryRock/artificiality/10", -62, .33), ("acc1/dryRock/artificiality/10", 62, .33, 1), ("acc1/dryRock/artificiality/27", 0, .5), ("acc1/dryRock/nature/11", -88, .5), ("acc1/dryRock/nature/11", 88, .5, 1), ("acc1/dryRock/artificiality/18", 0, .85), ("acc1/dryRock/nature/15", -34, .6), ("acc1/dryRock/nature/15", 34, .6, 1)],
    up=[("acc1/dryRock/artificiality/5", -14, .5), ("acc1/dryRock/nature/15", 12, .6)], low=[("acc1/dryRock/artificiality/6", -30, .6), ("acc1/dryRock/nature/11", -24, .6), ("acc1/dryRock/nature/16", -20, .6)]),
  "kerning": dict(tile="rustSubway", k=1, out=(16, 12, 14),
    top=[("houseMC/house2/basic/0", -52, .2), ("houseMC/house4/basic/0", 50, .17), ("acc2/metroCity/artificiality/1", -88, .32), ("acc2/metroCity/artificiality/22", 88, .6), ("houseMC/house1/basic/0", 0, .2), ("acc2/metroCity/artificiality/17", -28, .3), ("acc2/metroCity/artificiality/10", 30, .45)],
    up=[("acc2/metroCity/artificiality/17", 0, .55)], low=[("acc2/metroCity/artificiality/22", -28, .75), ("acc2/metroCity/artificiality/10", -8, .5)]),
  "sleepy": dict(tile="darkGrassySoil", k=.75, out=(18, 14, 12),
    top=[("houseDW/house2/basic/0", -52, .28), ("houseDW/house2/basic/0", 52, .28, 1), ("houseDW/house4/deco/0", -88, .32), ("houseDW/house4/deco/0", 88, .32, 1), ("houseDW/house2/basic/1", 0, .37), ("acc1/darkWood/nature/8", -26, .28), ("acc1/darkWood/nature/8", 26, .28, 1)],
    up=[("houseDW/house4/deco/0", -4, .42)], low=[("acc1/darkWood/nature/14", -26, .32), ("acc1/darkWood/nature/19", -20, .5)]),
  "hollow": dict(tile="darkWood", k=1, out=(18, 14, 14),
    top=[("acc1/darkWood/nature/11", -54, .4), ("acc1/darkWood/nature/11", 54, .4, 1), ("acc1/darkWood/nature/27", -80, .45), ("acc1/darkWood/nature/27", 80, .45, 1), ("acc1/darkWood/nature/20", 0, .8), ("acc1/darkWood/nature/1", -22, .4), ("acc1/darkWood/nature/0", 20, .5), ("acc1/darkWood/nature/10", 0, .5), ("acc1/darkWood/nature/18", -98, .4), ("acc1/darkWood/nature/18", 98, .4, 1)],
    up=[("acc1/darkWood/nature/2", -14, .4), ("acc1/darkWood/nature/19", 10, .5)], low=[("acc1/darkWood/nature/31", -28, .5), ("acc1/darkWood/nature/8", -20, .4)]),
  "sea": dict(tile="sandySeaFloor", k=.8, out=(16, 14, 12),
    top=[("acc5/aquaRoad/acc/40", -72, .6), ("acc5/aquaRoad/acc/47", 72, .6), ("acc5/aquarium/market/13", 0, .34), ("acc5/aquaRoad2/acc/14", 48, .42), ("acc5/aquaRoad2/acc/12", -48, .4), ("acc5/aquaRoad/acc/24", -26, .34), ("acc5/aquaRoad/acc/28", 100, .35), ("acc5/aquaRoad/acc/25", -102, .3)],
    up=[("acc5/aquaRoad/acc/44", -4, .45)], low=[("acc5/aquaRoad2/acc/11", -30, .52), ("acc5/aquaRoad2/acc/20", -20, .4)]),
  "clock": dict(tile=["yellowToyCastle", "greenToyCastle", "yellowToyCastle"], k=.8, out=(14, 16, 12),
    top=[("acc4/toyCastle/pet/11", -56, .75), ("acc4/toyCastle/pet/15", 56, .75), ("acc4/toyCastle/nature/14", -80, .75), ("acc4/toyCastle/nature/10", 80, .75, 1), ("acc4/toyCastle/pet/0", -98, .55), ("acc4/toyCastle/pet/2", 100, .7), ("tower/TimeControlroom/object/0", 0, .22)],
    up=[("acc4/toyCastle/pet/2", -14, .7), ("acc4/toyCastle/nature/7", 14, .55)], low=[("acc4/toyCastle/pet/15", -30, .6), ("acc4/toyCastle/pet/1", -20, .5)]),
  "bat": dict(tile="poisonForest", k=.75, out=(18, 14, 14),
    top=[("dungeon/blueCave/boss/4", -62, .55), ("dungeon/blueCave/boss/4", 62, .55, 1), ("dungeon/darkCave/acc/10", 92, .6), ("dungeon/darkCave/acc/10", -92, .6, 1), ("dungeon/blueCave/acc/1", -40, .5), ("dungeon/blueCave/acc/2", 44, .5), ("mob/8130100/stand/0", 0, .6)],
    up=[("dungeon/blueCave/acc/5", -8, .6)], low=[("dungeon/blueCave/boss/4", -28, .48)]),
  "zakum": dict(tile="moltenRock", k=.7, out=(18, 14, 12),
    top=[("mob/8800000/stand/0", 0, .24), ("dungeon/blueCave/boss/4", -72, .55), ("dungeon/blueCave/boss/4", 72, .55, 1)],
    up=[("dungeon/blueCave/acc/5", -8, .6)], low=[("dungeon/blueCave/boss/4", -28, .48)]),
}
def thing(to, t, x0, y, span=None):   # span = the room there is, left and right of x0: a page has only some 28 pixels beside the block
    p, x, k, flip, low = (*t, 0, 0)[:5]; im = pic(p)
    if span: k = min(k, (span[1] - span[0]) / im.width)
    im = size(im, k, flip); at = x - im.width / 2
    if span: at = min(max(at, span[0]), span[1] - im.width)
    put(to, im, round(x0 + at), y - im.height + low)

def build(name, b):
    W, H, S, O = 360, 300, 90, 50; T = b["tile"] if isinstance(b["tile"], list) else [b["tile"]] * 3; k = b["k"]; t, s, d = b["out"]; I = 4   # I = over the block's edge
    im = Image.new("RGBA", (W, H))
    # the corner pieces end where a pair of tiles ends, so that the repeated sides join up
    def strip(tile, part, thick, down, far):   # far = keep the lower / right part
        r = pair(tile, part, k, down); mid = 120 if down else 180
        full = Image.new("RGBA", (r.width, H) if down else (W, r.height))
        for at in range(S - mid, H if down else W, mid): put(full, r, 0 if down else at, at if down else 0)
        return full.crop((full.width - thick, 0, full.width, H) if far else (0, 0, thick, H)) if down else full.crop((0, full.height - thick, W, full.height) if far else (0, 0, W, thick))
    L, R = strip(T[1], "enV0", s + I, True, False), strip(T[1], "enV1", s + I, True, True)
    put(im, L.crop((0, 0, L.width, H - 2 * O + I)), O - s, O); put(im, R.crop((0, 0, R.width, H - 2 * O + I)), W - O - I, O)
    B, A = strip(T[2], "enH1", d + I, False, True), strip(T[0], "enH0", t + I, False, False)
    e = O - s; put(im, B.crop((e, 0, W - e, B.height)), e, H - O - I); put(im, A.crop((e, 0, W - e, A.height)), e, O - t)
    side = Image.new("RGBA", (S, H))
    for x in b["low"]: thing(side, x, O, H - O + d, (-28, 8))
    for x in b["up"]: thing(side, x, O, O - t + 6, (-28, 40))
    put(im, side, 0, 0); put(im, side.transpose(Image.FLIP_LEFT_RIGHT), W - S, 0)
    im.save(os.path.join(OUT, name + ".webp"), lossless=True, method=6)
    top = Image.new("RGBA", (260, 130))
    for x in b["top"]: thing(top, x, 130, 130)
    x0, y0, x1, _ = top.getbbox(); half = max(130 - x0, x1 - 130); top = top.crop((130 - half, y0, 130 + half, 130))
    top.save(os.path.join(OUT, name + "-top.webp"), lossless=True, method=6)
    print(f'{name}:[{top.width}, {top.height}, {t - 6}],', os.path.getsize(os.path.join(OUT, name + ".webp")), os.path.getsize(os.path.join(OUT, name + "-top.webp")))

for n in sys.argv[1:] or BORDERS: build(n, BORDERS[n])
