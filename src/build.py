p=open('page2.html').read(); g=open('gear.js').read()
s=p.replace("/*__OCR__*/",open('ocr.js').read()).replace("/*__TIPOCR__*/",open('tipocr.js').read()).replace("/*__RAW__*/",open('raw.js').read()).replace("/*__LOGIC__*/",open('logic.js').read() + "\n" + open('skillicons.js').read()).replace("/*__JOBS__*/",open('jobs.js').read() + "\n" + open('mapspawns.js').read() + "\n" + open('spawns.js').read())
import json as _j
_items=_j.load(open('items.json')); _req=_j.load(open('reqs.json'))
for it in _items: it.append(_req.get(it[0],""))
# quest-only items whose quest is not in MeowDB's quest database (not in MSCW yet: Ossyria quests, events)
_NOT_IN_GAME={n.lower().replace("’","'") for n in ["Blue Magic Cape","Red Magic Cape","White Magic Cape","Black Magic Cape","Blue Gaia Cape","Red Gaia Cape","White Gaia Cape","Black Gaia Cape","Beginner's Long Sword","Beginner's Triangular Zamadar","Beginner's Wooden Wand","Beginner's War Bow","Beginner's Garnier","Mark of the Beta","Pumpkin Basket",
  # only dropped by monsters outside Maple/Victoria Island (Ossyria, not in MSCW yet)
  "Blue Napoleon","White Seraphis","Oaker Scorpio","Green Ice Queen Skirt","Holy Spear","Light Scorpio","Dark Lineros","Blue Hinkel","Green Ice Queen"]}
_items=[it for it in _items if it[0].lower().replace("’","'") not in _NOT_IN_GAME]
_have=set(it[0] for it in _items)
for r in open('extra_items.txt').read().strip().split(';'):
    f=r.split('|')
    if f[0] in _have: continue
    _have.add(f[0]); _items.append([f[0],int(f[1]),int(f[2]),int(f[3]),int(f[4]),int(f[5]),f[6],f[7]])
<<<<<<< HEAD
g = open("icons.js").read() + "\n" + open("gender.js").read() + "\n" + open("paddle.js").read() + "\n" + open("glyph.js").read().replace("/*__GLYPHS__*/", open("glyphs.txt").read().strip()) + "\n" + open("tess.js").read() + "\n" + open("charinfo.js").read() + "\n" + g + "\n" + open("history.js").read() + "\n" + open("builds.js").read() + "\n" + open("ladder.js").read() + "\n" + open("stars.js").read() + "\n" + open("sets.js").read() + "\n" + open("geartiles.js").read() + "\n" + open("crprog.js").read() + "\n" + open("style2.js").read() + "\n" + open("qr.js").read() + "\n" + open("sync.js").read() + "\n" + open("mobile.js").read() + "\n" + open("auth.js").read()
=======
g = open("icons.js").read() + "\n" + open("gender.js").read() + "\n" + open("paddle.js").read() + "\n" + open("glyph.js").read().replace("/*__GLYPHS__*/", open("glyphs.txt").read().strip()) + "\n" + open("tess.js").read() + "\n" + open("charinfo.js").read() + "\n" + g + "\n" + open("history.js").read() + "\n" + open("builds.js").read() + "\n" + open("ladder.js").read() + "\n" + open("stars.js").read() + "\n" + open("sets.js").read() + "\n" + open("geartiles.js").read() + "\n" + open("dmginfo.js").read() + "\n" + open("style2.js").read() + "\n" + open("qr.js").read() + "\n" + open("sync.js").read() + "\n" + open("mobile.js").read() + "\n" + open("auth.js").read()
>>>>>>> origin/main
s=s.replace("/*__GEAR__*/", g.replace("/*__ITEMS__*/[]", _j.dumps(_items,ensure_ascii=False,separators=(',',':'))).replace("/*__SCROLLS__*/[]", open('scrolls.json').read().strip()))
import time as _t
s=s.replace('__BUILDVER__', str(int(_t.time())))
open('/home/claude/acc-sim/index.html','w').write(s)
import re
for i,m in enumerate(re.findall(r'<script>(.*?)</script>',s,re.S)): open(f'/tmp/g{i}.js','w').write(m)
import shutil; shutil.copy('mscw_icons.json','/home/claude/acc-sim/mscw_icons.json')
shutil.copytree('ocr','/home/claude/acc-sim/ocr',dirs_exist_ok=True)
# names the site can price (Cozy Markets): gear, scrolls (Cozy's naming), stars/arrows — normalised to [a-z0-9]
def _norm(x): return re.sub(r'[^a-z0-9]', '', x.lower().replace('’', "'"))
_TGT = {"1H Sword":"One-Handed Sword","1H Axe":"One-Handed Axe","1H Blunt Weapon":"One-Handed Blunt Weapon","2H Sword":"Two-handed Sword","2H Axe":"Two-handed Axe","2H Blunt Weapon":"Two-handed Blunt Weapon","Overall":"Overall Armor"}
_STAT = {"Crit":"Crit. Rate","Avoidability":"Evasion"}
_pn = set(_norm(it[0]) for it in _items)
for r in _j.load(open('scrolls.json')): _pn.add(_norm(f"{_TGT.get(r[0], r[0])} {_STAT.get(r[1], r[1])} Scroll: {r[2]}"))
for m in re.findall(r'\["([^"]+)",\d+,"20[67]\d+"\]', open('stars.js').read()): _pn.add(_norm(m))
_pn.add(_norm('AP Reset Scroll'))   # for the DEX laddering plan
_j.dump(sorted(_pn), open('/home/claude/acc-sim/price_names.json','w'), separators=(',',':'))
# smaller download: keep a readable copy for debugging, then minify the inline CSS and JS of the real page
import subprocess
shutil.copy('/home/claude/acc-sim/index.html', '/tmp/index.full.html')
subprocess.run(['node', '/home/claude/work/minify.js', '/home/claude/acc-sim/index.html'], check=True)
