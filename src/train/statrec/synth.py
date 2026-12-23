"""Fake phone photos of clean PC stat-window captures: the screen's pixel grid (moiré), a tilted / turned camera,
white balance, glare, blur, noise and JPEG. usage: python3 synth.py pc_meta.json outdir N [seed]"""
import sys, os, json, random, glob
import numpy as np, cv2

def screen_grid(img, u):
    # each game pixel shown by u×u screen pixels with an R|G|B stripe pattern and a dark gap
    h, w = img.shape[:2]; U = max(3, int(round(u)))
    big = cv2.resize(img, (w * U, h * U), interpolation=cv2.INTER_NEAREST).astype(np.float32)
    pat = np.zeros((U, U, 3), np.float32) + 0.35
    third = max(1, U // 3)
    for c in range(3): pat[:, c * third:(c + 1) * third, 2 - c] = 1.0   # BGR stripes
    pat[-1:, :, :] *= 0.55
    tile = np.tile(pat, (h, w, 1))
    s = random.uniform(0.25, 0.75)   # how strong the grid shows
    return np.clip(big * ((1 - s) + s * tile * 1.6), 0, 255)

FONT = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "namefont.json")))
NAMES = []
def rand_name():
    r = random.random()
    if NAMES and r < 0.3: return random.choice(NAMES)
    n = random.randint(4, 12); A = "abcdefghijklmnopqrstuvwxyz"
    out = "".join(random.choice(A.upper() if (i == 0 and random.random() < 0.7) or random.random() < 0.15 else A) for i in range(n))
    if random.random() < 0.35: k = random.randint(1, 3); out = out[:n - k] + "".join(random.choice("0123456789") for _ in range(k))
    return out

def rename(win, Hl, name):
    """paint another name over the NAME field of a clean capture, in the game's name font (Arial 12 px, no smoothing)"""
    pts = cv2.perspectiveTransform(np.float32([[[117, 66], [350, 66], [350, 94], [117, 94]]]), Hl)[0]
    x0, y0 = int(pts[0][0]), int(pts[0][1]); x1, y1 = int(pts[2][0]), int(pts[2][1])
    reg = win[y0:y1, x0:x1].astype(np.float32); g = reg.mean(2)
    bgv = np.median(g); dark = g < bgv - 50
    if dark.sum() < 20: return None
    ys, xs = np.where(dark); tx, ty = xs.min(), ys.min()
    hgt = np.percentile(ys, 95) - ty + 1; sc = max(1, int(round(hgt / 9.5)))
    col = np.median(reg[dark], 0)
    bgc = np.median(reg[~dark], 0)
    out = win.copy(); out[y0:y1, x0:x1] = bgc.astype(np.uint8)
    x = tx
    for ch in name:
        if ch not in FONT: continue
        off, rows = FONT[ch]; rows = rows.split("|")
        for r, row in enumerate(rows):
            for c, v in enumerate(row):
                if v == "#":
                    yy = y0 + ty + (off + r) * sc; xx = x0 + x + c * sc
                    out[yy:yy + sc, xx:xx + sc] = col.astype(np.uint8)
        x += (len(rows[0]) + 1) * sc
    if x0 + x > x1: return None
    return out

def degrade(win, bg, rnd):
    random.seed(rnd); np.random.seed(rnd % (2**31))
    H0, W0 = win.shape[:2]
    scr = screen_grid(win, random.uniform(3, 4.5)) if random.random() < 0.8 else cv2.resize(win, None, fx=3, fy=3, interpolation=cv2.INTER_NEAREST).astype(np.float32)
    sh, sw = scr.shape[:2]; U = sw / W0
    # camera picture size and where the window lands
    OW = random.choice([1600, 1800, 2000, 2200]); OH = int(OW * random.uniform(0.62, 0.85))
    ww = OW * random.uniform(0.45, 0.95); wh = ww * H0 / W0 * random.uniform(0.95, 1.05)
    if wh > OH * 0.95: k = OH * 0.95 / wh; ww *= k; wh *= k
    x0 = random.uniform(0, OW - ww); y0 = random.uniform(0, OH - wh)
    j = lambda: random.uniform(-0.04, 0.04)
    dst = np.float32([[x0 + j() * ww, y0 + j() * wh], [x0 + ww + j() * ww, y0 + j() * wh], [x0 + ww + j() * ww, y0 + wh + j() * wh], [x0 + j() * ww, y0 + wh + j() * wh]])
    ang = np.deg2rad(random.uniform(-4, 4)); c = dst.mean(0); R = np.array([[np.cos(ang), -np.sin(ang)], [np.sin(ang), np.cos(ang)]])
    dst = ((dst - c) @ R.T + c).astype(np.float32)
    src = np.float32([[0, 0], [sw, 0], [sw, sh], [0, sh]])
    M = cv2.getPerspectiveTransform(src, dst)
    # background: another game screen, behind
    b = cv2.resize(bg, (OW, OH), interpolation=cv2.INTER_LINEAR).astype(np.float32)
    # downscaling the grid without smoothing first is what makes the moiré
    warped = cv2.warpPerspective(scr, M, (OW, OH), flags=cv2.INTER_LINEAR if random.random() < 0.6 else cv2.INTER_AREA)
    mask = cv2.warpPerspective(np.ones((sh, sw), np.float32), M, (OW, OH), flags=cv2.INTER_LINEAR)[..., None]
    out = warped * mask + b * (1 - mask)
    # white balance, exposure, contrast, gamma
    out *= np.array([random.uniform(0.75, 1.15), random.uniform(0.85, 1.1), random.uniform(0.85, 1.3)], np.float32)[None, None, :]
    out = (out - 128) * random.uniform(0.7, 1.15) + 128 + random.uniform(-25, 25)
    out = 255 * np.clip(out / 255, 0, 1) ** random.uniform(0.75, 1.3)
    # vignette + glare
    yy, xx = np.mgrid[0:OH, 0:OW].astype(np.float32)
    r = ((xx - OW / 2) ** 2 + (yy - OH / 2) ** 2) / (OW / 2) ** 2
    out *= (1 - random.uniform(0, 0.35) * r)[..., None]
    if random.random() < 0.4:
        gx, gy, gs = random.uniform(0, OW), random.uniform(0, OH), random.uniform(0.1, 0.4) * OW
        out += random.uniform(30, 110) * np.exp(-((xx - gx) ** 2 + (yy - gy) ** 2) / (2 * gs * gs))[..., None]
    # blur (focus / shake), noise, JPEG
    s = random.uniform(0, 2.2)
    if s > 0.3: out = cv2.GaussianBlur(out, (0, 0), s)
    if random.random() < 0.25:
        L = random.randint(3, 9); k = np.zeros((L, L), np.float32); k[L // 2, :] = 1 / L
        k = cv2.warpAffine(k, cv2.getRotationMatrix2D((L / 2, L / 2), random.uniform(0, 180), 1), (L, L)); k /= max(1e-6, k.sum())
        out = cv2.filter2D(out, -1, k)
    out += np.random.normal(0, random.uniform(1, 9), out.shape).astype(np.float32)
    out = np.clip(out, 0, 255).astype(np.uint8)
    q = random.randint(45, 92)
    ok, enc = cv2.imencode(".jpg", out, [cv2.IMWRITE_JPEG_QUALITY, q])
    return enc, M @ np.diag([U, U, 1.0])   # capture pixel -> photo pixel

if __name__ == "__main__":
    meta = json.load(open(sys.argv[1])); outd = sys.argv[2]; N = int(sys.argv[3]); seed = int(sys.argv[4]) if len(sys.argv) > 4 else 1
    os.makedirs(outd, exist_ok=True)
    bgs = glob.glob(os.path.join(os.environ.get("DEBUG_REPO", "/home/user/damagecheck-debug"), "reports/*/photo-2.jpg"))
    bgi = [cv2.imread(p) for p in bgs]; bgi = [b for b in bgi if b is not None and b.shape[1] >= 1000]
    lst = []
    NAMES.extend(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../test/name_truth.json"))).values())
    for i, x in enumerate(meta):
        win = cv2.imread(x["path"])
        if win is None or not x.get("corners"): continue
        for n in range(N):
            rnd = seed * 100000 + i * 100 + n
            random.seed(rnd); bg = random.choice(bgi)
            nm = None; w2 = win
            Hl = cv2.getPerspectiveTransform(np.float32([[0, 0], [736, 0], [736, 556], [0, 556]]), np.float32(x["corners"]))
            if random.random() < 0.75:
                nm = rand_name(); w3 = rename(win, Hl, nm)
                if w3 is None: nm = None
                else: w2 = w3
            random.seed(rnd + 7)
            enc, Hc = degrade(w2, bg, rnd)
            f = os.path.join(outd, "s%d_%03d_%02d.jpg" % (seed, i, n)); open(f, "wb").write(enc.tobytes())
            # layout -> photo: the capture's own fit (clean PC picture) then the fake camera
            lst.append({"name": nm, "id": "s%d_%03d_%02d" % (seed, i, n), "path": os.path.abspath(f), "src": x["id"], "H": (Hc @ Hl).tolist()})
    json.dump(lst, open(os.path.join(outd, "list.json"), "w")); print(len(lst))
