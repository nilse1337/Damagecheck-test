# Prints GEAR_TOP of auth/worker.js: the most equipment can add per class at level 10, 20 ... 100: [STR+DEX+INT+LUK, W.ATK, M.ATK, accuracy], with the best scroll (Chaos, also the ones not in the game yet) passed on every slot.
# Run after new items or scrolls: python3 src/test/scan_limits.py
import json, os, re
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','')
I=[i for i in json.load(open(D+'items.json'))]
have={i[0] for i in I}
for r in open(D+'extra_items.txt').read().strip().split(';'):
    f=r.split('|')
    if f[0] in have: continue
    I.append([f[0],int(f[1]),int(f[2]),int(f[3]),int(f[4]),int(f[5]),f[6]])
def pc(c): return {k:int(v) for k,v in re.findall(r'([a-zA-Z])(-?\d+)',c or '')}
I=[(i[0],i[1],i[2],i[3],i[4],pc(i[6])) for i in I]
B={'warrior':1,'magician':2,'bowman':4,'thief':8}
ST='sdil'
SC={0:['Hat'],2:['Overall'],4:['Gloves'],6:['Cape'],7:['Shield'],8:['Earring'],9:['1H Sword'],10:['1H Axe'],11:['1H Blunt Weapon'],12:['2H Sword'],13:['2H Axe'],14:['2H Blunt Weapon'],15:['Spear'],16:['Polearm'],17:['Wand'],18:['Staff'],19:['Bow'],20:['Crossbow'],21:['Dagger'],22:['Claw']}
SCR=json.load(open(D+'scrolls.json'))
def lim(cls,lv,val):   # val: letters counted
    scr={k:max([sum(pc(r[5]).get(x,0) for x in val) for r in SCR if r[0] in t]+[0]) for k,t in SC.items()}
    best={}
    for n,sub,l,job,sl,st in I:
        if l>lv or (job and not job&B.get(cls,0)): continue
        v=sum(st.get(k,0) for k in val)
        key=sub if sub<9 else ('w2' if sub in(12,13,14,15,16,18,19) else 'w1')
        s=scr.get(sub,0)
        if v+sl*s>best.get(key,(0,))[0]: best[key]=(v+sl*s,n)
    g=lambda k:best.get(k,(0,))[0]
    return g(0)+max(g(2),g(1)+g(3))+g(4)+g(5)+g(6)+g(8)+max(g('w2'),g('w1')+g(7)), best
def row(cls,lv): return [lim(cls,lv,v)[0] for v in (ST,'w','m','a')]
for c in ['beginner','warrior','magician','bowman','thief']: print(c, json.dumps([row(c,l) for l in range(10,101,10)],separators=(',',':')))
