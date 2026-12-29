"""Shared by build_nytown.py and build_nyunder.py: pets, party hats and the banner of the New Year style, from pieces of the game on maplestory.io, and fireworks drawn in the same pixels (the game has no boxes of them)."""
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
# fireworks, one pixel = one pixel of the game
K = "#20160e"
def new(w,h): a=Image.new("RGBA",(w,h)); return a,ImageDraw.Draw(a)
def rocket(c1,c2,h=34):   # stands on its stick
    a,d=new(11,h); d.line((5,16,5,h-1),fill="#c39a5c",width=1); d.line((6,16,6,h-1),fill="#7a5526",width=1)
    d.rectangle((1,7,9,20),fill=c1,outline=K); d.line((3,8,3,19),fill="#ffffff90"); 
    for y in (11,16): d.rectangle((2,y,8,y+1),fill=c2)
    d.polygon([(0,7),(10,7),(5,0)],fill=c2,outline=K); return a
def star(d,x,y,c,r=3):
    d.line((x-r,y,x+r,y),fill=c); d.line((x,y-r,x,y+r),fill=c); d.rectangle((x-1,y-1,x+1,y+1),fill=c)
def box(c,dark,lid,w=44,h=24):   # an open box with a star on it and rockets in it
    a,d=new(w+4,h+24)
    for i,(p,q) in enumerate((("#e5484d","#ffe08a"),("#3b82f6","#ffffff"),("#f4c653","#e5484d"),("#2fb67c","#ffe08a"))): r=rocket(p,q); a.alpha_composite(r,(4+i*10,(0,3,1,4)[i]))
    y=23; d.rectangle((2,y,w+1,y+h),fill=c,outline=K); d.rectangle((3,y+h-5,w,y+h-1),fill=dark); d.rectangle((0,y-2,w+3,y+3),fill=lid,outline=K)
    star(d,w//2+2,y+12,"#fff4b8",5); star(d,10,y+10,"#ffd75e",2); star(d,w-7,y+10,"#ffd75e",2); return a
def battery(c,dark,n=5):   # a block of tubes with a fuse
    w=n*7+3; a,d=new(w+8,25)
    for i in range(n): x=1+i*7; d.rectangle((x,3,x+7,14),fill=("#f4c653","#e5484d","#5cb8ff")[i%3],outline=K); d.rectangle((x+2,4,x+5,5),fill="#3a2a20")
    d.rectangle((0,9,w,24),fill=c,outline=K); d.rectangle((1,20,w-1,23),fill=dark); star(d,w//2,15,"#fff4b8",4)
    d.line((w,20,w+4,23),fill="#d8c9a0"); d.rectangle((w+5,22,w+7,24),fill="#ff9b3d"); return a
def lying(c1,c2,flip=False): a=rocket(c1,c2,36).rotate(90,expand=True); return a.transpose(Image.FLIP_LEFT_RIGHT) if flip else a
def bangers():   # a string of red firecrackers on the floor
    a,d=new(48,14); d.line((2,5,44,5),fill="#c39a5c")
    for i in range(8): x=3+i*5; y=4+(i%2)*2; d.rectangle((x,y,x+4,y+7),fill="#e5484d",outline=K); d.line((x+1,y+2,x+3,y+2),fill="#ffd75e")
    d.line((44,5,47,11),fill="#d8c9a0"); return a
def bottle():   # two rockets ready to go in a bottle
    a,d=new(26,46); a.alpha_composite(rocket("#c76bf0","#ffe08a",33),(3,3)); a.alpha_composite(rocket("#e5484d","#ffffff",36),(13,0)); d=ImageDraw.Draw(a)
    d.rectangle((11,27,16,32),fill="#3f9c5c",outline=K); d.rectangle((8,32,19,45),fill="#3f9c5c",outline=K); d.line((10,34,10,43),fill="#a5e6b4"); d.rectangle((11,36,17,41),fill="#f3ead0"); return a
FIRE = {"red": box("#c8323a", "#93202a", "#e8545a"), "blue": box("#2f5fc4", "#204390", "#5b8cf0"), "block": battery("#7a3fb0", "#562a80"), "block2": battery("#2b8f63", "#1c6646", 4),
    "lying": lying("#e5484d", "#ffe08a"), "lying2": lying("#3b82f6", "#ffffff", True), "bangers": bangers(), "bottle": bottle()}
