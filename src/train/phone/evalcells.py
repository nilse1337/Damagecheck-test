# exact-match rate of a model on the labelled test cells (same psm / whitelist as the site), via the tesseract CLI
import json, sys, subprocess, os
os.environ["OMP_THREAD_LIMIT"] = "1"
from concurrent.futures import ThreadPoolExecutor
sys.path.insert(0, "/home/claude/tr/scripts"); from common import gt_for, TEST, usable, ed
model_dir, lang = sys.argv[1], sys.argv[2]; split = sys.argv[3] if len(sys.argv) > 3 else "test"
m = json.load(open("/home/claude/tr/cells/meta.json"))
xs = [x for x in m if usable(x) and (bool(TEST.match(x["photo"])) == (split == "test"))]
def run(x):
    r = subprocess.run(["tesseract", f"/home/claude/tr/cells/{x['n']}.png", "-", "--psm", str(x["psm"]), "--tessdata-dir", model_dir, "-l", lang,
                        "-c", f"tessedit_char_whitelist={x['wl']}", "-c", "user_defined_dpi=300"], capture_output=True, text=True)
    return r.stdout.strip()
with ThreadPoolExecutor(4) as ex: outs = list(ex.map(run, xs))
ok = sum(o == gt_for(x["photo"])[x["cell"]] for o, x in zip(outs, xs)); cer = sum(ed(o, gt_for(x["photo"])[x["cell"]]) for o, x in zip(outs, xs)) / sum(len(gt_for(x["photo"])[x["cell"]]) for x in xs)
per = {}
for o, x in zip(outs, xs): a = per.setdefault(x["cell"], [0, 0]); a[0] += o == gt_for(x["photo"])[x["cell"]]; a[1] += 1
print(f"{lang} {split}: exact {ok}/{len(xs)} = {ok/len(xs):.1%}  CER {cer:.1%}"); print(" ".join(f"{k}:{a[0]}/{a[1]}" for k, a in per.items()))
