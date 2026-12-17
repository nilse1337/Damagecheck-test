import json,sys,base64,numpy as np
sys.argv=[sys.argv[0],'/tmp/cap_mob.json','none']
exec(open('/home/claude/scripts/glyph2.py').read().split('# bootstrap samples')[0])
out=[]
for c in cells:
    m=c['m'].astype(np.uint8); out.append(dict(f=c['f'],g=c['g'],k=c['k'],W=int(m.shape[1]),H=int(m.shape[0]),bits=base64.b64encode(np.packbits(m.ravel())).decode(),lab=c['lab'],gt=c['gt'],text=c['text']))
json.dump(out,open('/tmp/gl/cells.json','w')); print(len(out))
