# How sure is the camera vote? Simulates picking N photos from an eval_photos.js DUMP and voting per field.
import json,itertools,random
D=json.load(open('__import__("sys").argv[1]'))
GT={'level':76,'hp':1550,'maxHp':1550,'mp':2831,'maxMp':2831,'exp':1509247,'expPct':53,'fame':27,'str':5,'dex':5,'int':385,'luk':50,'attackMin':52,'attackMax':70,'wdef':161,'magic':317,'mdef':299,'accuracy':151,'evasion':21,'critRate':7,'critDamage':123,'speed':100,'jump':100}
F={'name':['name'],'job':['job'],'level':['level'],'hp':['hp','maxHp'],'mp':['mp','maxMp'],'exp':['exp','expPct'],'fame':['fame'],'str':['str'],'dex':['dex'],'int':['int'],'luk':['luk'],'attack':['attackMin','attackMax'],'wdef':['wdef'],'magic':['magic'],'mdef':['mdef'],'accuracy':['accuracy'],'evasion':['evasion'],'critRate':['critRate'],'critDamage':['critDamage'],'speed':['speed'],'jump':['jump']}
GTF={k:tuple(GT[q] for q in v) for k,v in F.items() if k not in('name','job')}; GTF['name']=('Tijgertje123',); GTF['job']=('fpwizard',)
def read(d,k):
  if k=='name': return (d['name'],) if d.get('name') and len(d['name'])>=3 else None
  if k=='job': return (d['job'],) if d.get('job') else None
  v=d['values']; t=tuple(v.get(q) for q in F[k])
  return None if t[0] is None or (len(t)>1 and k!='exp' and None in t) else t
def run(n,need=2,trials=3000):
  sure=right=0; tot=0
  for _ in range(trials):
    S=random.sample(D,n); 
    for k in F:
      tot+=1; c={}
      for d in S:
        r=read(d,k)
        if r: c[r]=c.get(r,0)+1
      best=max(c.items(),key=lambda x:x[1]) if c else None
      if best and best[1]>=need: sure+=1; right+= best[0]==GTF[k]
  print(f"{n} photos need {need}: sure {sure/tot:.0%} of fields, of those right {right/max(1,sure):.1%}")
random.seed(1)
for n,need in [(3,2),(5,2),(5,3)]: run(n,need)
