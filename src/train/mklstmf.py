# line image + .gt.txt  ->  .box (WordStr) + .lstmf  (what lstmtraining reads)
import glob, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
src = sys.argv[1] if len(sys.argv) > 1 else "/home/claude/train/gt"
def one(png):
    base = png[:-4]
    if os.path.exists(base + ".lstmf"): return base + ".lstmf"
    t = open(base + ".gt.txt").read().strip()
    w, h = Image.open(png).size
    with open(base + ".box", "w") as f:
        f.write(f"WordStr 0 0 {w} {h} 0 #{t}\n")
        f.write(f"\t {w} 0 {w + 1} 1 0\n")
    subprocess.run(["tesseract", png, base, "--psm", "13", "lstm.train"], capture_output=True)
    return base + ".lstmf" if os.path.exists(base + ".lstmf") else None
pngs = sorted(glob.glob(src + "/*.png"))
with ThreadPoolExecutor(2) as ex: res = [r for r in ex.map(one, pngs) if r]
import random; random.seed(0); random.shuffle(res)
n = max(1, len(res) // 20)
open("/home/claude/train/list.eval", "w").write("\n".join(res[:n]) + "\n")
open("/home/claude/train/list.train", "w").write("\n".join(res[n:]) + "\n")
print("lstmf", len(res), "train", len(res) - n, "eval", n)
