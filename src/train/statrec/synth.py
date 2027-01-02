"""Fake phone photos of clean PC stat-window captures: the screen's pixel grid (moiré), a tilted / turned camera,
white balance, glare, blur, noise and JPEG. usage: python3 synth.py pc_meta.json outdir N [seed]"""
import sys, os, json, random, glob
import numpy as np, cv2
from loc import camera
from cut import FIELDS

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
    pts = cv2.perspectiveTransform(np.float32([[[115, 65], [352, 65], [352, 96], [115, 96]]]), Hl)[0]
    x0, y0 = int(pts[0][0]), int(pts[0][1]); x1, y1 = int(pts[2][0]), int(pts[2][1])
    reg = win[y0:y1, x0:x1].astype(np.float32); g = reg.mean(2)
    bgv = np.median(g); dark = g < bgv - 50
    if dark.sum() < 20: return None
    ys, xs = np.where(dark); tx, ty = xs.min(), ys.min()
    hgt = np.percentile(ys, 95) - ty + 1; sc = max(1, int(round(hgt / 9.5)))
    if not 8.5 <= hgt / sc <= 12.5 or abs((y1 - y0) / 15.5 - sc) > 0.25: return None   # not the name's letters that were measured
    col = np.median(reg[dark], 0)
    bgc = np.median(reg[~dark], 0)
    out = win.copy(); out[y0:y1, x0:x1] = bgc.astype(np.uint8)
    x = tx
    for ch in name:
        if ch not in FONT: continue
        off, rows, left, adv = FONT[ch]; rows = rows.split("|")   # left, adv: Arial's own spacing, so "ty" and "ry" touch like in the game
        for r, row in enumerate(rows):
            for c, v in enumerate(row):
                if v == "#":
                    yy = y0 + ty + (off + r) * sc; xx = x0 + x + (left + c) * sc
                    out[yy:yy + sc, xx:xx + sc] = col.astype(np.uint8)
        x += adv * sc
    if x0 + x > x1: return None
    return out

NUM = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "numfont.json")))   # the window's own digits, cell by cell from the clean captures
def rand_value(k):
    n = lambda a, b: random.randint(10 ** (a - 1) if a > 1 else 0, 10 ** random.randint(a, b) - 1); some = lambda s, p=0.35: s if random.random() < p else ""
    if k in ("hp", "mp"): m = n(2, 4); return "%d/%d" % (m if random.random() < 0.5 else random.randint(0, m), m)
    if k == "exp": return "%d (%d%%)" % (n(2, 7), random.randint(0, 99))
    if k in ("str", "dex", "int", "luk"): a, b = n(1, 3), n(1, 2); return "%d (%d+%d)" % (a + b, a, b) if random.random() < 0.6 and b else "%d" % a
    if k == "attack": a = n(1, 3); return "%d - %d" % (a, a + n(1, 3))
    if k in ("critRate", "critDamage", "speed", "jump"): return "%d%%" % (random.randint(1, 60) if k == "critRate" else random.randint(100, 199)) + some(" (+%d%%)" % random.randint(1, 60), 0.2)
    return "%d" % (random.randint(1, 200) if k == "level" else n(1, 3)) + (some(" (+%d)" % random.randint(1, 150)) if k not in ("level", "fame") else "")

def renumber(win, Hl, k, text):
    """paint another number over a value field of a clean capture (in place), exactly like the game draws it. False = the field was left alone"""
    r = FIELDS[k]; p = cv2.perspectiveTransform(np.float32([[[r[0] + 4, r[1] + 3], [r[2] - (75 if k in ("hp", "mp") else 4), r[3] - 1]]]), Hl)[0].astype(int)
    reg = win[p[0][1]:p[1][1], p[0][0]:p[1][0]]; g = reg.astype(np.float32).mean(2)
    if not g.size: return False
    dark = g < np.median(g) - 50; ys, xs = np.where(dark); sc = round((r[3] - r[1]) * np.linalg.norm(Hl[:2, 1]) / 16)
    if len(ys) < 10 or sc < 1 or sum(len(NUM[c].split("|")[0]) if c in NUM else 3 for c in text) * sc + xs.min() > reg.shape[1] or ys.min() + 9 * sc > reg.shape[0]: return False
    col = np.median(reg[dark], 0); reg[:] = np.median(reg[~dark], 0); x, y = xs.min() - sc, ys.min()
    for c in text:
        if c == " ": x += 3 * sc; continue
        m = np.array([[v == "#" for v in q] for q in NUM[c].split("|")]).repeat(sc, 0).repeat(sc, 1); x -= sc * (c == "/")   # the slash leans one cell over its neighbours
        x0 = max(0, x); m = m[:reg.shape[0] - y, x0 - x:]; reg[y:y + m.shape[0], x0:x0 + m.shape[1]][m] = col; x += (len(NUM[c].split("|")[0]) - (c == "/")) * sc
    return True

def degrade(win, bg, rnd):
    random.seed(rnd); np.random.seed(rnd % (2**31))
    H0, W0 = win.shape[:2]
    if random.random() < 0.2:   # a screenshot from the gallery: small, squeezed, sometimes overexposed (HDR)
        k = random.uniform(0.42, 1.3); o = cv2.resize(win, None, fx=k, fy=k, interpolation=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC).astype(np.float32)
        if random.random() < 0.3: o = o * random.uniform(1.1, 1.7) + random.uniform(-10, 20)
        ok, enc = cv2.imencode(".jpg", np.clip(o, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, random.randint(30, 95)]); return enc, np.diag([k, k, 1.0])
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
    bad = random.random() < 0.5   # really badly held (Niels 29 Dec): turned, from the side, partly out of focus
    if bad: dst = camera(sw, sh, OW, OH, 0.4, 1.0)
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
    if bad and random.random() < 0.7:
        d = random.uniform(0, 6.28); m = np.clip(((xx / OW - 0.5) * np.cos(d) + (yy / OH - 0.5) * np.sin(d) + 0.5 - random.uniform(0, 0.7)) * random.uniform(1, 4), 0, 1)[..., None]
        out = out * (1 - m) + cv2.GaussianBlur(out, (0, 0), random.uniform(1, 4)) * m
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
            tx = {}; w2 = w2.copy()   # half of the numbers become others, or it learns the values of the few players it has seen
            for k in FIELDS:
                if k not in ("name", "job1", "job2") and random.random() < 0.5:
                    t = rand_value(k)
                    if renumber(w2, Hl, k, t): tx[k] = t
            random.seed(rnd + 7)
            enc, Hc = degrade(w2, bg, rnd)
            f = os.path.join(outd, "s%d_%03d_%02d.jpg" % (seed, i, n)); open(f, "wb").write(enc.tobytes())
            # layout -> photo: the capture's own fit (clean PC picture) then the fake camera
            lst.append({"name": nm, "texts": tx, "id": "s%d_%03d_%02d" % (seed, i, n), "path": os.path.abspath(f), "src": x["id"], "H": (Hc @ Hl).tolist()})
    json.dump(lst, open(os.path.join(outd, "list.json"), "w")); print(len(lst))
