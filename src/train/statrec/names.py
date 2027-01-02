"""Name strips only: a made-up name in the game's font and spacing painted over the clean PC captures, then shrunk, stretched or smoothed
the way players' screenshots are. usage: python3 names.py pc_meta.json outdir N out.tsv [seed]   (N = names per capture)"""
import sys, os, json, random
import numpy as np, cv2
import synth
from cut import strips, nudge, FIELDS, CORN

for k in [k for k in FIELDS if k != "name"]: del FIELDS[k]
if __name__ == "__main__":
    meta = json.load(open(sys.argv[1])); outd = sys.argv[2]; N = int(sys.argv[3]); random.seed(int(sys.argv[5]) if len(sys.argv) > 5 else 1); np.random.seed(random.randrange(1 << 30))
    os.makedirs(outd, exist_ok=True); rows = []
    LOOK = "tylirfjvITLYJ1"   # narrow letters that touch or look alike
    for i, m in enumerate(meta):
        im = cv2.imread(m["path"]); H = cv2.getPerspectiveTransform(CORN, np.float32(m["corners"]))
        if im is None: continue
        for n in range(N):
            name = synth.rand_name()
            if random.random() < 0.4: name = "".join(random.choice(LOOK) if random.random() < 0.6 else c for c in name)
            if random.random() < 0.3: name = name[:random.randint(3, 5)]
            w = synth.rename(im, H, name)
            if w is None: continue
            z = 1 if random.random() < 0.15 else random.uniform(0.5, 1.5); a = random.uniform(0.94, 1.06); S = np.diag([z * a, z, 1.0])
            w = cv2.resize(w, None, fx=z * a, fy=z, interpolation=random.choice([cv2.INTER_LINEAR, cv2.INTER_AREA, cv2.INTER_CUBIC, cv2.INTER_NEAREST]))
            if random.random() < 0.3: w = cv2.GaussianBlur(w, (0, 0), random.uniform(0.3, 0.9))
            g = w.astype(np.float32); g = g[..., 2] * 0.3 + g[..., 1] * 0.59 + g[..., 0] * 0.11
            f = os.path.join(outd, "s9%d_%03d_%02d__name.png" % (N, i, n)); cv2.imwrite(f, strips(g, nudge(S @ H, 0.0025))["name"]); rows.append("%s\tname\t%s\n" % (os.path.abspath(f), name))
    open(sys.argv[4], "w").writelines(rows); print(len(rows))
