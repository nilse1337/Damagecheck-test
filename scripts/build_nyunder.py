#!/usr/bin/env python3
"""Under the city of the New Year style (Niels, 29 Dec: stones, sewer and so on when the page gets longer): brick, the subway and the sewers, from pieces of the game on maplestory.io.
Run by hand (needs Pillow): python3 scripts/build_nyunder.py -> nyunder.webp. All sides fit together, so the page can repeat it to the right and further down."""
import os, random, subprocess
from PIL import Image, ImageDraw, ImageFilter
from build_skies import CACHE, get
W, H, rnd = 3600, 2640, random.Random(7)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "nyunder.webp")
F = os.path.join(CACHE, "subway.png")
if not os.path.exists(F): subprocess.run(["curl", "-sSf", "-m", "90", "--retry", "8", "--retry-all-errors", "https://maplestory.io/api/GMS/83/map/103000101/render/plain", "-o", F], check=True)
MAP = Image.open(F).convert("RGBA")
def obj(k): return get("GMS/83", f"Map/Obj/{k}/0", True)
METRO, SEWER, CITY = "dungeon.img/metroSubway/acc/", "acc1.img/woodMarble/artificiality/", "acc2.img/metroCity/artificiality/"
def lit(a, f, t=(1, 1, 1)): r = Image.merge("RGB", [c.point(lambda v, q=q: min(255, round(v * f * q))) for c, q in zip(a.convert("RGB").split(), t)]); r.putalpha(a.getchannel("A")); return r
def size(a, s): return a.resize((round(a.width * s), round(a.height * s)), Image.LANCZOS)

im = Image.new("RGBA", (W, H))
def put(a, x, y):   # over a side it goes on at the other one
    for d in (-W, 0, W):
        if -a.width < x + d < W: l = Image.new("RGBA", (W, a.height)); l.paste(a, (x + d, 0)); im.alpha_composite(l, (0, y))
wall = MAP.crop((90, 870, 90 + W, 1050))   # bricks of 90 x 60 fit onto themselves
brick = lit(wall, .8, (1, .95, 1.12))
for y in range(0, H, 180): im.paste(brick, (0, y), brick)
def tunnel(y0, y1):   # a hole in the bricks: the same wall far away in the dark, the torn edge of the bricks above it
    back = lit(wall, .27, (.9, .95, 1.5)); hole = Image.new("RGBA", (W, y1 - y0))
    for y in range(0, y1 - y0, 180): hole.paste(back, (0, y))
    shade = Image.new("L", (1, y1 - y0)); shade.putdata([round(150 * max(0, 1 - y / 130)) for y in range(y1 - y0)]); hole.paste((6, 6, 14, 255), (0, 0), shade.resize(hole.size)); im.paste(hole, (0, y0))
    edge = lit(MAP.crop((90, 1050, 90 + W, 1076)), .8, (1, .95, 1.12)); im.alpha_composite(edge, (0, y0))
def glow(x, y, c, r=70, a=150):
    g = Image.new("RGBA", (r * 4, r * 4)); ImageDraw.Draw(g).ellipse((r * 1.3, r * 1.3, r * 2.7, r * 2.7), fill=(*c, a)); put(g.filter(ImageFilter.GaussianBlur(r * .45)), x - r * 2, y - r * 2)
def stand(k, x, foot, s=1, f=.85): a = lit(size(obj(k), s), f); put(a, x, foot - a.height)

# in the bricks: barred holes with a fire behind them and pipes that leak
def holes(y, xs):
    for n, x in enumerate(xs):
        if n % 3 == 0: glow(x + 50, y + 40, (255, 150, 50), 60, 120); put(lit(size(obj(SEWER + "0"), 1.5), .78), x, y)
        else: w = size(obj(SEWER + "4"), 1.5); put(lit(w, .9, (.7, 1.05, .95)), x + 24, y + 58); put(lit(size(obj(SEWER + "1"), 1.5), .8), x, y)
holes(110, range(130, W, 390)); holes(985, range(300, W, 450)); holes(1850, range(80, W, 480))

# the subway
tunnel(300, 900)
for x in range(90, W, 600): put(lit(size(obj(METRO + "0"), 1.25), .7), x, 300); put(lit(size(obj(METRO + "0"), 1.25), .7), x, 424)
for x in range(0, W, 600): put(lit(size(obj(METRO + "0"), 1.25).rotate(90, expand=True), .6), x + 150, 520)
d = ImageDraw.Draw(im)
for y, h, c in ((800, 100, "#3d3f49"), (800, 9, "#80838f"), (809, 5, "#1c1d25"), (886, 14, "#1c1d25")): d.rectangle((0, y, W, y + h - 1), fill=c)
for x in range(0, W, 150): d.rectangle((x, 814, x + 5, 885), fill="#2a2b34")
stand(METRO + "19", 250, 806, 1, .85); stand(METRO + "19", 2050, 806, 1, .85); stand(METRO + "2", 1720, 806, 1); stand(METRO + "2", 3500, 806, 1)
for x in (150, 1620, 1965, 3400): stand(METRO + "4", x, 806, 1, 1)
for x in (380, 1010, 1600, 2260, 2800, 3430): glow(x + 14, 350, (255, 226, 150), 110, 110); put(obj(METRO + "13"), x, 334)

# the sewer
tunnel(1260, 1770); d = ImageDraw.Draw(im)
for x in range(-60, W - 60, 600):
    p = size(obj(CITY + "3"), 1.15).transpose(Image.FLIP_LEFT_RIGHT) if (x // 600) % 2 else size(obj(CITY + "3"), 1.15); put(lit(p, .62, (.9, 1, .95)), x + 40, 1370)
    mouth = x + (62 if (x // 600) % 2 else 262); f = size(obj(SEWER + "4"), 1).resize((74, 250)); put(lit(f, .85, (.55, 1.15, .8)), mouth, 1410)
water = Image.new("RGBA", (W, 130)); w = ImageDraw.Draw(water)
for y in range(130): k = y / 130; w.line((0, y, W, y), fill=(round(38 - 22 * k), round(116 - 68 * k), round(98 - 48 * k), 235))
w.rectangle((0, 0, W, 4), fill=(150, 226, 190, 255))
for _ in range(260): x, y, n = rnd.randrange(W - 130), rnd.randrange(10, 105), rnd.randrange(24, 120); w.rectangle((x, y, x + n, y + 2), fill=(120, 205, 170, rnd.randrange(50, 130)))
im.alpha_composite(water, (0, 1640))

# an old store: pipes, blocks, sand and cobwebs
tunnel(2100, 2520)
for k, x, s in (("2", 60, 1.1), ("4", 470, 1.1), ("5", 880, 1.3), ("7", 1240, 1.1), ("2", 1700, 1.1), ("17", 2060, 1.2), ("6", 2330, 1.3), ("4", 2560, 1.1), ("2", 2960, 1.1), ("11", 3300, 1.2), ("8", 3400, 1.2)): stand(CITY + k, x, 2526, s, .62)
for x, k in ((250, "15"), (900, "16"), (1500, "17"), (2150, "15"), (2700, "16"), (3300, "17")): put(lit(size(obj(METRO + k), 1.2), .7), x, 2102)
for x in (460, 1650, 2860): glow(x + 14, 2150, (255, 200, 110), 120, 90); put(obj(METRO + "13"), x, 2134)
size(im.convert("RGB"), .5).save(OUT, quality=74, method=6)
