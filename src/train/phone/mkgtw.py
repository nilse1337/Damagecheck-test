# warped cells -> gt_warp (png + gt.txt), skipping held-out photos
import json, os, shutil, sys, re
sys.path.insert(0, "/home/claude/tr/scripts")
import common
src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
m = json.load(open(f"{src}/meta.json"))
from PIL import Image
n = 0
for x in m:
    if common.TEST.match(x["photo"]) or re.match(r"^(liam|buff|tijger_)", x["photo"]): continue
    G = common.gt_for(x["photo"])
    if x["cell"] not in G or x["cell"] == "job": continue
    w, h = Image.open(f"{src}/{x['n']}.png").size
    if w < 45: continue
    g, t = G[x["cell"]], x["text"]
    if t and common.ed(t, g) > max(2, len(g) * 0.6) and any(common.ed(t, v) < common.ed(t, g) for k, v in G.items() if k != x["cell"]): continue
    shutil.copy(f"{src}/{x['n']}.png", f"{dst}/w_{x['n']}.png")
    open(f"{dst}/w_{x['n']}.gt.txt", "w").write(G[x["cell"]] + "\n"); n += 1
print("gt cells", n)
