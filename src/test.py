import sys,json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--allow-file-access-from-files"])
    pg=b.new_page(); pg.goto("file:///home/claude/work/harness.html")
    for f in sys.argv[1:]:
        r=pg.evaluate(f"async()=>{{const r=await run('{f}'); delete r._glyphs; return r}}")
        print(f, json.dumps(r["raw"])); print(json.dumps(r["values"]))
    b.close()
