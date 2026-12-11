import json,sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--allow-file-access-from-files"])
    pg=b.new_page(); pg.goto("file:///home/claude/work/harness.html")
    out=[]
    for f in sys.argv[1:]:
        r=pg.evaluate(f"async()=>{{const r=await run('{f}'); return r.job}}")
        print(f, "line1", r["line1"], "sub", len(r["sub"]), [round(g["gap"],2) for g in r["sub"]])
        if len(r["sub"])==18:
            for g,ch in zip(r["sub"],"WIZARD-FIRE/POISON"): out.append({"ch":ch,"ar":round(g["ar"],2),"g":[round(v,2) for v in g["grid"]]})
    json.dump(out,open("jobtpl.json","w"))
    b.close()
