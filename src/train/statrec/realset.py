"""Value strips of real photos with known text and window (photos.json: path, corners on a w wide picture, truth), cut like cut.py: once exactly, the rest a
bit off. A field that is not in the photo has no text. usage: python3 realset.py photos.json outdir out.tsv [copies] [test: only what is in the photo, no copies]"""
import sys, os, json, random
import numpy as np, cv2
from cut import strips, nudge, FIELDS, CORN
lst = json.load(open(sys.argv[1])); outd = sys.argv[2]; J = int(sys.argv[4]) if len(sys.argv) > 4 else 0; os.makedirs(outd, exist_ok=True); rows = []
random.seed(4); np.random.seed(4)
for n, x in enumerate(lst):
    im = cv2.imread(x["path"]).astype(np.float32); h, w = im.shape[:2]; gray = im[..., 2] * 0.3 + im[..., 1] * 0.59 + im[..., 0] * 0.11; gray = np.pad(gray, 400, constant_values=128)
    H = np.array([[1, 0, 400], [0, 1, 400], [0, 0, 1.0]]) @ np.diag([w / x["w"], h / x["h"], 1]) @ cv2.getPerspectiveTransform(CORN, np.float32(x["corners"]))
    for j in range(J + 1):
        for k, s in strips(gray, H if not j else nudge(H, 0.004)).items():
            r = FIELDS[k]; q = cv2.perspectiveTransform(np.float32([[[r[0], r[1]], [r[0] + 60, r[3]]]]), H)[0] - 400; seen = (q[:, 0] > -2).all() and (q[:, 1] > -2).all() and (q[:, 0] < w + 2).all() and (q[:, 1] < h + 2).all()
            t = x["truth"].get(k) if seen else ""
            if t is None or (not seen and (s.std() > 1 or not J)): continue   # half in the picture: no use
            f = os.path.join(outd, "r%03d_%d__%s.png" % (n, j, k)); cv2.imwrite(f, s); rows.append((f, k, t))
open(sys.argv[3], "w").write("".join("\t".join(r) + "\n" for r in rows)); print(len(rows), sum(not r[2] for r in rows), "empty")
