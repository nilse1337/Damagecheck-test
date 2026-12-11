# real tooltip lines (training split only): every scale variant on disk + extra rescales of the 100% screenshot,
# prepared like the site does, line boxes found with Tesseract, matched to the known text
import json, glob, os, io, random, subprocess, sys
from PIL import Image
sys.path.insert(0, "/home/claude/train"); from prep import prep
from evalocr import ed
random.seed(5)
GT = json.load(open("/home/claude/train/evalgt.json"))
EXTRA = json.load(open("/home/claude/train/extragt.json")) if os.path.exists("/home/claude/train/extragt.json") else {}
TRAIN = sys.argv[1].split(",")
OUT = "/home/claude/train/gt_real"; os.makedirs(OUT, exist_ok=True)
n = 0
def lines_of(png):
    tsv = subprocess.run(["tesseract", png, "-", "--psm", "6", "--tessdata-dir", "/usr/share/tesseract-ocr/5/tessdata", "-l", "eng", "tsv"], capture_output=True, text=True).stdout
    L = {}
    for row in tsv.split("\n")[1:]:
        f = row.split("\t")
        if len(f) < 12 or f[0] != "5" or not f[11].strip(): continue
        key = (f[2], f[3], f[4]); x, y, w, h = map(int, f[6:10])
        a = L.setdefault(key, [10**9, 10**9, 0, 0, []]); a[0] = min(a[0], x); a[1] = min(a[1], y); a[2] = max(a[2], x + w); a[3] = max(a[3], y + h); a[4].append(f[11])
    return [(v[0], v[1], v[2], v[3], " ".join(v[4])) for v in L.values()]
def take(img_path, gt, tag):
    global n
    prep(img_path, "/tmp/rp.png"); g = Image.open("/tmp/rp.png")
    for x0, y0, x1, y1, txt in lines_of("/tmp/rp.png"):
        best = min(gt, key=lambda s: ed(s, txt[-len(s) - 2:] if len(txt) > len(s) + 2 else txt))
        tail = txt[-len(best) - 2:] if len(txt) > len(best) + 2 else txt
        if ed(best, tail) > max(3, len(best) * 0.35): continue
        # the line box from Tesseract may start at junk on the left: keep it, the label teaches to ignore it
        pad = 6; c = g.crop((max(0, x0 - pad), max(0, y0 - pad), min(g.width, x1 + pad + 4), min(g.height, y1 + pad)))
        name = f"{OUT}/{tag}_{n:05d}"; c.save(name + ".png"); open(name + ".gt.txt", "w").write(best + "\n"); n += 1
for base in TRAIN:
    gt = EXTRA.get(base) or GT.get(base)
    for f in glob.glob(f"/home/claude/work/tt/{base}*.png") + glob.glob(f"/home/claude/work/tt/{base}*.jp*g"):
        if "_full" in f: continue
        stem = os.path.basename(f).split(".")[0]
        if stem != base and not stem.startswith(base + "_"): continue
        take(f, gt, stem)
    src = Image.open(f"/home/claude/work/tt/{base}.png").convert("RGB")
    for k in range(14):   # more resolutions than the files on disk: 0.9×–2.6×, smooth or blocky, sometimes JPEG
        s = random.uniform(0.9, 2.6); im = src.resize((round(src.width * s), round(src.height * s)), random.choice([Image.BILINEAR, Image.BICUBIC, Image.LANCZOS, Image.NEAREST]))
        if random.random() < 0.4:
            b = io.BytesIO(); im.save(b, "JPEG", quality=random.randint(55, 92)); im = Image.open(io.BytesIO(b.getvalue())).convert("RGB")
        im.save("/tmp/aug.png"); take("/tmp/aug.png", gt, f"{base}_a{k}")
print("real lines", n)
