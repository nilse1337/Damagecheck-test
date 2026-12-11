import json,re,sys
t=json.load(open('/home/claude/work/tiptpl.json'))
ded=[]
for d in t["D"]:
    g=[min(9,round(v*9)) for v in d["g"]]
    if not any(e[0]==d["ch"] and e[2]==d["h"] and sum((a-b)**2 for a,b in zip(e[3],g))<6 for e in ded): ded.append((d["ch"],d["ar"],d["h"],g))
enc=";".join(f"{c}|{ar:.2f}|{h}|{''.join(map(str,g))}" for c,ar,h,g in ded)
print("templates",len(t["D"]),"->",len(ded))
s=open('/home/claude/work/tipocr.js').read()
s=re.sub(r'  const REAL_D = (\[\]|".*?"\.split\(";"\)\.map\(r => \{ const \[ch, ar, h, g\] = r\.split\("\|"\); return \{ch, ar:\+ar, h:\+h, g:\[\.\.\.g\]\.map\(c => \+c/9\)\}; \}\));\n',
  lambda m:'  const REAL_D = "'+enc+'".split(";").map(r => { const [ch, ar, h, g] = r.split("|"); return {ch, ar:+ar, h:+h, g:[...g].map(c => +c/9)}; });\n', s, count=1, flags=re.S)
s=re.sub(r"  const REAL_T = \[.*?\];\n", lambda m:"  const REAL_T = "+json.dumps(t["T"],separators=(',',':'))+";\n", s, count=1, flags=re.S)
open('/home/claude/work/tipocr.js','w').write(s)
