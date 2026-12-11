import json
import os
EXCL=os.environ.get("EXCL","").split(",")
from playwright.sync_api import sync_playwright
truth={"shoes":(["1","1","1","1","17","7","5"],"Shoes"),"shield2":(["50","4","3","3"],"Shield"),"hat":(["5","25","26","7"],"Hat"),"overall":(["12","59","67","9"],"Outfit"),"gloves":(["4","16","8","10","2","0"],"Gloves"),"staff":(["56","86","4","0"],"Staff"),"shield":(["50","4","3","3"],"Shield"),"earrings":(["8","28","3","0"],"Earrings")}
D=[];T=[]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--allow-file-access-from-files"])
    pg=b.new_page(); pg.goto("file:///home/claude/work/tharness.html")
    import itertools
    for suf,(n,(vals,typ)) in itertools.product(["","_2x","_15","_133","_166","_115","_125"], [kv for kv in truth.items() if kv[0] not in EXCL]):
        r=pg.evaluate(f"async()=>await run('tt/{n}{suf}.png')")
        nums=[l for l in r["lines"] if l.get("dbg") is not None]
        for l in r["lines"]:
            if l.get("tdbg") and l["key"]=="type" and suf in ("","_2x"): T.append({"t":typ,"ar":round(l["tdbg"]["ar"],3),"g":[round(v,2) for v in l["tdbg"]["g"]]})
        if len(nums)!=len(vals): print("mismatch",n,suf,[l["raw"] for l in nums]); continue
        for l,v in zip(nums,vals):
            dg=l["dbg"]; lab = ("+"+v) if len(dg)==len(v)+1 else v
            if len(dg)!=len(lab): print("skip",n,l["raw"],v); continue
            for d,ch in zip(dg,lab): D.append({"ch":ch,"ar":round(d["ar"],3),"h":d["h"],"g":[round(x,2) for x in d["g"]]})
    b.close()
json.dump({"D":D,"T":T},open("tiptpl.json","w")); print(len(D),len(T), sorted(set(d["ch"] for d in D)))
