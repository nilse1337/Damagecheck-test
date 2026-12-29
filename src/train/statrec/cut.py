"""Cut every value field out of a photo the way statStrips (statrec.js) does, from a known layout->photo homography,
optionally with the corners nudged (a slightly wrong fit). usage: python3 cut.py list.json outdir [jitter copies]"""
import sys, os, json, random
import numpy as np, cv2

P = [[16, y, 111, (y + 51 if i == 1 else y + 30)] for i, y in enumerate([65, 101, 158, 194, 230, 265, 301])]
K = [[16, y, 111, y + 30] for y in [349, 385, 421, 457]]
B = [[388, 135 + 36 * i, 509, 165 + 36 * i] for i in range(10)]
FIELDS = {}
for k, t in zip(["name", "job", "level", "hp", "mp", "exp", "fame"], P): FIELDS[k] = [113, t[1] - 1, 357, t[3] + 1]
for k, t in zip(["str", "dex", "int", "luk"], K): FIELDS[k] = [113, t[1] - 1, 300, t[3] + 1]
for k, t in zip(["attack", "wdef", "magic", "mdef", "accuracy", "evasion", "critRate", "critDamage", "speed", "jump"], B): FIELDS[k] = [511, t[1] - 1, 724, t[3] + 1]
j = FIELDS.pop("job"); FIELDS["job1"] = [j[0], j[1], j[2], j[1] + 31]; FIELDS["job2"] = [j[0], j[1] + 28, 300, j[3]]
CORN = np.float32([[0, 0], [736, 0], [736, 556], [0, 556]])

def strips(gray, H):
    out = {}
    for k, r in FIELDS.items():
        hh = 32; ww = max(8, round((r[2] - r[0]) / (r[3] - r[1]) * hh))
        a = cv2.perspectiveTransform(np.float32([[[r[0], r[1]], [r[0], r[3]]]]), H)[0]
        sc = np.hypot(*(a[1] - a[0])) / hh; ss = 2 if sc > 1.6 else 1
        u = (np.arange(ww * ss) + 0.5) / ss; v = (np.arange(hh * ss) + 0.5) / ss
        U, V = np.meshgrid(r[0] + u * (r[2] - r[0]) / ww, r[1] + v * (r[3] - r[1]) / hh)
        pts = cv2.perspectiveTransform(np.stack([U, V], -1).reshape(1, -1, 2).astype(np.float32), H)[0].reshape(hh * ss, ww * ss, 2)
        s = cv2.remap(gray, pts[..., 0] - 0.5, pts[..., 1] - 0.5, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
        if ss > 1: s = cv2.resize(s, (ww, hh), interpolation=cv2.INTER_AREA)
        out[k] = np.clip(s, 0, 255).astype(np.uint8)
    return out

def nudge(H, amt):
    c = cv2.perspectiveTransform(CORN[None], H)[0]; w = np.linalg.norm(c[1] - c[0])
    c2 = c + np.random.normal(0, amt * w, c.shape) + np.random.normal(0, amt * w * 0.7, (1, 2))
    return cv2.getPerspectiveTransform(CORN, c2.astype(np.float32))

if __name__ == "__main__":
    lst = json.load(open(sys.argv[1])); outd = sys.argv[2]; J = int(sys.argv[3]) if len(sys.argv) > 3 else 1
    os.makedirs(outd, exist_ok=True); meta = []
    for x in lst:
        im = cv2.imread(x["path"]).astype(np.float32); gray = im[..., 2] * 0.3 + im[..., 1] * 0.59 + im[..., 0] * 0.11
        H = np.array(x["H"])
        for jn in range(J + 1):
            Hj = H if jn == 0 else nudge(H, 0.006)
            ss = []
            for k, s in strips(gray, Hj).items():
                f = "%s_%d__%s.png" % (x["id"], jn, k); cv2.imwrite(os.path.join(outd, f), s); ss.append({"k": k, "f": f})
            meta.append({"id": "%s_%d" % (x["id"], jn), "src": x["src"], "name": x.get("name"), "texts": x.get("texts", {}), "strips": ss})
    json.dump(meta, open(os.path.join(outd, "meta.json"), "w")); print(len(meta))
