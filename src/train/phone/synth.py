# synthetic stat cells: glyphs cut from real (already black/white) phone cells of the TRAINING photos, put together into
# new random values in the formats of the stat window. Glyphs of one photo stay together (same size and look).
import json, sys, random, os, re
import numpy as np
from PIL import Image
sys.path.insert(0, "/home/claude/tr/scripts"); from common import gt_for, TEST, usable
random.seed(int(sys.argv[2]) if len(sys.argv) > 2 else 3)
N = int(sys.argv[1]) if len(sys.argv) > 1 else 3000
OUT = os.environ.get("SYNTH_OUT", "/home/claude/tr/gt_synth"); os.makedirs(OUT, exist_ok=True)
m = json.load(open("/home/claude/tr/cells/meta.json"))
bank = {}   # photo -> char -> [ (glyph array, top offset, height of line) ]
for x in m:
    if TEST.match(x["photo"]) or not usable(x) or x["cell"] == "name": continue
    lab = gt_for(x["photo"])[x["cell"]]
    a = np.array(Image.open(f"/home/claude/tr/cells/{x['n']}.png").convert("L")) < 128
    cols = a.any(0); segs = []; i = 0
    while i < len(cols):
        if cols[i]:
            j = i
            while j < len(cols) and cols[j]: j += 1
            segs.append((i, j)); i = j
        else: i += 1
    if len(segs) != len(lab): continue   # characters touch or break apart: no clean cut
    rows = a.any(1); top = int(np.argmax(rows)); bot = len(rows) - int(np.argmax(rows[::-1]))
    for ch, (s0, s1) in zip(lab, segs):
        g = a[:, s0:s1]; r = g.any(1); t0 = int(np.argmax(r)); t1 = len(r) - int(np.argmax(r[::-1]))
        bank.setdefault((x["photo"], round((bot - top) / 3)), {}).setdefault(ch, []).append((g[t0:t1], t0 - top, bot - top, s1 - s0))
need = set("0123456789")
photos = [p for p, b in bank.items() if len(set(b) & need) >= 6]
print("glyph groups:", len(photos))
def num(lo, hi): return str(random.randint(lo, hi))
def value():
    k = random.choice(["n", "n", "hp", "hp", "exp", "stat", "stat", "att", "pct", "pct"])
    if k == "n": return num(0, random.choice([9, 99, 999, 2000]))
    if k == "hp": a = int(num(50, random.choice([999, 9999, 30000]))); return f"{random.randint(1, a)}/{a}" if random.random() < 0.5 else f"{a}/{a}"
    if k == "exp": return f"{num(0, random.choice([9999, 999999, 99999999]))}({num(0, 99)}%)"
    if k == "stat": b = int(num(4, 999)); o = int(num(0, 150)); return f"{b+o}({b}+{o})" if o or random.random() < 0.3 else str(b)
    if k == "att": a = int(num(1, 2000)); return f"{a}-{a + random.randint(0, 400)}"
    return f"{num(0, 300)}%"
n = 0
while n < N:
    p = random.choice(photos); b = bank[p]; s = value()
    if any(c not in b for c in s): continue
    gl = [random.choice(b[c]) for c in s]
    H = max(g[2] for g in gl); gap = max(1, round(H * random.uniform(0.08, 0.2)))
    W = sum(g[0].shape[1] for g in gl) + gap * (len(gl) - 1)
    pad = 12; img = np.zeros((H + 2 * pad + 4, W + 2 * pad), bool); x0 = pad
    for (g, off, _, w) in gl:
        y = pad + max(0, off); hh = min(g.shape[0], img.shape[0] - y); img[y:y + hh, x0:x0 + w] |= g[:hh]; x0 += w + gap
    Image.fromarray(np.where(img, 0, 255).astype(np.uint8)).save(f"{OUT}/s{n:05d}.png"); open(f"{OUT}/s{n:05d}.gt.txt", "w").write(s + "\n"); n += 1
print("synthetic", n)
