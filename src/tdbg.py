import sys,json
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--allow-file-access-from-files"])
    pg=b.new_page(); pg.goto("file:///home/claude/work/tharness.html")
    for f in sys.argv[1:]:
        r=pg.evaluate(f"async()=>await run('{f}')")
        print(f, [(l["label"], [(d["ch"], d["h"], round(d["ar"],2)) for d in (l.get("dbg") or [])]) for l in r["lines"] if l.get("dbg")])
    b.close()
