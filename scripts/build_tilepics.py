#!/usr/bin/env python3
"""Our own pictures in the window behind the + (icons/<name>.png, used by TILE_PIC in src/page2.html): dmgup (DMG with an arrow up), gear10 (a top with +10), rise (a rising line with an arrow),
mates (three characters), pals (two characters and a heart) and news (a maple leaf in a speech bubble). Characters and leaf come from maplestory.io. usage: python3 scripts/build_tilepics.py"""
import io, json, os, urllib.parse, urllib.request
from PIL import Image, ImageDraw, ImageEnhance

L = {"D": ["######..", "#######.", "##...###", "##....##", "##....##", "##....##", "##...###", "#######.", "######.."],
     "M": ["##....##", "###..###", "########", "########", "##.##.##", "##....##", "##....##", "##....##", "##....##"],
     "G": [".######.", "########", "##....##", "##......", "##..####", "##..####", "##....##", "########", ".######."]}
ARROW = ["......#......", ".....###.....", "....#####....", "...#######...", "..#########..", ".###########.", "....#####....", "....#####....", "....#####....", "....#####....", "....#####...."]
PLUS10 = ["......##..####.", "..#..###.######", "..#...##.##..##", "#####.##.##..##", "..#...##.##..##", "..#...##.######", "......##..####."]
ICONS = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "icons")


def put(im, rows, x0, y0, top, low):   # colour runs from top to low
    for y, r in enumerate(rows):
        t = y / (len(rows) - 1)
        for x, c in enumerate(r):
            if c == "#":
                im.putpixel((x0 + x, y0 + y), tuple(round(a + (b - a) * t) for a, b in zip(top, low)) + (255,))


def outline(im, col):   # like the game's own numbers
    px = im.copy()
    for y in range(32):
        for x in range(32):
            if not px.getpixel((x, y))[3] and any(0 <= x + a < 32 and 0 <= y + b < 32 and px.getpixel((x + a, y + b))[3] for a in (-1, 0, 1) for b in (-1, 0, 1)):
                im.putpixel((x, y), col + (255,))
    return im


im = Image.new("RGBA", (32, 32))
put(im, ARROW, 9, 3, (190, 255, 120), (40, 170, 40))
for i, k in enumerate("DMG"):
    put(im, L[k], 2 + i * 10, 18, (255, 225, 90), (245, 90, 30))
outline(im, (60, 15, 10)).save(os.path.join(ICONS, "dmgup.png"))

im, top, n = Image.new("RGBA", (32, 32)), Image.open(os.path.join(ICONS, "1040048.png")).convert("RGBA"), Image.new("RGBA", (32, 32))   # Red Gold Stealer
im.alpha_composite(top, (0, 32 - top.height))
put(n, PLUS10, 16, 1, (225, 255, 150), (90, 220, 60))
im.alpha_composite(outline(n, (10, 40, 10)))
im.save(os.path.join(ICONS, "gear10.png"))

im = Image.new("RGBA", (32, 32)); d = ImageDraw.Draw(im)   # Your progress
d.line([(3, 3), (3, 28), (29, 28)], fill=(200, 210, 235), width=2)
d.line([(7, 23), (13, 17), (17, 20), (25, 9)], fill=(95, 225, 75), width=3)
d.polygon([(19, 7), (29, 3), (28, 14)], fill=(95, 225, 75))
outline(im, (10, 30, 15)).save(os.path.join(ICONS, "rise.png"))


def web(path):
    r = urllib.request.Request("https://maplestory.io/api/" + path, headers={"User-Agent": "item-icon-builder"})
    return Image.open(io.BytesIO(urllib.request.urlopen(r, timeout=40).read())).convert("RGBA")


def char(*ids):   # skin, head, face, hair, top, bottom
    return web("character/" + ",".join(urllib.parse.quote(json.dumps({"itemId": i, "region": "GMS", "version": "83"}, separators=(",", ":"))) for i in (2000, 12000) + ids) + "/stand1/0?showears=false&resize=1")


def back(c):   # who stands behind is a bit darker
    return ImageEnhance.Brightness(c).enhance(.78)


man, girl, red, blond = char(20000, 30027, 1040021, 1060016), char(21001, 31051, 1041006, 1061008), char(20001, 30021, 1040002, 1060002), char(21000, 31003, 1041002, 1061002)
im = Image.new("RGBA", (88, 80))
im.alpha_composite(back(man), (0, 0)); im.alpha_composite(back(girl), (32, 0)); im.alpha_composite(red, (20, 8))
im.save(os.path.join(ICONS, "mates.png"))

im = Image.new("RGBA", (88, 80)); h = Image.new("RGBA", (32, 32))
im.alpha_composite(red, (0, 8)); im.alpha_composite(blond.transpose(Image.FLIP_LEFT_RIGHT), (30, 11))
put(h, [".##...##.", "####.####", "#########", "#########", ".#######.", "..#####..", "...###...", "....#...."], 2, 2, (255, 120, 140), (225, 30, 60))
h = outline(h, (70, 0, 15)).crop((0, 0, 13, 12)).resize((26, 24), 0)
im.alpha_composite(h, (31, 0)); im.save(os.path.join(ICONS, "pals.png"))

im = Image.new("RGBA", (32, 32)); d = ImageDraw.Draw(im); leaf = web("GMS/83/item/4001126/icon")   # Social
d.rounded_rectangle((1, 1, 30, 25), 6, fill=(250, 250, 255)); d.polygon([(7, 25), (15, 25), (7, 30)], fill=(250, 250, 255))
outline(im, (40, 45, 75)); leaf = leaf.crop((0, 0, leaf.width, 26)).resize((24, 22), Image.LANCZOS)
im.alpha_composite(leaf, (4, 2)); im.save(os.path.join(ICONS, "news.png"))
