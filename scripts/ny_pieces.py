"""Shared by build_nytown.py and build_nyunder.py: pets, party hats and the banner of the New Year style, from pieces of the game on maplestory.io."""
import os
from PIL import Image, ImageDraw, ImageFont
from build_skies import get
FONT = os.environ.get("NYFONT", "/tmp/fredoka.ttf")   # fonts/fredoka.woff2 as ttf (Pillow can't read woff2): fontTools TTFont, flavor = None

def pic(k): return get("GMS/83", k, True)
def item(n): return pic(f"Item/Consume/0{n[:3]}.img/0{n}/info/iconRaw")   # "2020017" = cake
def big(a, s=2): return a.resize((a.width * s, a.height * s), Image.NEAREST) if isinstance(s, int) else a.resize((round(a.width * s), round(a.height * s)), Image.LANCZOS)
def hat(c1, c2, s=1):
    S = 4; a = Image.new("RGBA", (20 * S, 24 * S)); d = ImageDraw.Draw(a)
    d.polygon([(2 * S, 23 * S), (18 * S, 23 * S), (10 * S, 4 * S)], fill=c1, outline="#20160e", width=S)
    for y in (18, 12): w = (y - 4) * .42 * S; d.line((10 * S - w, y * S, 10 * S + w, (y - 2) * S), fill=c2, width=2 * S)
    d.ellipse((6.5 * S, 0, 13.5 * S, 7 * S), fill="#fff4b8", outline="#20160e", width=S)
    return a.resize((round(20 * s), round(24 * s)), Image.LANCZOS)
HATS = [("#e5484d", "#ffe08a"), ("#3b82f6", "#ffffff"), ("#f4c653", "#e5484d"), ("#2fb67c", "#ffe08a"), ("#c76bf0", "#ffffff")]
def beast(k, s=2, flip=False, h=None, dx=0, dy=0):   # a pet, monster or person, with party hat number h on its head (dx, dy = moved a little, looking to the left)
    a = big(pic(k), s); w = round(24 * s)
    if h is not None:
        m = a.getchannel("A").point(lambda v: 255 * (v > 200)); top = m.getbbox()[1]; row = m.crop((0, top, a.width, top + max(2, round(a.height * .16)))).getbbox()
        t = hat(*HATS[h % 5], s * .8); b = Image.new("RGBA", (a.width, a.height + w)); b.paste(a, (0, w)); b.alpha_composite(t, (max(0, min(a.width - t.width, round((row[0] + row[2]) / 2 - t.width / 2 + dx * s))), max(0, round(w + top - t.height + 5 * s + dy * s)))); a = b
    return a.transpose(Image.FLIP_LEFT_RIGHT) if flip else a
def pet(n, act="stand0", *a, **k): return beast(f"Item/Pet/50000{n}.img/{act}/0", *a, **k)
def mob(n, act="stand", *a, **k): return beast(f"Mob/{n}.img/{act}/0", *a, **k)
def npc(n, *a, **k): return beast(f"Npc/{n}.img/stand/0", *a, **k)
def banner(text="Happy New Year!"):   # the game's own party banner, with another text
    a = pic("Map/Obj/event.img/grassySoil/awarding/0/0").convert("RGBA"); p = a.load()
    sag = lambda x: 24 * (1 - ((x - 172) / 125) ** 2)   # the cloth hangs down in the middle
    for x in range(46, 299):
        for y in range(round(66 + sag(x)), round(110 + sag(x))): p[x, y] = (246, 247, 252, 255)
    f = ImageFont.truetype(FONT, 33); f.set_variation_by_axes([700]) if hasattr(f, "set_variation_by_axes") else 0
    x = 172 - f.getlength(text) / 2; S = 4; F = ImageFont.truetype(FONT, 33 * S); F.set_variation_by_axes([700])
    for i, c in enumerate(text):
        w = f.getlength(c); l = Image.new("RGBA", (60 * S, 60 * S)); ImageDraw.Draw(l).text((30 * S, 30 * S), c, "#c0262d" if i % 2 else "#1f3f9e", F, anchor="mm"); m = x + w / 2
        l = l.rotate(((m - 172) / 125) * 11, Image.BICUBIC).resize((60, 60), Image.LANCZOS); a.alpha_composite(l, (round(m - 30), round(86 + sag(m) - 30))); x += w
    return a
