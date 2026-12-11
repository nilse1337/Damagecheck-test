import json,sys
from playwright.sync_api import sync_playwright
truth={"level":"70","hp":"884/1454","mp":"2666/2666","exp":"246192(11%)","fame":"19","str":"5(4+1)","dex":"5(4+1)","int":"348(313+35)","luk":"50(49+1)",
"attack":"47-63","wdef":"181","magic":"276","mdef":"238","accuracy":"141","evasion":"21","critRate":"7%","critDamage":"127%","speed":"100%","jump":"100%"}
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--allow-file-access-from-files"])
    pg=b.new_page(); pg.goto("file:///home/claude/work/harness.html")
    r=pg.evaluate("""async()=>{const res=await run('sample.png'); const g={}; for(const[k,v] of Object.entries(res._glyphs)) g[k]=v.glyphs.map(x=>({grid:x.grid,ar:x.ar,ch:x.ch})); return {found:res.found, raw:res.raw, g}}""")
    print(r["found"]); 
    tpl={}
    for k,t in truth.items():
        gl=r["g"].get(k,[])
        big=[x for x in gl]
        print(k, len(gl), len(t), r["raw"].get(k))
        if len(gl)==len(t):
            for x,ch in zip(gl,t):
                if ch in "0123456789()%/":
                    tpl.setdefault(ch,[]).append(x)
    # average templates
    out=[]
    for ch,lst in sorted(tpl.items()):
        n=len(lst); g=[round(sum(x["grid"][i] for x in lst)/n,2) for i in range(len(lst[0]["grid"]))]
        out.append({"ch":ch,"ar":round(sum(x["ar"] for x in lst)/n,3),"g":g})
    json.dump(out,open("templates.json","w")); print("templates",[t["ch"] for t in out])
    b.close()
