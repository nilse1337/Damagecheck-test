import sys,json
from playwright.sync_api import sync_playwright
from PIL import Image
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--allow-file-access-from-files"])
    pg=b.new_page(); pg.goto("file:///home/claude/work/tharness.html")
    crops=[]
    for f in sys.argv[1:]:
        r=pg.evaluate(f"async()=>await run('{f}')")
        ic=r.get("icon"); print(f, ic)
        if ic:
            im=Image.open(f).convert("RGB").crop((ic["x"],ic["y"],ic["x"]+ic["w"],ic["y"]+ic["h"])).resize((96,96))
            crops.append(im)
    b.close()
sheet=Image.new("RGB",(100*len(crops),100),(40,40,40))
for i,c in enumerate(crops): sheet.paste(c,(i*100+2,2))
sheet.save("/tmp/icons.png")
