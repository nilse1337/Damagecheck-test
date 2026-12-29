#!/usr/bin/env python3
"""Under the city of the New Year style (Niels, 29 Dec: stones, sewer and so on when the page gets longer; every row its own cute scene; later that day: calm and flat like the game itself, so everybody stands on the floor line and never in front of a wall): from pieces of the game on maplestory.io.
On a PC only the strips beside the page are seen (about x 54-464 and 3134-3544 here on 1920 px), so every scene is at most 410 wide and stands on a place of SLOT.
Run by hand (needs Pillow): python3 scripts/build_nyunder.py -> nyunder.webp. All sides fit together, so the page can repeat it to the right and further down."""
import math, os, random, subprocess
from PIL import Image, ImageDraw, ImageFilter
from build_skies import CACHE, get
from ny_pieces import banner, big, item, mob, npc, pet, pic
W, H, rnd = 3600, 3840, random.Random(7)
SLOT = [259, 875, 1491, 2107, 2723, 3339]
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
def tunnel(y0, y1, f=.27, t=(.9, .95, 1.5)):   # a hole in the bricks: the same wall far away in the dark, the torn edge of the bricks above it
    back = lit(wall.filter(ImageFilter.GaussianBlur(1.6)), f, t); hole = Image.new("RGBA", (W, y1 - y0))
    for y in range(0, y1 - y0, 180): hole.paste(back, (0, y))
    shade = Image.new("L", (1, y1 - y0)); shade.putdata([round(150 * max(0, 1 - y / 130)) for y in range(y1 - y0)]); hole.paste((6, 6, 14, 255), (0, 0), shade.resize(hole.size)); im.paste(hole, (0, y0))
    edge = lit(MAP.crop((90, 1050, 90 + W, 1076)), .8, (1, .95, 1.12)); im.alpha_composite(edge, (0, y0))
def glow(x, y, c, r=70, a=150):
    g = Image.new("RGBA", (r * 4, r * 4)); ImageDraw.Draw(g).ellipse((r * 1.3, r * 1.3, r * 2.7, r * 2.7), fill=(*c, a)); put(g.filter(ImageFilter.GaussianBlur(r * .45)), x - r * 2, y - r * 2)
def stand(k, x, foot, s=1, f=.85): a = lit(size(obj(k), s), f); put(a, x, foot - a.height)

def at(a, x, foot): put(a, round(x - a.width / 2), round(foot - a.height))   # x = the middle
def thing(k, s=1, f=1, flip=False): a = lit(size(obj(k), s), f); return a.transpose(Image.FLIP_LEFT_RIGHT) if flip else a
def garland(y, n=12, sag=46):   # a string of coloured party lights from wall to wall
    w = W // n; l = Image.new("RGBA", (W, 130)); g = Image.new("RGBA", (W, 130)); d, e = ImageDraw.Draw(l), ImageDraw.Draw(g); h = lambda x: 14 + sag * (1 - (2 * (x % w) / w - 1) ** 2)
    d.line([(x, h(x)) for x in range(0, W + 1, 6)], fill="#1b1d2c", width=5)
    for i, x in enumerate(range(w // 12, W, w // 6)):
        c = ("#ff5a5f", "#ffd75e", "#58d68d", "#5cb8ff", "#d58bff")[i % 5]; e.ellipse((x - 20, h(x) - 6, x + 20, h(x) + 34), fill=c); d.rectangle((x - 5, h(x), x + 5, h(x) + 7), fill="#2c2f45"); d.ellipse((x - 9, h(x) + 5, x + 9, h(x) + 28), fill=c, outline="#1b1d2c", width=2); d.ellipse((x - 5, h(x) + 9, x, h(x) + 15), fill="#ffffff")
    g = g.filter(ImageFilter.GaussianBlur(9)); g.putalpha(g.getchannel("A").point(lambda v: v // 2)); put(g, 0, y); put(l, 0, y)
def confetti(x0, y0, x1, y1, n):
    d = ImageDraw.Draw(im)
    for _ in range(n): x, y, k = rnd.randrange(x0, x1) % W, rnd.randrange(y0, y1), rnd.randrange(4); d.polygon([(x, y), (x + 9, y + 3 * k - 4), (x + 11, y + 6), (x + 2, y + 9)], fill=rnd.choice(("#ff5a5f", "#ffd75e", "#58d68d", "#5cb8ff", "#d58bff")))
def fall(mouth, x0, x1, y1, push=0, c=(70, 150, 225)):   # water out of a round mouth (middle x, y, half width, half height): it fills the lower part of the hole, comes over the lip between x0 and x1 and falls down to y1
    cx, cy, rx, ry = mouth; l = Image.new("RGBA", (W, H)); d = ImageDraw.Draw(l); top = cy + ry * .1; n = 34
    d.chord((cx - rx, cy - ry, cx + rx, cy + ry), 6, 174, fill=(*[round(v * .75) for v in c], 255)); d.line((cx - rx * .97, top + 2, cx + rx * .97, top + 2), fill=(225, 245, 255, 255), width=4)
    for i in range(n):
        u = i / (n - 1); x = x0 + (x1 - x0) * u; y0 = cy + ry * (.1 + .85 * (1 - u if push else math.sqrt(max(0, 1 - ((x - cx) / rx) ** 2)))); k = rnd.choice((.62, .8, 1, 1.2, 1.55)) if 0 < i < n - 1 else .55
        pts = [(x + push * (.35 + .65 * u) * math.sqrt(q / 20) + (u - .5) * 10 * q / 20, y0 + (y1 - y0) * (q / 20) ** (1.35 if push else 1)) for q in range(21)]
        d.line(pts, fill=(*[min(255, round(v * k + (40 if k > 1.3 else 0))) for v in c], 238), width=max(5, round((x1 - x0) / n * 2.4)), joint="curve")
    e = pts[-1][0] - (x1 - x0) / 2 - push * .1
    for _ in range(26): x, r = e + rnd.uniform(-.55, .55) * (x1 - x0), rnd.randrange(5, 12); d.ellipse((x - r, y1 - r * .7, x + r, y1 + r * .7), fill=(235, 250, 255, rnd.randrange(150, 235)))
    im.alpha_composite(l)
def pipe(x, y, s=2.6): put(lit(size(obj(SEWER + "1"), s), .8), x, y)   # an empty round pipe in the wall
def rope(x, y, k, foot): d = ImageDraw.Draw(im); d.line((x, y, x, y + 220), fill="#2a1a0e", width=12); d.line((x, y, x, y + 218), fill="#c39a5c", width=7); at(pet(k, "hang"), x, foot)
def fire(x, y): glow(x + 80, y + 60, (255, 150, 50), 80, 130); put(lit(size(obj(SEWER + "0"), 2.2), .85), x, y)
CARD, TOY = "citySG.img/BoatQuay/portStep/", "acc4.img/toyCastle/"

# bricks 1
for n in (1, 3, 5): fire(SLOT[n] - 80, 90)

# the subway: rails on sleepers, the driver waits next to the train
tunnel(300, 900)
for x in range(90, W, 600): put(lit(size(obj(METRO + "0"), 1.25), .7), x, 300); put(lit(size(obj(METRO + "0"), 1.25), .7), x, 424)
garland(318)
d = ImageDraw.Draw(im); RAIL = 812
d.rectangle((0, RAIL + 18, W, 899), fill="#2b2a30")
for _ in range(2600): x, y, r, c = rnd.randrange(W), rnd.randrange(RAIL + 22, 894), rnd.randrange(5, 12), rnd.randrange(52, 104); d.ellipse((x, y, x + r * 1.5, y + r), fill=(c, c - 3, c + 4), outline=(28, 27, 33))
for x in range(0, W, 60): d.rectangle((x + 8, RAIL + 14, x + 44, RAIL + 34), fill="#6b4426", outline="#24150b", width=3); d.line((x + 12, RAIL + 20, x + 40, RAIL + 20), fill="#8d5f38", width=3)
for y, h, c in ((RAIL, 5, "#d3d8e4"), (RAIL + 5, 6, "#7d8494"), (RAIL + 11, 6, "#3a3e4a")): d.rectangle((0, y, W, y + h - 1), fill=c)
for x in (520, 2230): put(lit(obj(METRO + "19"), .95), x, RAIL + 3 - 298)
for x in (215, 2045): at(big(obj(METRO + "2"), 1.15), x, RAIL + 3)
for x in (30, 1905): stand(METRO + "4", x, RAIL + 5, 1, 1)
at(npc("9201057", flip=True), 420, RAIL + 3)

# bricks 2: one monkey on a rope (once in the picture; the cat further down hangs at another distance from the middle, Niels)
rope(400, 900, "21", 1080); pipe(SLOT[5] - 80, 950); pipe(SLOT[2] - 80, 950); fire(SLOT[3] - 80, 960)

# the cats' New Year café
tunnel(1140, 1620, .5, (1.2, .86, .74)); garland(1158)
FLOOR = 1580; d = ImageDraw.Draw(im); d.rectangle((0, FLOOR, W, 1619), fill="#6d4526"); d.rectangle((0, FLOOR, W, FLOOR + 7), fill="#b07a45"); d.line((0, FLOOR + 9, W, FLOOR + 9), fill="#472a15", width=3)
for x in range(0, W, 180): d.line((x, FLOOR + 9, x, 1619), fill="#472a15", width=3)
def cats(x, a, food, k="17"):   # they sit behind the table, the food stands on it
    for i, c in enumerate(a): at(c, x + (i - (len(a) - 1) / 2) * 118, 1516)
    at(big(obj(CARD + k)), x, FLOOR + 2)
    for i, n in enumerate(food): at(big(item(n)), x + (i - (len(food) - 1) / 2) * 62, 1518)
def heart(x, y, r=11): d = ImageDraw.Draw(im); d.polygon([(x - 2 * r, y), (x + 2 * r, y), (x, y + 2.3 * r)], fill="#ff6f91"); d.ellipse((x - 2.1 * r, y - 1.2 * r, x + .1 * r, y + r), fill="#ff6f91"); d.ellipse((x - .1 * r, y - 1.2 * r, x + 2.1 * r, y + r), fill="#ff6f91")
for n, x in enumerate(SLOT):
    glow(x, 1340, (255, 205, 120), 150, 70)
    if n == 0: x += 55; at(pet("58", h=2), 104, FLOOR - 52); at(lit(big(pic("Map/Obj/thai.img/town/acc/3/0"), 1.6), .95), 104, FLOOR + 2)   # a duck in a bucket next to the table (once in the picture)
    if n in (0, 3): cats(x, (pet("00", "rest0", flip=True, h=0), pet("04", "chat", h=1), pet("00", "chat", h=3)), ("2022000", "2020019", "2022002") if n == 0 else ("2020013", "2020017", "2020013")); heart(x - 60, 1388, 9); heart(x + 176, 1416, 8)
    if n in (1, 4): at(big(pic("Item/Install/0301.img/03010116/effect/0"), 1.7), x, FLOOR + 2); at(pet("00", "rise", flip=True, h=2), x - 150, FLOOR + 2); at(pet("04", "jump", h=0), x + 150, FLOOR - 24)
    if n == 5: cats(x, (npc("9000049", flip=True), npc("9000038", h=0), npc("9000047")), ("2020013", "2020020", "2022002")); heart(x + 180, 1396, 9)
    if n == 2: a = big(pic("Item/Install/0301.img/03010012/effect/0"), 2.2); at(a, x - 60, FLOOR + 2); at(pet("04", "rest0", h=2), x - 66, 1534); at(pet("00", "stretch", h=1), x + 120, FLOOR + 2)
for n, x in enumerate((590, 1183, 1799, 2415, 3031, 3599)): at(big(pic("Item/Install/0301.img/03010019/effect/0"), 1.5) if n % 2 else big(pic("Map/Obj/eventGL.img/CakeObj/Cake_Walk/0/0"), .5), x, FLOOR + 2)   # kadomatsu, the New Year's bamboo, and a big cake
for x in (SLOT[0] + 55, SLOT[3], SLOT[5]): at(size(banner(), 1.15), x, 1404)
confetti(0, 1250, W, 1540, 50)

# bricks 3
for n in (0, 3): fire(SLOT[n] - 80, 1690)
for n in (1, 5): pipe(SLOT[n] - 80, 1660)

# the dogs' snowball war: the blue castle against the red one
tunnel(1860, 2370, .42, (.8, .95, 1.5)); garland(1878); SNOW = 2290
def castle(x, hue):
    a, b = obj(TOY + "station/14"), obj(TOY + "station/16"); c = Image.new("RGBA", (a.width + b.width - 6, 183)); c.paste(a, (0, 0)); c.alpha_composite(b, (a.width - 6, 5))
    if hue: r, g, q, al = c.split(); c = Image.merge("RGBA", (g.point(lambda v: min(255, round(v * 1.18))), r.point(lambda v: round(v * .9 + 40)), r.point(lambda v: round(v * .9 + 46)), al))
    at(big(c, 1.12), x, SNOW + 6)
def ball(x, y, r=13): d = ImageDraw.Draw(im); d.ellipse((x - r, y - r, x + r, y + r), fill="#f7fbff", outline="#8fa8cf", width=3)
def dogs(x, s, n): return [pet(n, a, flip=(s > 0), h=k + (n == "06")) for k, a in enumerate(("stand0", "rise", "angry", "jump"))]
RED = [n % 3 == 2 for n in range(6)]; WAR = [n % 3 == 1 for n in range(6)]
for n, x in enumerate(SLOT):
    if not WAR[n]: s = -1 if RED[n] else 1; at(big(obj(TOY + ("artificiality/26" if RED[n] else "artificiality/23")), .85), x - s * 150, SNOW - 116); castle(x - s * 30, RED[n])
snow = Image.new("RGBA", (W, 110)); w = ImageDraw.Draw(snow)
w.rectangle((0, 32, W, 110), fill="#dfeafb"); w.rectangle((0, 32, W, 40), fill="#ffffff")
im.alpha_composite(snow, (0, SNOW - 30))
for n, x in enumerate(SLOT):
    s = -1 if RED[n] else 1   # s = the way they look
    if not WAR[n]:
        D = dogs(x, s, "06" if RED[n] else "01")
        at(D[0], x - s * 30 - 34, SNOW - 198); at(D[1], x + s * 74, SNOW - 118); at(D[2], x + s * 156, SNOW + 5)
        for bx, by in ((112, -250), (176, -200), (196, -120)): ball(x + s * bx, SNOW + by)
        for bx, by in ((-190, -12), (-160, -12), (-175, -36)): ball(x + s * bx, SNOW + by, 15)
    else:
        A, B = dogs(x, 1, "01"), dogs(x, -1, "06"); at(A[3], x - 110, SNOW - 40); at(B[3], x + 110, SNOW - 40); at(A[2], x - 170, SNOW + 5); at(B[2], x + 170, SNOW + 5)
        for bx, by in ((0, -70), (-34, -120), (40, -150), (70, -210), (-80, -230)): ball(x + bx, SNOW + by, 14)

# bricks 4: one cat on a rope (once in the picture)
rope(3350, 2370, "00", 2530); fire(SLOT[0] - 80, 2440); fire(SLOT[3] - 80, 2440); pipe(SLOT[2] - 80, 2410)

# the sewer: the water comes out of the pipes, penguins sail on a boat, a crocodile brings the bunnies across
tunnel(2610, 3120); garland(2628); SEA = 3012
for n, x in enumerate(SLOT):
    a = lit(size(obj(CITY + "3"), 1.05), .75, (.9, 1, .95)); X = x - 110; put(a, X, 2740)
    fall((X + 217, 2777, 14, 30), X + 209, X + 231, SEA + 6, 40, (62, 178, 150))
for n, x in enumerate(SLOT):
    if n % 3 == 0:
        for k, (p, dx) in enumerate((("23", -160), ("23", -72), ("41", 18))): at(pet(p, flip=k == 0, h=k + n), x + dx, SEA - 22)
        at(size(obj("citySG.img/BoatQuay/boat/3"), .5), x - 50, SEA + 20)
    if n % 3 == 2:
        at(pet("05", h=n), x - 64, SEA - 22); at(pet("02", h=n + 1), x + 14, SEA - 14); at(mob("5130103", "stand", 2.4), x - 70, SEA + 26)
    if n % 3 == 1: at(pet("58", h=n), x - 120, SEA + 6); at(big(obj("citySG.img/GhostShip/inside/33"), 1.5), x - 120, SEA + 50); at(big(pic("Item/Install/0301.img/03010007/effect/0"), 2), x + 10, SEA + 30)
water = Image.new("RGBA", (W, 3120 - SEA)); w = ImageDraw.Draw(water)
for y in range(water.height): k = y / water.height; w.line((0, y, W, y), fill=(round(38 - 22 * k), round(126 - 72 * k), round(108 - 52 * k), round(150 + 95 * k)))
w.rectangle((0, 0, W, 4), fill=(160, 236, 200, 255))
for _ in range(230): x, y, n = rnd.randrange(W - 130), rnd.randrange(10, water.height - 14), rnd.randrange(24, 120); w.rectangle((x, y, x + n, y + 2), fill=(130, 215, 180, rnd.randrange(50, 140)))
im.alpha_composite(water, (0, SEA))

# bricks 5
for n in (1, 5): fire(SLOT[n] - 80, 3190)
for n in (0, 3): pipe(SLOT[n] - 80, 3160)

# the store: pandas and pigs fell asleep on the pipes after the party
tunnel(3360, 3780); garland(3378)
for n, x in enumerate(SLOT):
    if n % 3 == 0 or n == 5:
        s = 1.25; at(pet("44" if n == 5 else "08", "rest0", h=n), x - 60, 3786 - 130 * s + 8); at(pet("39" if n == 5 else "07", "stand0", h=n + 1), x + 50, 3786 - 130 * s + 8); at(lit(size(obj(CITY + "2"), s), .8), x - 10, 3786); at(big(pic("Map/Obj/acc4.img/toyCastle/pet/2/0"), 1.7), x + 186, 3786)
    else: stand(CITY + {1: "7", 2: "4", 4: "6"}[n], x - 150, 3786, 1.25, .8); at(mob("1210100", h=n) if n != 2 else mob("1210101", h=n), x + 110, 3786)
size(im.convert("RGB"), .5).save(OUT, quality=60, method=6)
