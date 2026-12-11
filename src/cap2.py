import json,sys
from playwright.sync_api import sync_playwright
truth={"level":"70","hp":"884/1454","mp":"2666/2666","exp":"246192(11%)","fame":"19","str":"5(4+1)","dex":"5(4+1)","int":"348(313+35)","luk":"50(49+1)",
"attack":"47-63","wdef":"181","magic":"276","mdef":"238","accuracy":"141","evasion":"21","critRate":"7%","critDamage":"127%","speed":"100%","jump":"100%"}
files=sys.argv[1:]
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--allow-file-access-from-files"])
    pg=b.new_page(); pg.goto("file:///home/claude/work/harness.html")
    out=[]
    for f in files:
        r=pg.evaluate(f"""async()=>{{const res=await run('{f}'); const g={{}}; for(const[k,v] of Object.entries(res._glyphs)) g[k]=v.glyphs.map(x=>({{grid:x.grid,ar:x.ar,ch:x.ch}})); return {{found:res.found, g}}}}""")
        bad=[]
        for k,t in truth.items():
            gl=r["g"].get(k,[])
            if len(gl)!=len(t): bad.append((k,len(gl),len(t))); continue
            for x,ch in zip(gl,t):
                if ch in "0123456789()%/": out.append({"ch":ch,"ar":round(x["ar"],3),"g":[round(v,2) for v in x["grid"]]})
        print(f, r["found"], "seg-mismatch:", bad)
    # dedupe near-identical
    ded=[]
    for t in out:
        if not any(d["ch"]==t["ch"] and sum((a-b)**2 for a,b in zip(d["g"],t["g"]))<0.3 for d in ded): ded.append(t)
    json.dump(ded,open("templates.json","w")); print("templates", len(ded))
    b.close()
