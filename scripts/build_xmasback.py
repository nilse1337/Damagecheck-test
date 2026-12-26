#!/usr/bin/env python3
"""Behind the town of the Christmas style: snowy mountains and a forest of Christmas trees (Niels, 26 Dec), from background pieces of the game on maplestory.io.
Run by hand (needs Pillow): python3 scripts/build_xmasback.py -> xmasback.webp. The left and right side fit together, so the page can repeat it."""
import os
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageFilter
from build_skies import get
W, H, NIGHT = 3200, 600, (30, 50, 98)   # NIGHT = the sky above the town: the further away, the more of it
B = "Map/Back/"
NAMES = {"peak": B + "Rien.img/back/5", "ridge": B + "Rien.img/back/4", "wood": B + "snowyLightrock2.img/back/1", "row": B + "Christmas.img/back/9", "trees": B + "Christmas.img/back/6",
    "tree": B + "Christmas.img/back/7"}
with ThreadPoolExecutor(6) as p: P = dict(zip(NAMES, p.map(lambda n: get("GMS/83", n, True), NAMES.values())))

def night(a, light, far):   # darker, and mixed with the sky
    r = Image.merge("RGB", [c.point(lambda v, n=n: round(v * light * (1 - far) + n * far)) for c, n in zip(a.convert("RGB").split(), NIGHT)]); r.putalpha(a.getchannel("A")); return r
def size(a, s): return a.resize((round(a.width * s), round(a.height * s)), Image.LANCZOS)
im = Image.new("RGBA", (W, H))
def put(a, x, foot):   # over the right side it goes on at the left
    for d in (-W, 0, W):
        if -a.width < x + d < W: l = Image.new("RGBA", im.size); l.paste(a, (x + d, foot - a.height)); im.alpha_composite(l)

for n, x in (("peak", 0), ("ridge", W // 2)): put(night(size(P[n], 2), .78, .34), x, 335)
im.paste(night(Image.new("RGBA", (1, 1), "#c6dfe6"), .78, .34).getpixel((0, 0)), (0, 334, W, H))
for k in range(16):   # the forest far away, every other piece mirrored: then the sides fit together
    a = P["wood"].resize((200, 178), Image.LANCZOS); a = a.transpose(Image.FLIP_LEFT_RIGHT) if k % 2 else a
    put(night(a, .5, .5), k * 200, 440)
im.paste((*night(Image.new("RGBA", (1, 1), "#0c3b30"), .5, .5).getpixel((0, 0))[:3], 255), (0, 439, W, H))
for x, n, s in ((-60, "row", .8), (650, "trees", .8), (985, "row", .72), (1625, "tree", 1), (1770, "row", .8), (2480, "trees", .72), (2790, "tree", .85), (2900, "trees", .8)): put(night(size(P[n], s), .62, .3), x, 540)
im.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "xmasback.webp"), quality=82, method=6)
