# character error rate of a model on the real tooltips at every scale/quality variant
import json, sys, glob, os, subprocess
sys.path.insert(0, "/home/claude/train"); from prep import prep
GT = json.load(open("/home/claude/train/evalgt.json"))
def ed(a, b):
    m, n = len(a), len(b); prev = list(range(n + 1))
    for i in range(1, m + 1):
        cur = [i] + [0] * n
        for j in range(1, n + 1): cur[j] = min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] != b[j - 1]))
        prev = cur
    return prev[n]
def run(model, tdir, files):
    tot = err = 0; per = {}
    for f in files:
        base = os.path.basename(f).split("_")[0].replace(".png", "").replace(".jpeg", "").replace(".jpg", "")
        if base not in GT: continue
        prep(f, "/tmp/ev.png")
        txt = subprocess.run(["tesseract", "/tmp/ev.png", "-", "--psm", "6", "--tessdata-dir", tdir, "-l", model], capture_output=True, text=True).stdout
        lines = [l.strip() for l in txt.split("\n") if l.strip()]
        e = 0; t = 0
        for g in GT[base]:
            best = min((ed(g, l[k:k + len(g) + 3].strip()) for l in lines for k in range(0, max(1, len(l) - len(g) + 4))), default=len(g))
            e += min(best, len(g)); t += len(g)
        per[os.path.basename(f)] = round(e / t * 100, 1); tot += t; err += e
    return err / tot * 100, per
if __name__ == "__main__":
    model, tdir = sys.argv[1], sys.argv[2]
    files = sorted(glob.glob("/home/claude/work/tt/*"))
    cer, per = run(model, tdir, files)
    print(f"{model}: CER {cer:.2f}%  over {len(per)} images")
    if len(sys.argv) > 3: print(per)
