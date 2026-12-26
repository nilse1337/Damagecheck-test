#!/usr/bin/env python3
"""Borders made only of MapleStory's own pictures, from maplestory.io (Niels, 24 Dec): map tiles for the four sides, things from the maps on the
corners and on top. Run by hand (needs Pillow): python3 scripts/build_borders.py [border ...] -> borders/<border>.webp + borders/<border>-top.webp,
and it prints the numbers for img in src/frames.js.
<border>.webp is a border-image with slices of 90: corners 90 x 90 (50 outside the block, 40 along it), sides of 180 and 120 long that repeat."""
import io, os, subprocess, sys, tempfile
from PIL import Image, ImageChops, ImageDraw, ImageFilter
API = "https://maplestory.io/api/wz/img/GMS/83/"
CACHE = os.path.join(tempfile.gettempdir(), "maplestory-io"); os.makedirs(CACHE, exist_ok=True)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "borders"); os.makedirs(OUT, exist_ok=True)

# a part of a monster: the rest of it is left out along its own lines. Zakum's jaw comes from two of his poses, one with the mouth open and one with the chin in sight
def part(name):
    def cut(im, box, *shapes):
        m = Image.new("L", im.size); d = ImageDraw.Draw(m); [d.polygon(q, 255) if len(q) > 4 else d.ellipse(q, 255) for q in shapes]
        im = im.copy(); im.putalpha(ImageChops.multiply(im.getchannel("A"), m)); return im.crop(box)
    if name == "zakum-head":
        im = pic("mob/8800000/attack3/6", True)
        return cut(im, (0, 0, 385, 211), [(0, 0), (385, 0), (385, 150), (278, 163), (262, 180), (225, 191), (150, 190), (0, 190)], (139, 185, 159, 209), (171, 186, 191, 210), (203, 184, 224, 208))
    if name == "zakum-jaw":
        up, low = pic("mob/8800000/hit1/0", True), pic("mob/8800000/stand/0", True); dx, dy = JAW; y0 = 209
        im = Image.new("RGBA", (142, 58)); put(im, low.crop((114 - dx, 235 - dy, 254 - dx, 262 - dy)), 0, 31)
        m = up.crop((114, 204, 256, 241)); g = m.convert("L").point(lambda v: 255 * (v > 62)).filter(ImageFilter.MaxFilter(3))
        t = Image.new("L", m.size); d = ImageDraw.Draw(t); [d.ellipse(q, 255) for q in ((0, 4, 30, 37), (39, 15, 60, 37), (72, 14, 93, 37), (108, 2, 139, 37))]; d.rectangle((4, 35, 138, 36), 255)
        im.paste(m, (0, 0), ImageChops.multiply(ImageChops.multiply(g, t), m.getchannel("A")))
        g = Image.new("L", im.size); ImageDraw.Draw(g).rounded_rectangle((0, -30, 141, 57), 16, 255); im.putalpha(ImageChops.multiply(im.getchannel("A"), g)); return im
    if name == "arch":   # the map has the left half
        im = pic("dungeon/blueCave/set2/1"); w = 171; im = im.crop((0, 0, w, im.height)); full = Image.new("RGBA", (2 * w, im.height)); put(full, im, 0, 0); put(full, im.transpose(Image.FLIP_LEFT_RIGHT), w, 0); return full
    if name == "ninja-castle":   # its upper floors; the rest is behind the roof you sit on
        im = pic("map/800040100").crop((1130, 0, 2410, 545)); m = Image.new("L", im.size)
        ImageDraw.Draw(m).polygon([(0, 0), (1275, 0), (1275, 322), (1234, 325), (1234, 435), (1279, 435), (1279, 490), (1250, 492), (1250, 545), (87, 545), (87, 345), (25, 330)], 255); im.putalpha(ImageChops.multiply(im.getchannel("A"), m)); return im
    if name.startswith("horntail"):   # all his parts put together the way the game does: every part has its own zero point. The block stands in front of his belly
        im = Image.new("RGBA", (860, 640))
        for i, x, y in (7, 287, 363), (9, -21, 144), (8, 257, 183), (5, 210, 321), (6, 0, 321), (2, 243, 505), (4, 10, 505), (3, 81, 628): put(im, pic(f"mob/881000{i}/stand/0", True), 430 - x, 628 - y)
        return im.crop((140, 0, 720, 458)) if name == "horntail-up" else im.crop((0, 528, 860, 638))
    if name == "toy-bridge": return pic("acc4/toyCastle/station/2").crop((0, 0, 1064, 160))   # without the loose end of its rail
    if name == "bean-head": return pic("mob/8820001/stand/0", True).crop((9, 0, 72, 48))
JAW = (-1, 29)   # how much lower the open jaw hangs

def pic(path, whole=False):   # "acc1/dryRock/nature/11" = a thing from a map, "tile/dryRock/enH0/0" = ground, "mob/8130100/stand/0" = a monster
    a, *b = path.split("/")
    if a == "part": return part(b[0])
    if a == "item": url, api = f"item/{b[0]}/iconRaw", "https://maplestory.io/api/GMS/83/"
    elif a == "pet": api, url = API, f"Item/Pet/{b[0]}.img/stand0/0"
    elif a == "mcw": url, api = f"mob/{b[0]}/icon", "https://maplestory.io/api/MCW/3.1/"   # Classic World's own monsters
    elif a == "back": url = f"Map/Back/{b[0]}.img/{'/'.join(b[1:])}"; api = API
    elif a == "map": url, api = f"map/{b[0]}/render", "https://maplestory.io/api/GMS/233/"   # a whole map
    elif a == "new": url, api = f"Map/{b[0]}/{b[1]}.img/{'/'.join(b[2:])}", "https://maplestory.io/api/wz/img/GMS/233/"   # later maps (Zipangu's Sakura Castle)
    else: api, url = API, f"Map/Tile/{b[0]}.img/{'/'.join(b[1:])}" if a == "tile" else f"Mob/{b[0]}.img/{'/'.join(b[1:])}" if a == "mob" else f"Map/Obj/{a}.img/{'/'.join(b)}/0"
    f = os.path.join(CACHE, url.replace("/", "_") + ".png")
    if not os.path.exists(f): subprocess.run(["curl", "-sSf", "-m", "60", "--retry", "3", api + url, "-o", f], check=True)
    im = Image.open(f).convert("RGBA")
    return im if a == "tile" or whole else im.crop(im.getchannel("A").point(lambda v: 255 * (v > 40)).getbbox())

def size(im, k, flip=False):
    if k != 1: im = im.convert("RGBa").resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.NEAREST if k in (2, 3) else Image.LANCZOS).convert("RGBA")
    return im.transpose(Image.FLIP_LEFT_RIGHT) if flip else im

def put(to, im, x, y): to.alpha_composite(im, (max(0, x), max(0, y)), (max(0, -x), max(0, -y)))   # x, y may lie outside

def tile(t, part, k):   # the kinds of a tile (some have only one), at their own proportions
    L = []
    for i in range(2):
        none = os.path.join(CACHE, f"{t}-{part}-{i}-none")
        if os.path.exists(none): break
        try: L.append(size(pic(f"tile/{t}/{part}/{i}"), k))
        except subprocess.CalledProcessError: open(none, "w").close(); break
    return L

# tile = ground, or [top, sides, bottom]; k = its size; out = how far it sticks out: top, sides, bottom
# a thing: (picture, middle, size, turned round?, lower by). top: middle from the middle of the block; up / low = the upper and lower left corner, middle from the
# block's edge (minus = outside; up stays within UP), at most 38 and 50 high, standing on the upper and lower side. The right side is the same, mirrored
BORDERS = {
  "garden": dict(tile="grassySoil", k=.75, out=(18, 14, 12),
    top=[("acc1/grassySoil/artificiality/3", -88, .5), ("acc1/grassySoil/artificiality/3", 96, .5), ("acc1/grassySoil/artificiality/32", 0, .27), ("acc1/grassySoil/nature/14", -92, .42), ("acc1/grassySoil/nature/23", 104, .7), ("acc1/grassySoil/nature/10", -62, .4), ("acc1/grassySoil/nature/7", 84, .6)],
    up=[("acc1/grassySoil/nature/17", 0, .55)], low=[("acc1/grassySoil/artificiality/14", -26, .6), ("acc1/grassySoil/nature/1", -12, .55)]),
  "ellinia": dict(tile=["woodBridge", "darkWood", "darkWood"], k=.75, out=(18, 14, 12),
    top=[("acc1/midForest/nature/7", -72, .26), ("acc1/midForest/nature/7", 72, .26, 1), ("acc2/shineWood/foot/5", -92, .5), ("acc2/shineWood/foot/5", 92, .5, 1), ("houseSW/house2/basic/0", -46, .26), ("houseSW/house4/basic/0", 46, .21), ("houseSW/house6/basic/0", 0, .165), ("acc2/shineWood/foot/3", -22, .4), ("acc2/shineWood/foot/3", 22, .4, 1)],
    up=[("acc2/shineWood/foot/2", -4, .6, 0, 8)], low=[("acc1/midForest/nature/9", -24, .3), ("acc2/shineWood/foot/3", -24, .45, 0, 4)]),
  "perion": dict(tile="dryRock", k=1, out=(16, 14, 19),
    top=[("acc1/dryRock/artificiality/10", -62, .33), ("acc1/dryRock/artificiality/10", 62, .33, 1), ("acc1/dryRock/artificiality/27", 0, .5), ("acc1/dryRock/nature/11", -88, .5), ("acc1/dryRock/nature/11", 88, .5, 1), ("acc1/dryRock/artificiality/19", 0, .85, 0, -4), ("acc1/dryRock/nature/15", -34, .6), ("acc1/dryRock/nature/15", 34, .6, 1)],
    up=[("acc1/dryRock/artificiality/5", -8, .5)], low=[("acc1/dryRock/artificiality/6", -30, .6), ("acc1/dryRock/nature/11", -24, .6), ("acc1/dryRock/nature/16", -20, .6)]),
  "kerning": dict(tile="rustSubway", k=1, out=(16, 12, 14),
    top=[("houseMC/house2/basic/0", -52, .2), ("houseMC/house4/basic/0", 50, .17), ("acc2/metroCity/artificiality/1", -88, .32), ("acc2/metroCity/artificiality/22", 88, .6), ("houseMC/house1/basic/0", 0, .2), ("acc2/metroCity/artificiality/17", -28, .3), ("acc2/metroCity/artificiality/10", 30, .45)],
    up=[("acc2/metroCity/artificiality/17", 0, .55)], low=[("acc2/metroCity/artificiality/22", -28, .75), ("acc2/metroCity/artificiality/10", -8, .5)]),
  "sleepy": dict(tile="darkGrassySoil", k=.75, out=(18, 14, 12),
    top=[("houseDW/house4/basic/0", -66, .17), ("houseDW/house4/deco/1", -66, .3, 0, -26), ("houseDW/house3/basic/0", 66, .22), ("houseDW/house3/basic/1", 66, .24, 0, -34), ("houseDW/house2/basic/0", 0, .24), ("houseDW/house2/basic/1", -6, .27, 0, -58), ("houseDW/house4/deco/0", 112, .28), ("houseDW/house4/deco/0", -118, .28, 1), ("acc1/darkWood/nature/8", -32, .22), ("acc1/darkWood/nature/8", 34, .22, 1)],
    up=[("houseDW/house4/deco/0", -4, .42)], low=[("acc1/darkWood/nature/14", -26, .32), ("acc1/darkWood/nature/19", -20, .5)]),
  "hollow": dict(tile="darkWood", k=1, out=(18, 14, 14),
    top=[("acc1/darkWood/nature/11", -54, .4), ("acc1/darkWood/nature/11", 54, .4, 1), ("acc1/darkWood/nature/27", -80, .45), ("acc1/darkWood/nature/27", 80, .45, 1), ("acc1/darkWood/nature/20", 0, .8), ("acc1/darkWood/nature/1", -22, .4), ("acc1/darkWood/nature/0", 20, .5), ("acc1/darkWood/nature/10", 0, .5), ("acc1/darkWood/nature/18", -98, .4), ("acc1/darkWood/nature/18", 98, .4, 1)],
    up=[("acc1/darkWood/nature/2", -8, .4)], low=[("acc1/darkWood/nature/31", -28, .5), ("acc1/darkWood/nature/8", -20, .4)]),
  "sea": dict(tile="sandySeaFloor", k=.8, out=(16, 16, 17),
    top=[("acc5/aquaRoad/acc/40", -72, .6), ("acc5/aquaRoad/acc/47", 72, .6), ("acc5/aquarium/market/13", 0, .34), ("acc5/aquaRoad2/acc/14", 48, .42), ("acc5/aquaRoad2/acc/12", -48, .4), ("acc5/aquaRoad/acc/24", -26, .34), ("acc5/aquaRoad/acc/28", 100, .35), ("acc5/aquaRoad/acc/25", -102, .3)],
    up=[("acc5/aquaRoad/acc/44", -4, .45)], low=[("acc5/aquaRoad2/acc/11", -30, .52), ("acc5/aquaRoad2/acc/20", -20, .4)]),
  "sakura": dict(castle=1, out=(22, 16, 18), deep=0, wide=380,   # the new Ninja Castle: you sit on its roof, behind the red fence of the Mushroom Shrine
    top=[("new/Obj/TD_sakuraCastle/crowField/nature/3/0", -112, 0.25), ("new/Obj/TD_sakuraCastle/crowField/nature/3/0", 112, 0.25, 1), ("part/ninja-castle", 0, .235), ("new/Obj/TD_sakuraCastle/crowField/nature/3/0", -140, 0.17), ("new/Obj/TD_sakuraCastle/crowField/nature/3/0", 140, 0.17, 1), ("new/Obj/TD_sakuraCastle/crowField/nature/1/0", -116, 0.24), ("new/Obj/TD_sakuraCastle/crowField/nature/1/0", 116, 0.24, 1)], up=[], low=[]),
  "clock": dict(tile=["yellowToyCastle", "greenToyCastle", "yellowToyCastle"], k=.8, out=(14, 16, 12),
    top=[("acc4/toyCastle/pet/11", -56, .75), ("acc4/toyCastle/pet/15", 56, .75), ("acc4/toyCastle/nature/14", -80, .75), ("acc4/toyCastle/nature/10", 80, .75, 1), ("acc4/toyCastle/pet/0", -98, .55), ("acc4/toyCastle/pet/2", 100, .7), ("tower/TimeControlroom/object/0", 0, .22)],
    up=[("acc4/toyCastle/pet/2", -8, .7)], low=[("acc4/toyCastle/pet/15", -30, .6), ("acc4/toyCastle/pet/1", -20, .5)], wide=360, drop=-1,
    base=[("part/toy-bridge", 0, .32)]),
  "bat": dict(columns="dungeon/blueCave/set2/", out=(20, 20, 20), deep=1,   # the ruins of his temple: pillars all round, he stands in the arch
    top=[("part/arch", 0, .298), ("dungeon/blueCave/set2/2", -104, .3), ("dungeon/blueCave/set2/2", 104, .3, 1), ("dungeon/blueCave/boss/5", -72, .55), ("dungeon/blueCave/boss/5", 72, .55, 1), ("mob/8130100/stand/0", 0, .55)],
    up=[("dungeon/blueCave/boss/5", -4, .45)], low=[]),
  "zakum": dict(tile="moltenRock", k=.7, out=(18, 14, 12), lift=-1, drop=1,
    top=[("dungeon/blueCave/boss/4", -92, .55, 0, -12), ("dungeon/blueCave/boss/4", 92, .55, 1, -12), ("part/zakum-head", 0, .62)], base=[("part/zakum-jaw", -23, .62)],
    up=[("dungeon/blueCave/acc/5", -8, .6)], low=[("dungeon/blueCave/boss/4", -28, .48)]),
  # Horntail in his own cave (Niels): heads above the block, feet and tail below it. backdrop() makes the cave behind it
  "horntail": dict(tile="woodCave", k=.55, out=(18, 14, 14), behind=14, wide=400, tall=190, backdrop=1,
    top=[("back/woodCave/back/22", -128, .3), ("back/woodCave/back/22", 128, .3, 1), ("part/horntail-up", 0, .4)], base=[("part/horntail-low", 0, .4)],
    up=[], low=[]),
  "pinkbean": dict(tile="darkpurpleToyCastle", k=.8, out=(14, 16, 12),
    top=[("acc4/toyCastle/pet/15", -92, .75), ("acc4/toyCastle/pet/15", 92, .75), ("acc4/toyCastle/nature/14", -116, .7), ("acc4/toyCastle/nature/14", 116, .7, 1), ("part/bean-head", 0, 2)],
    up=[("acc4/toyCastle/nature/14", -8, .7)], low=[("acc4/toyCastle/pet/15", -28, .6)]),
  "lith": dict(tile="whiteMarble", k=1, out=(15, 14, 14),
    top=[("acc2/vicportTown/nature/3", -92, .32), ("acc2/vicportTown/nature/4", 96, .32), ("houseVPT/house4/basic/0", -52, .2), ("houseVPT/house5/basic/0", 56, .2), ("houseVPT/house6/basic/0", 0, .25), ("acc2/vicportTown/artificiality/5", -112, .3), ("acc2/vicportTown/artificiality/2", 112, .5), ("acc2/vicportTown/nature/13", -40, .4), ("acc2/vicportTown/nature/13", 44, .4, 1)],
    up=[("acc2/vicportTown/artificiality/2", -6, .7)], low=[("acc2/vicportTown/artificiality/5", -26, .36)]),
  "xmas": dict(tile="christmas", k=.8, out=(18, 14, 14), behind=1,   # Niels: nothing over the block
    top=[("acc3/christmas/natuer/10", -58, .42), ("acc3/christmas/natuer/8", 58, .42), ("Christmas/HappyVillage/house5/0", 0, .25), ("acc3/christmas/acc/0", -92, .36, 1), ("acc3/christmas/acc/10", 104, .3), ("Christmas/Field/ani/4", -56, .8), ("Christmas/Field/ani/6", 62, .8)],
    up=[("acc3/christmas/acc/0", -8, .22)], low=[("acc3/christmas/acc/0", -26, .22)]),
  # the tigers of Korean Folk Town in their own Tiger Forest
  "tiger": dict(tile="folkvillige", k=.75, out=(18, 14, 14),
    top=[("acc6/folkvillige/nature/0", -60, .5), ("acc6/folkvillige/nature/0", 60, .5, 1), ("acc6/folkvillige/nature/7", -26, .4), ("acc6/folkvillige/nature/7", 26, .4, 1), ("mob/5100003/stand/0", -92, 1, 1), ("mob/5100003/stand/0", 92, 1), ("mob/5100005/stand/0", 0, 1.25)],
    up=[("pet/5000066", 2, .75)], low=[("acc6/folkvillige/nature/14", -24, .45)]),
  # monsters: the big one is twice its own size, pixel for pixel. Rotten Mushroom only exists in Classic World
  "slime": dict(tile="omegaSectorTown", k=.75, out=(18, 14, 18),
    top=[("acc1/grassySoil/nature/1", -112, .6), ("acc1/grassySoil/nature/1", 112, .6, 1), ("acc1/grassySoil/nature/10", -44, .5), ("acc1/grassySoil/nature/10", 44, .5, 1), ("mob/0210100/stand/0", -74, 1), ("mob/0210100/stand/0", 74, 1, 1), ("mob/0210100/stand/0", 0, 2)],
    up=[("mob/0210100/stand/0", 0, .55)], low=[("acc1/grassySoil/nature/10", -24, .45)]),
  "orange": dict(tile="WeddingGL", k=.75, out=(18, 14, 12),
    top=[("acc1/grassySoil/nature/17", -106, .45), ("acc1/grassySoil/nature/17", 106, .45, 1), ("acc1/grassySoil/nature/4", -44, .7), ("acc1/grassySoil/nature/4", 46, .7, 1), ("mob/1210102/stand/0", -74, 1), ("mob/1210102/stand/0", 74, 1, 1), ("mob/1210102/stand/0", 0, 2)],
    up=[("mob/1210102/stand/0", 0, .6)], low=[("acc1/grassySoil/nature/4", -24, .6)]),
  "horny": dict(tile="deepSeeCave", k=.65, out=(18, 16, 16),
    top=[("acc1/darkWood/nature/12", -46, .4), ("acc1/darkWood/nature/12", 46, .4, 1), ("acc1/darkWood/nature/16", -108, .4), ("acc1/darkWood/nature/16", 108, .4, 1), ("mob/2110200/stand/0", -74, 1), ("mob/2110200/stand/0", 74, 1, 1), ("mob/2110200/stand/0", 0, 2)],
    up=[("mob/2110200/stand/0", 0, .65)], low=[("acc1/darkWood/nature/12", -24, .35)]),
  "rotten": dict(tile="ancientForest", k=.7, out=(18, 14, 16),
    top=[("acc1/darkWood/nature/20", -46, .5), ("acc1/darkWood/nature/20", 46, .5, 1), ("acc1/darkWood/nature/8", -112, .35), ("acc1/darkWood/nature/8", 112, .35, 1), ("mcw/62", -74, 1), ("mcw/62", 74, 1, 1), ("mcw/62", 0, 2)],
    up=[("mcw/62", 0, .6)], low=[("acc1/darkWood/nature/8", -24, .3)]),
  "zombie": dict(tile="syarenInside", k=.9, out=(16, 14, 14),
    top=[("dungeon/blueCave/acc/1", -108, .5), ("dungeon/blueCave/acc/2", 108, .5), ("acc1/darkWood/nature/19", -44, .5), ("acc1/darkWood/nature/19", 44, .5, 1), ("mob/2230101/stand/0", -74, 1), ("mob/2230101/stand/0", 74, 1, 1), ("mob/2230101/stand/0", 0, 2)],
    up=[("mob/2230101/stand/0", 0, .6)], low=[("dungeon/blueCave/acc/5", -24, .55)]),
  # the prizes and the jewels: the things themselves out of the bag, two or three times their own size, pixel for pixel
  "bronze": dict(tile="fallenLeaves", k=.75, out=(18, 14, 12),
    top=[("acc1/midForest/nature/3", -82, .3), ("acc1/midForest/nature/3", 82, .3, 1), ("item/1012098", -58, 2), ("item/1012098", 58, 2, 1), ("item/4001126", 0, 3)],
    up=[("item/1012098", -8, 1)], low=[("item/4001126", -26, 1)]),
  "silver": dict(tile="syarenOutside", k=.9, out=(16, 14, 14), deep=5,
    top=[("item/4011004", -96, 1), ("item/4011004", 96, 1, 1), ("item/4011004", -70, 2), ("item/4011004", 70, 2, 1), ("item/1102059", 0, 3), ("item/1002028", 0, 2)],
    up=[("item/4011004", -8, 1)], low=[("item/4011004", -24, 1)]),
  "gold": dict(tile="piramid", k=.75, out=(16, 14, 12), deep=5,
    top=[("item/4000038", -104, 2), ("item/4000038", 104, 2, 1), ("item/4011006", -66, 2), ("item/4011006", 66, 2, 1), ("item/4032386", 0, 3)],
    up=[("item/4011006", -8, 1)], low=[("item/4010006", -24, 1)]),
  "diamond": dict(tile="cokeTown", k=.8, out=(18, 14, 14), deep=6,
    top=[("item/4021007", -104, 1), ("item/4021007", 104, 1, 1), ("item/4021007", -70, 2), ("item/4021007", 70, 2, 1), ("item/1001012", 0, 3)],
    up=[("item/4021007", -8, 1)], low=[("item/4021007", -24, 1)]),
  "garnet": dict(tile="brownBrick", k=1, out=(18, 19, 21), deep=6,
    top=[("item/4020000", -108, 1), ("item/4020000", 108, 1, 1), ("item/4021000", -84, 2), ("item/4021000", 84, 2, 1), ("item/4020000", -48, 2), ("item/4020000", 48, 2, 1), ("item/4021000", 0, 3)],
    up=[("item/4021000", -8, 1)], low=[("item/4020000", -24, 1)]),
  "amethyst": dict(tile="darkpurpleToyCastle", k=.8, out=(14, 16, 12), deep=6,
    top=[("item/4020001", -108, 1), ("item/4020001", 108, 1, 1), ("item/4021001", -84, 2), ("item/4021001", 84, 2, 1), ("item/4020001", -48, 2), ("item/4020001", 48, 2, 1), ("item/4021001", 0, 3)],
    up=[("item/4021001", -8, 1)], low=[("item/4020001", -24, 1)]),
  "aqua": dict(tile="blueCave2", k=1, out=(18, 14, 14), deep=6,
    top=[("item/4020002", -108, 1), ("item/4020002", 108, 1, 1), ("item/4021002", -84, 2), ("item/4021002", 84, 2, 1), ("item/4020002", -48, 2), ("item/4020002", 48, 2, 1), ("item/4021002", 0, 3)],
    up=[("item/4021002", -8, 1)], low=[("item/4020002", -24, 1)]),
  "emerald": dict(tile="greenCrystalCave", k=.8, out=(18, 18, 22), deep=6,
    top=[("item/4020003", -108, 1), ("item/4020003", 108, 1, 1), ("item/4021003", -84, 2), ("item/4021003", 84, 2, 1), ("item/4020003", -48, 2), ("item/4020003", 48, 2, 1), ("item/4021003", 0, 3)],
    up=[("item/4021003", -8, 1)], low=[("item/4020003", -24, 1)]),
  "opal": dict(tile="highLand_MY", k=.9, out=(16, 14, 14), deep=6,
    top=[("item/4020004", -108, 1), ("item/4020004", 108, 1, 1), ("item/4021004", -84, 2), ("item/4021004", 84, 2, 1), ("item/4020004", -48, 2), ("item/4020004", 48, 2, 1), ("item/4021004", 0, 3)],
    up=[("item/4021004", -8, 1)], low=[("item/4020004", -24, 1)]),
  "sapphire": dict(tile="blueCave", k=.7, out=(26, 20, 22), deep=6,
    top=[("item/4020005", -108, 1), ("item/4020005", 108, 1, 1), ("item/4021005", -84, 2), ("item/4021005", 84, 2, 1), ("item/4020005", -48, 2), ("item/4020005", 48, 2, 1), ("item/4021005", 0, 3)],
    up=[("item/4021005", -8, 1)], low=[("item/4020005", -24, 1)]),
  "topaz": dict(tile="coalMine", k=.75, out=(18, 14, 12), deep=6,
    top=[("item/4020006", -108, 1), ("item/4020006", 108, 1, 1), ("item/4021006", -84, 2), ("item/4021006", 84, 2, 1), ("item/4020006", -48, 2), ("item/4020006", 48, 2, 1), ("item/4021006", 0, 3)],
    up=[("item/4021006", -8, 1)], low=[("item/4020006", -24, 1)]),
  "brilliant": dict(tile="snowyLightrock", k=.8, out=(18, 14, 14), deep=6,
    top=[("item/4020007", -108, 1), ("item/4020007", 108, 1, 1), ("item/4021007", -84, 2), ("item/4021007", 84, 2, 1), ("item/4020007", -48, 2), ("item/4020007", 48, 2, 1), ("item/4021007", 0, 3)],
    up=[("item/4021007", -8, 1)], low=[("item/4020007", -24, 1)]),
  "black": dict(tile="magatia", k=1, out=(16, 14, 14), deep=6,
    top=[("item/4020008", -108, 1), ("item/4020008", 108, 1, 1), ("item/4021008", -84, 2), ("item/4021008", 84, 2, 1), ("item/4020008", -48, 2), ("item/4020008", 48, 2, 1), ("item/4021008", 0, 3)],
    up=[("item/4021008", -8, 1)], low=[("item/4020008", -24, 1)]),
}
UP = (-28, 11)   # room for the thing on an upper corner: the heading CHARACTER starts 14 inside the block (Niels: in line with the other headings)
def thing(to, t, x0, y, span=None, high=999):   # span = the room there is, left and right of x0: a page has only some 28 pixels beside the block
    p, x, k, flip, low = (*t, 0, 0)[:5]; im = pic(p)
    k = min(k, min(high, y + low) / im.height, ((span[1] - span[0]) if span else 2 * (x0 - abs(x))) / im.width)   # never cut: smaller when it doesn't fit
    im = size(im, k, flip); at = x - im.width / 2
    if span: at = min(max(at, span[0]), span[1] - im.width)
    put(to, im, round(x0 + at), y - im.height + low)

def ground(b):
    # The picture: corners of 90 x 90 and in between one repeat of the sides, exactly two tiles wide and one high, so no tile is stretched
    T = b["tile"] if isinstance(b["tile"], list) else [b["tile"]] * 3; k = b["k"]; t, s, d = b["out"]; S, O, I = 90, 50, 1   # I = over the block's edge
    A, B, L, R = tile(T[0], "enH0", k), tile(T[2], "enH1", k), tile(T[1], "enV0", k), tile(T[1], "enV1", k)
    w, h = A[0].width, L[0].height; W, H = 2 * S + 2 * w, 2 * S + h; im = Image.new("RGBA", (W, H))
    side = Image.new("RGBA", (S, H))   # the things stand behind the ground, so their feet are in the grass
    for x in b["up"]: thing(side, x, O, O - t + b.get("deep", 8), UP)
    put(im, side, 0, 0); put(im, side.transpose(Image.FLIP_LEFT_RIGHT), W - S, 0)
    def along(L, x0, x1, y, far):   # tiles from x0 to x1, joined at the corners' edges; far = its lower side at y
        n = -((S - x0 + w - 1) // w)
        for i in range(n, W // w + 2):
            m = L[i % len(L)]; m = m.resize((w, m.height), Image.LANCZOS) if m.width != w else m; x = S + i * w; a, z = max(x, x0), min(x + w, x1)
            if a < z: m = m.crop((a - x, max(0, m.height - d - I) if far else 0, z - x, m.height if far else min(m.height, t + I))); put(im, m, a, y - m.height if far else y)
    def down(L, x, y0, y1, far):
        for i in range(-9, H // h + 9):
            m = L[0]; y = S + i * h; a, z = max(y, y0), min(y + h, y1)
            if a < z: m = m.crop((m.width - min(m.width, s + I) if far else 0, a - y, m.width if far else min(m.width, s + I), z - y)); put(im, m, x - m.width if far else x, a)
    down(L, O - s, O - 4, H - O + 4, False); down(R, W - O + s, O - 4, H - O + 4, True)
    e = O - s + 5; along(B, e, W - e, H - O + d, True); along(A, e, W - e, O - t, False)
    for part, y in ("edD", None), ("edU", O - t):   # the end pieces of the ground on the corners
        c = tile(T[0 if part == "edU" else 2], part, k)
        if not c: continue
        c = c[0]; c = c.crop((0, 0, 32, c.height)) if b.get("behind") and y else c; y = H - O - I if y is None else y; x = O - s - 4; put(im, c, x, y); put(im, c.transpose(Image.FLIP_LEFT_RIGHT), W - x - c.width, y)
    side = Image.new("RGBA", (S, H))
    for x in b["low"]: thing(side, x, O, H - O + d, (-28, 8), S - O + d)   # not into the part that repeats
    put(im, side, 0, 0); put(im, side.transpose(Image.FLIP_LEFT_RIGHT), W - S, 0)
    if b.get("behind"):   # more than 1 = as round as the block's corners
        m = Image.new("L", im.size); ImageDraw.Draw(m).rounded_rectangle((O + I, O + I, W - O - I - 1, H - O - I - 1), b["behind"] - 1, 255); im.paste((0, 0, 0, 0), (0, 0), m)
    return im

def columns(b):   # pillars instead of ground: whole pieces at half their size, a head and a foot on every corner
    p = lambda i: size(pic(b["columns"] + str(i)), .5).crop((0, 0, 30, 20) if 9 <= i <= 12 else (0, 0, 20, 30) if 5 <= i <= 8 else None)
    S, O = 90, 50; W, H = 2 * S + 120, 2 * S + 120; im = Image.new("RGBA", (W, H)); side = Image.new("RGBA", (S, H))
    for x in b["up"]: thing(side, x, O, O - 19, UP)
    for i in range(7): put(side, p(5 + i % 4), O - 20, O + 10 + 30 * i)
    put(side, p(14), O - 26, O - 1); put(side, p(4), O - 26, H - O - 6); put(side, p(15), O - 25, H - O - 13)
    for i in range(8):
        for y in (O - 20, H - O): put(im, p(9 + i % 4), O - 20 + 30 * i, y)
    put(im, side, 0, 0); put(im, side.transpose(Image.FLIP_LEFT_RIGHT), W - S, 0); return im

def castle(b):   # a tiled roof with a fence on it, golden fish on its ends, and the castle's stones around the rest
    S, O = 90, 50; t, s, d = b["out"]; W = 2 * S + 180; h = 38; H = 2 * S + h; im = Image.new("RGBA", (W, H)); N = "new/Obj/TD_sakuraCastle/castle/topCastle/"
    roof = pic(N + "11/0"); y = roof.height; roof = [roof.crop((0, 0, 180, 35)), roof.crop((0, 65, 180, y))]; A = Image.new("RGBA", (180, y - 30)); A.paste(roof[0], (0, 0)); A.paste(roof[1], (0, 35)); A = size(A, 1 / 3)   # two rows of tiles less
    wall = size(pic("map/800040100").crop((710, 1069, 890, 1147)), .5).resize((90, h), Image.LANCZOS)   # four rows of stones
    for y in range(O - 8, H - O + d, h): put(im, wall.crop((0, 0, s + 1, min(h, H - O + d - y))), O - s, y)
    low = wall.crop((0, h - d - 1, 90, h)); two = Image.new("RGBA", (180, d + 1)); put(two, low, 0, 0); put(two, low.transpose(Image.FLIP_LEFT_RIGHT), 90, 0)
    for x in (S - 180, S, S + 180): c = two.crop((max(0, O - s - x), 0, min(180, W - O + s - x), d + 1)); put(im, c, max(x, O - s), H - O - 1)
    im.paste(im.crop((0, 0, S, H)).transpose(Image.FLIP_LEFT_RIGHT), (W - S, 0))
    for i in range(-1, 4): x = S + i * 60; a, z = max(x, 34), min(x + 60, W - 34); put(im, A.crop((a - x, 0, z - x, t + 1)), a, O - t)
    f = pic("globalJP/flowerViewing/artificiality/13"); f = size(f, 45 / (f.width - 16)); e = (f.width - 45) // 2
    for i in range(5): put(im, f, 67 + i * 45 - e, O - t - f.height + 3)
    end = pic(N + "10/0"); side = Image.new("RGBA", (S, H)); fish = size(end.crop((108, 0, 168, 62)), .5); put(side, fish, 34, O - t - fish.height + 3); put(side, size(end.crop((0, 98, 36, 147)), .4), 27, O - 18)
    put(im, side, 0, 0); put(im, side.transpose(Image.FLIP_LEFT_RIGHT), W - S, 0)
    m = Image.new("L", im.size); ImageDraw.Draw(m).rounded_rectangle((O + 1, O + 1, W - O - 2, H - O - 2), 13, 255); im.paste((0, 0, 0, 0), (0, 0), m); return im

def build(name, b):
    t, s, d = b["out"]; im = (columns if "columns" in b else castle if "castle" in b else ground)(b)
    save(im, name)
    deep = b.get("deep", 8); up = t - deep
    mid, tall = b.get("wide", 300) // 2, b.get("tall", 134); top = Image.new("RGBA", (2 * mid, tall))
    for x in b["top"]: thing(top, x, mid, tall)
    x0, y0, x1, _ = top.getbbox(); half = max(mid - x0, x1 - mid); top = top.crop((mid - half, y0, mid + half, tall)); save(top, name + "-top"); at = [*top.size, b.get("lift", up)]
    if "base" in b:
        low = Image.new("RGBA", (2 * mid, 134))
        for x in b["base"]: thing(low, x, mid, 134)
        x0, y0, x1, y1 = low.getbbox(); half = max(mid - x0, x1 - mid); low = low.crop((mid - half, y0, mid + half, y1)); save(low, name + "-base"); at += [*low.size, b.get("drop", 0)]
    if "backdrop" in b: backdrop(name)
    print(f"{name}: {at},")

def backdrop(name):   # Horntail's cave as two strips that repeat: the back wall with a tree and light, and the rocks of the ceiling
    p = lambda n: pic("back/woodCave/" + n, True); far = Image.new("RGBA", (1300, 700)); put(far, p("back/0"), 0, 0); put(far, p("back/1"), 650, 0)
    put(far, p("back/3"), 822, 56); put(far, p("back/2"), 660, 336)
    for n, x in ("ani/0/0", 60), ("ani/2/0", 840): put(far, p(n), x, -60)
    far.crop((0, 60, 1300, 600)).convert("RGB").save(os.path.join(OUT, name + "-cave.webp"), quality=86, method=6)
    roof = Image.new("RGBA", (705, 184)); [put(roof, p(f"back/{n}"), 141 * i, 0) for i, n in enumerate((12, 13, 14, 15, 16))]; save(roof, name + "-roof")

def save(im, name): im.save(os.path.join(OUT, name + ".webp"), lossless=True, method=6)

for n in sys.argv[1:] or BORDERS: build(n, BORDERS[n])
