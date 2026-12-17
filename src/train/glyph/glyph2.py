# Glyph templates for the phone/PC value strips: features identical to src/glyph.js
import json,base64,io,re,sys,collections
import numpy as np
from PIL import Image
D=json.load(open(sys.argv[1])); MODE=sys.argv[2] if len(sys.argv)>2 else 'cv'
KEYS={'hp':['hp','maxHp'],'mp':['mp','maxMp'],'attack':['attackMin','attackMax'],'exp':['exp','expPct']}
NUM=['level','hp','mp','exp','fame','str','dex','int','luk','attack','wdef','magic','mdef','accuracy','evasion','critRate','critDamage','speed','jump']
GW,GH,SS=8,12,4
def ok_label(k,t,gt):
    t=re.sub(r'\s+','',t); nums=[int(x) for x in re.findall(r'\d+',t)]; ks=KEYS.get(k,[k])
    if any(q not in gt for q in ks) or len(nums)<len(ks): return False
    if k in('str','dex','int','luk'):
        m=re.match(r'^(\d+)(\((\d+)\+(\d+)\))?$',t)
        if not m: return False
        if m.group(2) and int(m.group(3))+int(m.group(4))!=int(m.group(1)): return False
        return int(m.group(1))==gt[k]
    if k=='exp': return bool(re.match(r'^\d+\(\d+%\)$',t)) and nums[0]==gt['exp'] and nums[1]==gt['expPct']
    if not re.match(r'^[\d/%\-]+$',t): return False
    return len(nums)==len(ks) and all(nums[i]==gt[q] for i,q in enumerate(ks))
def mask(png): return np.asarray(Image.open(io.BytesIO(base64.b64decode(png))).convert('L'))<128
def prep(m):
    col=m.sum(0);W=len(col);runs=[];x=0
    while x<W:
        if col[x]>0:
            a=x
            while x<W and col[x]>0: x+=1
            runs.append((a,x-1))
        else: x+=1
    if not runs: return None
    ext=[];tops=[]
    for a,b in runs:
        r=np.where(m[:,a:b+1].any(1))[0]; ext.append(r[-1]-r[0]+1); tops.append(r[0])
    Hd=max(ext); ts=sorted(tops); n=len(ts); t=(ts[(n-1)//2]+ts[n//2])/2
    return runs,Hd,t
def feats(m,a,b,Hd,t):
    r=np.where(m[:,a:b+1].any(1))[0]
    y0,y1=r[0],r[-1]; w=b-a+1; h=y1-y0+1
    v=np.zeros(GW*GH,np.float32)
    for gy in range(GH):
        for gx in range(GW):
            s=0
            for sy in range(SS):
                yy=y0+int((gy+(sy+0.5)/SS)*h/GH)
                for sx in range(SS):
                    xx=a+int((gx+(sx+0.5)/SS)*w/GW); s+=m[yy,xx]
            v[gy*GW+gx]=s/(SS*SS)
    return np.concatenate([v,[h/Hd*3,w/Hd*3,((y0+y1)/2-t)/Hd*3]]).astype(np.float32)
class Reader:
    def __init__(s,X,Y): s.X=X; s.Y=Y
    def nn(s,f):
        d=((s.X-f)**2).sum(1); i=int(np.argmin(d)); return s.Y[i],float(d[i])
    def read(s,m,PEN=6.0):
        P=prep(m)
        if not P: return '',[]
        runs,Hd,t=P; out='';ds=[]
        for a,b in runs:
            memo={}
            def best(a,b,dep):
                if (a,b) in memo: return memo[(a,b)]
                ch,d=s.nn(feats(m,a,b,Hd,t)); res=(d,ch,[d])
                if dep<3 and b-a+1>Hd*0.7:
                    for x in range(a+int(Hd*0.25),b-int(Hd*0.25)+1):
                        l=best(a,x,dep+1); r=best(x+1,b,dep+1); tot=l[0]+r[0]+PEN
                        if tot<res[0]: res=(tot,l[1]+r[1],l[2]+r[2])
                memo[(a,b)]=res; return res
            r=best(a,b,0); out+=r[1]; ds+=r[2]
        return out,ds
def grp(f): return f[:8] if f.startswith('dbg') else ('nielsA' if f<'1000283272' else 'nielsB') if f.startswith('1000') else f[:6]
cells=[]
for d in D:
    for k,c in d['cells'].items():
        if k in NUM: cells.append(dict(f=d['f'],g=grp(d['f']),k=k,m=mask(c['png']),text=c['text'],gt=d['truth']['gt'],lab=re.sub(r'\s+','',c['text']) if ok_label(k,c['text'],d['truth']['gt']) else None))
# bootstrap samples: count-matched simple segmentation, then one DP round
S=[]
for c in cells:
    if not c['lab']: continue
    P=prep(c['m'])
    if P and len(P[0])==len(c['lab']):
        for ch,(a,b) in zip(c['lab'],P[0]): S.append((c['g'],ch,feats(c['m'],a,b,P[1],P[2])))
print('bootstrap samples',len(S))
X=np.array([s[2] for s in S]);Y=np.array([s[1] for s in S]);G=np.array([s[0] for s in S])
R=Reader(X,Y)
# second round: DP-segmented labelled cells give samples for the touching glyphs too (with positions)
def dp_pieces(rd,m):
    P=prep(m)
    if not P: return [],1,0
    runs,Hd,t=P; pcs=[]
    for a,b in runs:
        memo={}
        def best(a,b,dep):
            if (a,b) in memo: return memo[(a,b)]
            ch,d=rd.nn(feats(m,a,b,Hd,t)); res=(d,[(a,b)])
            if dep<3 and b-a+1>Hd*0.7:
                for x in range(a+int(Hd*0.25),b-int(Hd*0.25)+1):
                    l=best(a,x,dep+1); r=best(x+1,b,dep+1); tot=l[0]+r[0]+6
                    if tot<res[0]: res=(tot,l[1]+r[1])
            memo[(a,b)]=res; return res
        pcs+=best(a,b,0)[1]
    return pcs,Hd,t
S2=[]
for c in cells:
    if not c['lab']: continue
    pcs,Hd,t=dp_pieces(R,c['m'])
    if len(pcs)==len(c['lab']):
        for ch,(a,b) in zip(c['lab'],pcs): S2.append((c['g'],ch,feats(c['m'],a,b,Hd,t)))
print('round2 samples',len(S2), collections.Counter(s[1] for s in S2))
X=np.array([s[2] for s in S2]);Y=np.array([s[1] for s in S2]);G=np.array([s[0] for s in S2])
def protos(X,Y,k=24,seed=0):
    rng=np.random.default_rng(seed); PX=[];PY=[]
    for ch in sorted(set(Y)):
        A=X[Y==ch]; kk=min(k,max(1,len(A)//3))
        C=A[rng.choice(len(A),kk,replace=False)]
        for _ in range(15):
            lab=((A[:,None,:]-C[None])**2).sum(2).argmin(1)
            for j in range(kk):
                if (lab==j).any(): C[j]=A[lab==j].mean(0)
        PX+=list(C);PY+=[ch]*kk
    return np.array(PX,np.float32),np.array(PY)
if MODE=='cv':
    A=collections.Counter()
    for g in sorted(set(c['g'] for c in cells)):
        mk=G!=g; px,py=protos(X[mk],Y[mk]); rd=Reader(px,py)
        for c in cells:
            if c['g']!=g: continue
            s,ds=rd.read(c['m']); c['glyph']=s; c['gd']=max(ds) if ds else 0
            if c['lab']: A['lab']+=1; A['lab_ok']+=s==c['lab']
    print(dict(A))
    json.dump([{k:v for k,v in c.items() if k!='m'} for c in cells],open('/tmp/gl/cv.json','w'))
else:
    px,py=protos(X,Y)
    q=np.clip(np.round(px[:,:GW*GH]*9),0,9).astype(int); ex=px[:,GW*GH:]
    rows=[f"{ch}|{e[0]:.2f}|{e[1]:.2f}|{e[2]:.2f}|"+''.join(map(str,r)) for ch,e,r in zip(py,ex,q)]
    open(sys.argv[3],'w').write(';'.join(rows)); print('protos',len(rows))
