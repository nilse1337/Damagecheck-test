# the real value cells of the training photos (not the held-out ones) with their ground truth -> <out>/<n>.png + .gt.txt
import json, os, shutil, sys
sys.path.insert(0, "/home/claude/tr/scripts"); from common import gt_for, TEST, usable
OUT = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/tr/gt_real"; os.makedirs(OUT, exist_ok=True)
m = json.load(open("/home/claude/tr/cells/meta.json")); n = 0
for x in m:
    if TEST.match(x["photo"]) or not usable(x): continue
    shutil.copy(f"/home/claude/tr/cells/{x['n']}.png", f"{OUT}/{x['n']}.png")
    open(f"{OUT}/{x['n']}.gt.txt", "w").write(gt_for(x["photo"])[x["cell"]] + "\n"); n += 1
print("real cells", n)
