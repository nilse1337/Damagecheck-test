#!/usr/bin/env python3
"""The city of the New Year style (Niels, 29 Dec): New Leaf City at night, from pieces of the game on maplestory.io.
In it one sign of New Leaf City, cars and people at a New Year's party; 3600 wide, so that no screen shows the same twice. On a PC of 1920 px about x 880-1100 and 2500-2720 are seen beside the page.
Run by hand (needs Pillow): python3 scripts/build_nytown.py -> nytown.webp (the skyline; its left and right side fit together, so the page can repeat it) and nyben.webp (Bigger Ben, one minute to twelve)."""
import math, os, random, subprocess
from PIL import Image, ImageDraw, ImageFilter
from build_skies import CACHE, get
from ny_pieces import banner, big, mob, npc, pet, pic
W, H, FLOOR, NIGHT = 3600, 620, 82, (22, 20, 52)   # NIGHT = the sky behind the town: the further away, the more of it
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
T, rnd = "Map/Back/ThemeBack2.img/back/", random.Random(2027)
F = os.path.join(CACHE, "nlc.png")
if not os.path.exists(F): subprocess.run(["curl", "-sSf", "-m", "90", "--retry", "8", "--retry-all-errors", "https://maplestory.io/api/GMS/83/map/600000000/render/plain", "-o", F], check=True)
CITY = Image.open(F).convert("RGBA")

def size(a, s): return a.resize((round(a.width * s), round(a.height * s)), Image.LANCZOS)
def night(a, light, far): r = Image.merge("RGB", [c.point(lambda v, n=n: round(v * light * (1 - far) + n * far)) for c, n in zip(a.convert("RGB").split(), NIGHT)]); r.putalpha(a.getchannel("A")); return r
def lights(a, dx, dy, w, h, share, foot, strength):   # windows with the light on, in rows, only where there is building all around
    d, m = ImageDraw.Draw(a, "RGBA"), a.getchannel("A").load()
    for y in range(12, a.height - foot, dy):
        for x in range(4, a.width - 8, dx):
            if rnd.random() < share and all(m[q] > 250 for q in ((x - 3, y - 8), (x + w + 3, y - 8), (x - 3, y + h), (x + w + 3, y + h))): d.rectangle((x, y, x + w - 1, y + h - 1), (*rnd.choice(((255, 214, 120), (255, 190, 92), (255, 236, 184))), strength))
    return a
im = Image.new("RGBA", (W, H))
def put(a, x, foot):   # over the right side it goes on at the left
    for d in (-W, 0, W):
        if -a.width < x + d < W: l = Image.new("RGBA", im.size); l.paste(a, (x + d, foot - a.height)); im.alpha_composite(l)

ground = H - FLOOR
P = {n: get("GMS/83", T + str(n), True) for n in (0, 1, 2, 3, 4)}
far = lights(night(size(P[1], 1.15), .5, .55), 7, 8, 2, 3, .3, 34, 150)
for k in range(4): put(far, k * 900, ground)
for n, x, s in ((0, -40, .95), (2, 520, .95), (0, 1090, .9), (2, 1660, 1), (0, 2240, .92), (2, 2900, .95)): put(lights(night(size(P[n], s), .46, .3), 9, 11, 3, 4, .24, 52, 190), x, ground)
for n, x, s in ((3, 180, .85), (4, 1290, .85), (3, 1930, .72), (4, 2420, .8), (3, 3080, .85)): put(lights(night(size(P[n], s), .55, .1), 10, 12, 3, 5, .26, 62, 215), x, ground)
# the street: bricks of the town, the second half mirrored; lamps and the town's own sights on it
brick = night(size(CITY.crop((1100, 2325, 3500, 2325 + 2 * FLOOR)), .5), .5, .12); back = brick.transpose(Image.FLIP_LEFT_RIGHT)
for x, a in ((0, brick), (1200, back), (2400, brick.crop((0, 0, 600, FLOOR))), (3000, back.crop((600, 0, 1200, FLOOR)))): im.paste(a, (x, ground))
def sight(k, x, s, light=.8): put(night(size(get("GMS/83", "Map/Obj/ThemeGL.img/Themetown/" + k + "/0", True), s), light, .06), x, ground + 2)
sight("Yetinx/0", 1660, .5); sight("NLCsign/0", 905, .66, .95); sight("SlimeStatue/1", 470, .5); sight("SlimeStatue/1", 3130, .5)
def by(a, x, foot=12, f=.92): put(night(a, f, .02), round(x - a.width / 2), ground + foot)   # x = the middle, foot = how far to the front of the street
hall = "Map/Obj/houseGL.img/house0/basic/0/0"; by(big(pic(hall), .72), 2640, 4, .85); by(big(pic(hall), .72), 330, 4, .85)
for x in (60, 760, 1130, 1500, 2060, 2440, 2850, 3370):
    sight("Streetlight/1", x, .62, 1)
    for dx, dy in ((13, 181), (46, 188), (79, 181)):   # the lamps are on
        glow = Image.new("RGBA", (90, 90)); ImageDraw.Draw(glow).ellipse((30, 30, 60, 60), fill=(255, 206, 110, 200)); im.alpha_composite(glow.filter(ImageFilter.GaussianBlur(11)), (x + dx - 45, ground - dy - 45))
for x in (1360, 2230): by(banner(), x, -150, .95)
CARS = {"taxi": "Map/Obj/thai.img/town/car/0/0", "jeep": "Map/Obj/citySG.img/CBD/artificiality/0/0", "limo": "Map/Obj/citySG.img/CBD/artificiality/1/0"}
def car(k, x, s, riders=(), foot=30, flip=False):   # riders = who has a party on the roof: (picture, dx, dy)
    for a, dx, dy in riders: by(a, x + dx, foot - dy)
    a = big(pic(CARS[k]), s); by(a.transpose(Image.FLIP_LEFT_RIGHT) if flip else a, x, foot, .88)
car("taxi", 1052, .82, ((pet("00", "stand0", 1, h=0), 14, 88),), 52, True)
car("jeep", 2560, .8, ((pet("08", "stand0", 1, h=1), -6, 83), (pet("02", "stand0", 1, h=2), 40, 83), (pet("23", "stand0", 1, True, h=3), 84, 83)))
car("limo", 1330, .62, ((pet("01", "stand0", 1, h=2), -40, 63), (pet("06", "stand0", 1, True, h=0), 20, 63), (pet("21", "stand0", 1, h=3), 80, 63)), 40)
car("limo", 3130, .62, ((pet("07", "stand0", 1, h=1), 0, 63), (pet("13", "stand0", 1, h=4), 70, 63)), 40, True)
car("taxi", 640, .9, ((pet("05", "stand0", 1, h=1), 0, 97),), 34); car("jeep", 2030, .8, ((pet("04", "stand0", 1, h=0), 20, 83),), 30, True); car("taxi", 2880, .9, ((pet("44", "stand0", 1, h=2), 0, 97),), 34, True)
for n, x, foot, f, h in (("9201032", 892, 52, 1, 1), ("9201063", 952, 56, 0, 2), ("9000002", 1160, 48, 0, None), ("9201092", 2700, 40, 0, None), ("9000010", 2660, 54, 0, None), ("9201035", 2760, 46, 0, None), ("9201050", 740, 42, 1, 0), ("9201007", 540, 40, 0, 3), ("9201052", 1880, 46, 0, None), ("9201091", 2330, 44, 0, None),
        ("9201021", 430, 50, 1, None), ("9201011", 240, 44, 0, None), ("9000049", 170, 50, 1, None), ("9201020", 1590, 46, 0, 4), ("9201078", 1700, 52, 1, 1), ("9201003", 2150, 50, 0, 0), ("9201097", 2440, 38, 0, None), ("9201120", 2970, 46, 0, None), ("9201057", 3340, 46, 1, None), ("9201059", 3440, 50, 0, 2), ("9000029", 3530, 46, 0, None)): by(npc(n, 1, bool(f), h=h), x, foot, .95)
d = ImageDraw.Draw(im)   # confetti on the street and in the air
for _ in range(420):
    x, y, k = rnd.randrange(6, W - 16), rnd.choice((rnd.randrange(ground + 4, H - 14), rnd.randrange(ground - 210, ground))), rnd.randrange(4); d.polygon([(x, y), (x + 5, y + 2 * k - 3), (x + 6, y + 3), (x + 1, y + 5)], fill=rnd.choice(("#ff5a5f", "#ffd75e", "#58d68d", "#5cb8ff", "#d58bff")))
im.save(os.path.join(OUT, "nytown.webp"), quality=70, method=6)

ben = CITY.crop((1130, 262, 1545, 2100)); d = ImageDraw.Draw(ben)
for cx, cy, rx, ry in ((88, 637, 31, 45), (283, 634, 49, 44)):   # both clocks lit, their own hands painted out
    d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), "#fff3cf"); d.ellipse((cx - rx * .62, cy - ry * .62, cx + rx * .62, cy + ry * .62), "#fffbe9")
    if cx < 100: ben.paste(ben.crop((88, 560, 141, 720)).transpose(Image.FLIP_LEFT_RIGHT), (35, 560))   # over the yellow arrow on the left clock
    for k in range(12): c, z = math.cos(k * math.pi / 6), math.sin(k * math.pi / 6); d.line((cx + rx * .76 * c, cy + ry * .76 * z, cx + rx * .93 * c, cy + ry * .93 * z), "#5b4a2a", 3)
    d.line((cx, cy, cx - rx * .06, cy - ry * .52), "#120d06", 6); d.line((cx, cy, cx - rx * .11, cy - ry * .88), "#120d06", 4); d.ellipse((cx - 4, cy - 4, cx + 4, cy + 4), "#120d06")   # one minute to twelve
night(size(ben, .57), .82, .06).save(os.path.join(OUT, "nyben.webp"), quality=84, method=6)
