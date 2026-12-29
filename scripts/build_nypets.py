#!/usr/bin/env python3
"""The animals of the New Year style as loose pictures (Niels, 29 Dec: another place on every visit; only the cats at the Happy New Year tables stay in nyunder.webp). `nyPets` in src/style2.js puts them down by their number here.
Run by hand (needs Pillow): python3 scripts/build_nypets.py -> nypets.webp: a row of cells of 72 x 100 (standing on the bottom, looking to the left), under it cells of 192 x 112 (ropes hang from the top, boats end at the water)."""
import os
from PIL import Image, ImageDraw
from ny_pieces import big, mob, pet, pic
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "nypets.webp")
def cell(w, h, *things):   # twice the size on the page; things = (picture, x from the middle, height of the feet above the bottom)
    c = Image.new("RGBA", (w * 2, h * 2))
    for a, x, up in things:
        X, Y = round(w + x - a.width / 2), round(h * 2 - up - a.height); l = Image.new("RGBA", c.size); l.paste(a, (X, Y)); c.alpha_composite(l)
        assert X >= 0 and Y >= 0 and X + a.width <= w * 2, ("does not fit", X, Y, a.size)
    return c
def rope(k, foot): r = Image.new("RGBA", (12, 220), "#2a1a0e"); r.paste("#c39a5c", (3, 0, 10, 218)); return cell(192, 112, (r, 0, 4), (pet(k, "hang"), 0, 224 - foot))
duck = cell(72, 100, (pet("58", h=2), 0, 54), (big(pic("Map/Obj/thai.img/town/acc/3/0"), 1.6), 0, 0))
SMALL = [duck] + [cell(72, 100, (a, 0, 0)) for a in (   # 0 = the duck in its bucket; 1-12 = anywhere on a floor
    pet("00", "rise", h=2), pet("04", "chat", h=0), pet("00", "stretch", h=1), pet("08", "rest0", h=0), pet("07", h=1), pet("44", "rest0", h=0), pet("39", h=1), pet("02", h=3), pet("05", h=2), pet("13", h=4), mob("1210100", h=3), mob("1210101", h=0),
    pet("01", h=0), pet("01", "rise", h=1), pet("01", "angry", h=2), pet("06", h=1), pet("06", "rise", h=2), pet("06", "angry", h=3))]   # 13-15 the brown dogs, 16-18 the huskies
sea = lambda n: big(pic(f"Map/Obj/citySG.img/{n}/0"), {"BoatQuay/boat/3": .5}.get(n, 1.5))
BIG = [rope("21", 180), rope("00", 160),
    cell(192, 112, (pet("23", flip=True, h=0), -110, 22), (pet("23", h=1), -22, 22), (pet("41", h=2), 68, 22), (sea("BoatQuay/boat/3"), 0, -20)),
    cell(192, 112, (pet("05", h=2), 6, 22), (pet("02", h=3), 84, 14), (mob("5130103", "stand", 2.4), 0, -26)),
    cell(192, 112, (pet("58", h=1), -65, 14), (sea("GhostShip/inside/33"), -65, -62), (big(pic("Item/Install/0301.img/03010007/effect/0")), 65, -30))]
a = Image.new("RGBA", (144 * len(SMALL), 424))
for n, c in enumerate(SMALL): a.paste(c, (n * 144, 0))
for n, c in enumerate(BIG): a.paste(c, (n * 384, 200))
a.resize((a.width // 2, 212), Image.BOX).save(OUT, quality=82, method=6)
