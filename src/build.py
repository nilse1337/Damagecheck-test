p=open('page2.html').read(); g=open('gear.js').read()
s=p.replace("/*__RAW__*/",open('raw.js').read()).replace("/*__LOGIC__*/",open('logic.js').read() + "\n" + open('skillicons.js').read()).replace("/*__JOBS__*/",open('jobs.js').read() + "\n" + open('mapspawns.js').read() + "\n" + open('spawns.js').read() + "\n" + open('soon.js').read())
import json as _j, re
# mapdata.json: the map data that only an open map (or its explanation) needs, loaded by mapData() in soon.js. The source files keep it all, for pages.js and the scripts
_soon=_j.load(open('soon.json')); _md={}
def _out(name, end):
    global s
    m=re.search(r'const '+name+r'\s*=\s*(.*);'+end, s); v=_j.loads(m[1]); s=s[:m.start(1)]+_j.dumps(type(v)())+s[m.end(1):]; return v
_md['spawns']=_out('MOB_SPAWNS_RAW','')+'#'+_soon['spawns']; _soon['spawns']=''
for _k,_n in (('npcs','MAP_NPCS'),('links','MAP_LINKS')): _md[_k]={**_out(_n,''),**_soon[_k]}; _soon[_k]={}
_md['drops']=_soon['drops']; _soon['drops']={}
# the names to choose from on maple-leaf/ (its lists of maps and monsters); a map with an NPC counts when monsters walk there too
_nm=lambda f, n: _j.loads(re.search(r'const '+n+r' = (\{.*?\});?\n', open(f).read())[1])
_md['names']={'maps':{**{k:v for k,v in _nm('spawns.js','NPC_MAPS').items() if re.search('#'+k+r'=\d+,\d+\|', '#'+_md['spawns'])}, **_nm('mapspawns.js','MAP_NAMES')}, 'mobs':[[i,n] for i,n in re.findall(r'^\["m(\d+)", "([^"]+)"', open('raw.js').read(), re.M) if not re.search(r'\(alt\d*\)|job test|^tutorial ', n, re.I)], 'equips':re.search(r'const ICON_RAW = "(.*?)";', open('icons.js').read())[1]}
_j.dump(_md, open('/home/claude/acc-sim/mapdata.json','w'), ensure_ascii=False, separators=(',',':'))
s=s.replace("/*__SOON__*/{}", _j.dumps(_soon, ensure_ascii=False, separators=(',',':')))
_items=_j.load(open('items.json')); _req=_j.load(open('reqs.json'))
for it in _items: it.append(_req.get(it[0],""))
# quest-only items whose quest is not in MeowDB's quest database (not in MSCW yet: Ossyria quests, events)
_NOT_IN_GAME={n.lower().replace("’","'") for n in ["Blue Magic Cape","Red Magic Cape","White Magic Cape","Black Magic Cape","Blue Gaia Cape","Red Gaia Cape","White Gaia Cape","Black Gaia Cape","Beginner's Long Sword","Beginner's Triangular Zamadar","Beginner's Wooden Wand","Beginner's War Bow","Beginner's Garnier","Mark of the Beta","Pumpkin Basket",
  # only dropped by monsters outside Maple/Victoria Island (Ossyria, not in MSCW yet)
  "White Seraphis","Oaker Scorpio","Green Ice Queen Skirt","Holy Spear","Light Scorpio","Dark Lineros","Blue Hinkel","Green Ice Queen"]}
_items=[it for it in _items if it[0].lower().replace("’","'") not in _NOT_IN_GAME]
_have=set(it[0] for it in _items)
for r in open('extra_items.txt').read().strip().split(';'):
    f=r.split('|')
    if f[0] in _have: continue
    _have.add(f[0]); _items.append([f[0],int(f[1]),int(f[2]),int(f[3]),int(f[4]),int(f[5]),f[6],f[7]])
g = open("icons.js").read() + "\n" + open("gender.js").read() + "\n" + open("paddle.js").read() + "\n" + open("tess.js").read() + "\n" + open("statrec.js").read() + "\n" + open("charinfo.js").read() + "\n" + g + "\n" + open("history.js").read() + "\n" + open("builds.js").read() + "\n" + open("ladder.js").read() + "\n" + open("stars.js").read() + "\n" + open("sets.js").read() + "\n" + open("geartiles.js").read() + "\n" + open("quests.js").read() + "\n" + open("guild.js").read() + "\n" + open("itemstats.js").read() + "\n" + open("npcprices.js").read() + "\n" + open("gametip.js").read() + "\n" + open("droplist.js").read() + "\n" + open("share.js").read() + "\n" + open("crprog.js").read() + "\n" + open("friends.js").read() + "\n" + open("partytile.js").read() + "\n" + open("thirdtile.js").read() + "\n" + open("social.js").read() + "\n" + open("shothelp.js").read() + "\n" + open("dmginfo.js").read() + "\n" + open("gearscore.js").read() + "\n" + open("style2.js").read() + "\n" + open("qr.js").read() + "\n" + open("sync.js").read() + "\n" + open("mobile.js").read() + "\n" + open("frames.js").read() + "\n" + open("medals.js").read() + "\n" + open("charpage.js").read() + "\n" + open("announce.js").read() + "\n" + open("banner.js").read() + "\n" + open("auth.js").read() + "\n" + open("spots.js").read() + "\n" + open("party.js").read() + "\n" + open("part.js").read()
s=s.replace("/*__GEAR__*/", g.replace("/*__ITEMS__*/[]", _j.dumps(_items,ensure_ascii=False,separators=(',',':'))).replace("/*__SCROLLS__*/[]", open('scrolls.json').read().strip()))
import time as _t
s=s.replace('__BUILDVER__', str(int(_t.time())))
open('/home/claude/acc-sim/index.html','w').write(s)
# scan.js: the picture readers, loaded after the page (they stand on their own, the rest of the scanner is in the page)
open('/home/claude/acc-sim/scan.js','w').write("\n".join([open('ocr.js').read(), open('tipocr.js').read(), open('glyph.js').read().replace("/*__GLYPHS__*/", open("glyphs.txt").read().strip())]))
# sitefoot.js: the footer above with its styles, for maple-leaf/ (see src/sitefoot.js)
def _footcss(t):
    out=''; i=0
    while (a:=t.find('{',i))>=0:
        d=1; j=a+1
        while d: d+={'{':1,'}':-1}.get(t[j],0); j+=1
        sel=t[i:a].split(';')[-1].strip(); body=t[a+1:j-1]; i=j
        if sel.startswith('@media'):
            q=_footcss(body); out+=f'{sel}{{{q}}}' if q else ''
        elif re.search(r'\.sitefoot|\.sf-(row|brand|links|legal|kofi)\b|\.costbar|^\.lbl-s,', sel) and not re.search(r'body\.|html|#costNow', sel): out+=f'{sel}{{{re.sub(chr(10)+" *","",body)}}}'
    return out
_fcss=_footcss(re.sub(r'/\*.*?\*/','',''.join(re.findall(r'<style>(.*?)</style>',p,re.S)),flags=re.S))+'.sitefoot{width:100%;box-sizing:border-box}@media (min-width:1366px) and (pointer:fine){.sitefoot{zoom:1.1;--pageW:1234px}}'   # the main site is 10% bigger there
_fhtml=re.sub(r'\n\s*','',re.sub(r'href="(#|monster/|item/|map/|api/|privacy/|terms/)',r'href="../\1',re.search(r'<footer class="sitefoot">.*?</footer>',p,re.S)[0]))
assert '.sf-legal' in _fcss and 'sf-kofi' in _fhtml
open('/home/claude/acc-sim/sitefoot.js','w').write(open('sitefoot.js').read().replace('"/*__CSS__*/"',_j.dumps(_fcss)).replace('"/*__HTML__*/"',_j.dumps(_fhtml,ensure_ascii=False)))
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
# everything else in the Items list: what monsters drop and MORE_ITEMS
for L in _j.load(open('../drops.json'))['m'].values(): _pn.update(_norm(r[2]) for r in L)
_pn.update(_norm(r.split('=')[1]) for r in re.search(r'const MORE_ITEMS = "(.*?)"', open('droplist.js').read()).group(1).split('|'))
_pn.add(_norm('AP Reset Scroll'))   # for the DEX laddering plan
_j.dump(sorted(_pn), open('/home/claude/acc-sim/price_names.json','w'), separators=(',',':'))
# smaller download: keep a readable copy for debugging, then minify the inline CSS and JS of the real page
import subprocess
shutil.copy('/home/claude/acc-sim/index.html', '/tmp/index.full.html')
for f in ('index.html', 'scan.js'): subprocess.run(['node', 'minify.js', '/home/claude/acc-sim/'+f], check=True)
# Google reads only the first 2 MB of a page (developers.google.com/search/blog/2026/03/crawler-blog-post)
import os; _kb=os.path.getsize('/home/claude/acc-sim/index.html')//1000; print('index.html', _kb, 'kB' + (': WARNING, Google stops reading at 2000 kB, move data to a file of its own' if _kb>1950 else ''))
# pages for search engines (one per monster, item and map) and sitemap.xml
subprocess.run(['node', 'pages.js', '/home/claude/acc-sim'], check=True)
