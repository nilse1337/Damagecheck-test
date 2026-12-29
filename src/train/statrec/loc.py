"""statloc: the model that finds the CHARACTER STAT window in a photo, however crooked, turned or out of focus it is (Niels 29 Dec: learn from this
kind of photo, no rules). For every spot in the picture it says: is this the window, and which place of the window's fixed layout is it. statLoc in
statrec.js lays the perspective through all those spots.
usage: python3 loc.py make <pc meta.json> <out.npz> <N> <seed>   made-up bad photos of the clean PC captures
       python3 loc.py real <photos.json> <out.npz> <copies> <seed>   real photos with a known window (photos.json: path, corners on a w wide picture), held differently
       python3 loc.py train <out.onnx> <a.npz,b.npz,...> <minutes>  (env INIT=ckpt.pt LR=..)
29 Dec 2026: first round 4 x `make` 3000 and 22 minutes on 4 cores; second round with real photos, see README."""
import sys, os, json, random, glob, time, math
import numpy as np, cv2
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../..')
S, G = 256, 64   # picture and answer size
LAY = np.float32([[0, 0], [736, 0], [736, 556], [0, 556]]); SHAPE = np.float32([[0, 0], [368, 0], [368, 113], [736, 113], [736, 556], [0, 556]])
U = random.uniform
persp = lambda H, p: cv2.perspectiveTransform(np.float32(p)[None], H)[0]

def camera(w, h, W, H, lo, hi):
    """a camera held anyhow: turned, from the side, near or far. w × h (the flat screen part) → a W × H picture"""
    a, tx, ty = np.deg2rad([random.gauss(0, 9) if random.random() < 0.8 else U(-35, 35), U(-38, 38), U(-38, 38)]); f = U(1.0, 2.2)
    Rx = np.array([[1, 0, 0], [0, math.cos(tx), -math.sin(tx)], [0, math.sin(tx), math.cos(tx)]]); Ry = np.array([[math.cos(ty), 0, math.sin(ty)], [0, 1, 0], [-math.sin(ty), 0, math.cos(ty)]])
    Rz = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]])
    P = (Rz @ Rx @ Ry @ (np.array([[-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0]]) / w).T).T; z = P[:, 2] + f; q = P[:, :2] / z[:, None]
    q -= q.min(0); q *= W * U(lo, hi) / q[:, 0].max(); e = q.max(0)
    if e[1] > H: q *= H / e[1] * U(0.8, 1.05); e = q.max(0)
    over = 0.07   # a little of it may fall off the picture
    return (q + [U(-over * e[0], W - e[0] * (1 - over)) if W > e[0] * (1 - 2 * over) else 0, U(-over * e[1], H - e[1] * (1 - over)) if H > e[1] * (1 - 2 * over) else 0]).astype(np.float32)

def spoil(o):
    """light, tint, focus that differs over the picture, shake, noise, jpeg"""
    h, w = o.shape[:2]; o = o.astype(np.float32); yy, xx = np.mgrid[0:h, 0:w].astype(np.float32); d = U(0, 6.28); g = (xx / w - 0.5) * math.cos(d) + (yy / h - 0.5) * math.sin(d) + 0.5
    if random.random() < 0.7:   # partly out of focus
        b = cv2.GaussianBlur(o, (0, 0), U(0.8, 3.5) * w / 512); m = np.clip((g - U(0, 0.7)) * U(1, 4), 0, 1)[..., None]; o = o * (1 - m) + b * m
    if random.random() < 0.5: o = cv2.GaussianBlur(o, (0, 0), U(0.3, 1.8) * w / 512)
    if random.random() < 0.3:
        L = random.randint(3, 11); k = np.zeros((L, L), np.float32); k[L // 2] = 1; k = cv2.warpAffine(k, cv2.getRotationMatrix2D((L / 2, L / 2), U(0, 180), 1), (L, L)); o = cv2.filter2D(o, -1, k / max(1e-6, k.sum()))
    warm = U(0, 0.45) if random.random() < 0.5 else 0   # an orange screen
    o *= np.float32([U(0.75, 1.15) * (1 - warm), U(0.85, 1.1) * (1 - warm * 0.4), U(0.85, 1.25)])
    o = 255 * np.clip(((o - 128) * U(0.55, 1.2) + 128 + U(-45, 35)) / 255, 0, 1) ** U(0.7, 1.4)
    o *= (1 - U(0, 0.5) * g)[..., None]
    if random.random() < 0.35: x, y, s = U(0, w), U(0, h), U(0.08, 0.4) * w; o += U(30, 130) * np.exp(-((xx - x) ** 2 + (yy - y) ** 2) / (2 * s * s))[..., None]
    if random.random() < 0.4: o += (np.sin(xx * U(0.3, 2) + yy * U(-1, 1)) * U(0, 14))[..., None] * np.float32([U(-1, 1), U(-1, 1), U(-1, 1)])   # screen pattern
    o += np.random.normal(0, U(1, 9), o.shape); o = np.clip(o, 0, 255).astype(np.uint8)
    return cv2.imdecode(cv2.imencode(".jpg", o, [cv2.IMWRITE_JPEG_QUALITY, random.randint(35, 92)])[1], 1)

def answer(H, size):
    """per spot of the G × G answer: x, y in the layout (0..1), inside the window or not. H: layout → picture of `size` pixels"""
    c = (np.arange(G) + 0.5) * size / G; X, Y = np.meshgrid(c, c); q = cv2.perspectiveTransform(np.stack([X, Y], -1).reshape(1, -1, 2).astype(np.float64), np.linalg.inv(H))[0].reshape(G, G, 2)
    m = np.zeros((G * 4, G * 4), np.uint8); cv2.fillPoly(m, [np.int32(persp(H, SHAPE) * G * 4 / size)], 1); m = m[2::4, 2::4]
    return np.concatenate([q / [736, 556], m[..., None]], -1).astype(np.float32)

def make(meta, N, seed):
    random.seed(seed); np.random.seed(seed); L = [x for x in json.load(open(meta)) if x.get("corners") and (x.get("score") or 0) > 0.3]; T = 512
    bg = []   # the game around the window: the site's own map pictures, on a sky
    for p in random.sample(sorted(glob.glob(os.path.join(ROOT, "maps/*.webp"))), 70) + glob.glob(os.path.join(ROOT, "*.webp")):
        b = cv2.imread(p, cv2.IMREAD_UNCHANGED)
        if b is None or min(b.shape[:2]) < 200: continue
        k = min(1, 1400 / max(b.shape[:2])); b = cv2.resize(b, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); sky = np.full(b.shape[:2] + (3,), [U(60, 255), U(60, 250), U(20, 240)], np.float32) * np.linspace(1, U(0.5, 1), len(b))[:, None, None]
        a = b[..., 3:] / 255.0 if b.shape[2] == 4 else 1; bg.append((b[..., :3] * a + sky * (1 - a)).astype(np.uint8))
    I, A = [], []
    for n in range(N):
        x = random.choice(L); win = cv2.imread(x["path"]); Hl = cv2.getPerspectiveTransform(LAY, np.float32(x["corners"])); h, w = win.shape[:2]
        k = U(1.25, 3.2); SW, SH = int(w * k), int(h * k * U(0.75, 1.3)); SH = max(SH, int(h * 1.08)); b = random.choice(bg)   # the game screen around it
        if random.random() < 0.5:
            f = U(0.4, 1); bh, bw = b.shape[:2]; y0, x0 = int(U(0, bh * (1 - f))), int(U(0, bw * (1 - f))); b = b[y0:y0 + int(bh * f), x0:x0 + int(bw * f)]
        scr = cv2.resize(b, (SW, SH)); ox, oy = int(U(0, SW - w)), int(U(0, SH - h)); m = np.zeros((h, w), np.uint8); cv2.fillPoly(m, [np.int32(persp(Hl, SHAPE))], 1)
        for _ in range(random.randint(0, 3)):   # other windows with coloured bars, that are not it
            c = tuple(random.choice([(150, 60, 210), (60, 180, 190), (190, 140, 60), (235, 235, 235)])); a0, b0 = int(U(0, SW)), int(U(0, SH)); cv2.rectangle(scr, (a0, b0), (a0 + int(U(30, 220)), b0 + int(U(12, 60))), c, -1)
        scr[oy:oy + h, ox:ox + w][m > 0] = win[m > 0]
        if random.random() < 0.05: scr = cv2.resize(b, (SW, SH)); none = True
        else: none = False
        near = random.random() < 0.5   # half: a photo of the window itself; half: of the whole screen
        W, HH = (T, T) if random.random() < 0.3 else (int(T * U(0.5, 0.8)), T) if random.random() < 0.6 else (T, int(T * U(0.5, 0.8)))
        q = camera(w if near else SW, h if near else SH, W, HH, *((0.55, 1.05) if near else (0.8, 1.7)))
        src = np.float32([[ox, oy], [ox + w, oy], [ox + w, oy + h], [ox, oy + h]]) if near else np.float32([[0, 0], [SW, 0], [SW, SH], [0, SH]]); M = cv2.getPerspectiveTransform(src, q)
        wall = np.full((HH, W, 3), [U(0, 120), U(0, 120), U(0, 120)], np.float32); s2 = cv2.GaussianBlur(scr, (0, 0), 0.6 * max(1, SW / W / 1.5)) if SW > W * 1.3 and not near else scr
        o = cv2.warpPerspective(s2, M, (W, HH), flags=cv2.INTER_LINEAR).astype(np.float32); mk = cv2.warpPerspective(np.ones((SH, SW), np.float32), M, (W, HH))[..., None]; o = o * mk + wall * (1 - mk)
        o = spoil(o); Hw = M @ np.array([[1, 0, ox], [0, 1, oy], [0, 0, 1.0]]) @ Hl
        if random.random() < 0.25: o, Hw = shot(scr, np.array([[1, 0, ox], [0, 1, oy], [0, 0, 1.0]]) @ Hl, (ox, oy, w, h))
        put(I, A, o, Hw, none)
    return I, A

def put(I, A, o, H, none=False):
    """letterboxed to S × S (top left), as statLoc does"""
    h, w = o.shape[:2]; k = S / max(h, w); t = np.zeros((S, S, 3), np.uint8); r = cv2.resize(o, (max(1, round(w * k)), max(1, round(h * k))), interpolation=cv2.INTER_AREA); t[:r.shape[0], :r.shape[1]] = r
    a = answer(np.diag([k, k, 1]) @ H, S); g = S // G; a[-(-r.shape[0] // g):, :, 2] = 0; a[:, -(-r.shape[1] // g):, 2] = 0   # only what is in the picture
    if none: a[..., 2] = 0
    if a[..., 2].sum() < 25 and not none: return
    I.append(t); A.append(np.float16(np.clip(a, -20, 20)))
    if none: return
    # the second look: cut out straight by a first find that is a bit off, up to a row or so (statLoc does the same)
    c = persp(H, LAY); u = np.linalg.norm(c[1] - c[0]) / 736 * random.choice([4, 12, 25, 45]); H1 = cv2.getPerspectiveTransform(LAY, np.float32(c + np.random.normal(0, u * 0.5, (4, 2)) + np.random.normal(0, u * 0.7, (1, 2))))
    K = np.array([[0.8, 0, 24], [0, 0.8, 24], [0, 0, 1.0]]) @ np.linalg.inv(H1); r = cv2.warpPerspective(o, K, (637, 498), borderValue=(128, 128, 128))
    t = np.zeros((S, S, 3), np.uint8); t[:200] = cv2.resize(r, (S, 200), interpolation=cv2.INTER_AREA); a = answer(np.diag([S / 637, 200 / 498, 1]) @ K @ H, S); a[50:, :, 2] = 0
    # what was not in the photo is grey here: no window there
    q = (np.arange(G) + 0.5) * S / G; X, Y = np.meshgrid(q * 637 / S, q * 498 / 200); z = cv2.perspectiveTransform(np.stack([X, Y], -1).reshape(1, -1, 2), np.linalg.inv(K))[0].reshape(G, G, 2); a[..., 2] *= (z[..., 0] > 0) & (z[..., 1] > 0) & (z[..., 0] < w) & (z[..., 1] < h)
    I.append(t); A.append(np.float16(np.clip(a, -20, 20)))

def shot(scr, H, win):
    """a screenshot from the gallery: straight, often cut off on a side, small, overexposed (HDR) or squeezed by a chat app"""
    ox, oy, w, h = win; SH, SW = scr.shape[:2]; cut = lambda n: n * (U(0.02, 0.25) if random.random() < 0.3 else -U(0, 0.3))
    x0, y0, x1, y1 = max(0, ox + cut(w)), max(0, oy + cut(h)), min(SW, ox + w - cut(w)), min(SH, oy + h - cut(h))
    if random.random() < 0.15: x1 = min(x1, ox + w * U(0.48, 0.52))   # only the left half
    k = U(180, 1000) / (x1 - x0); W, HH = int((x1 - x0) * k), int((y1 - y0) * k); M = np.array([[k, 0, -x0 * k], [0, k, -y0 * k], [0, 0, 1.0]])
    o = cv2.warpPerspective(scr, M, (W, HH), flags=cv2.INTER_AREA if k < 1 else cv2.INTER_CUBIC).astype(np.float32)
    if random.random() < 0.3: o = o * U(1.1, 1.7) + U(-10, 20)
    return cv2.imdecode(cv2.imencode(".jpg", np.clip(o, 0, 255).astype(np.uint8), [cv2.IMWRITE_JPEG_QUALITY, random.randint(30, 95)])[1], 1), M @ H

def real(meta, N, seed):
    random.seed(seed); np.random.seed(seed); I, A = [], []
    for x in json.load(open(meta)):
        im = cv2.imread(x["path"]); k = min(1, 1000 / max(im.shape[:2])); im = cv2.resize(im, None, fx=k, fy=k, interpolation=cv2.INTER_AREA); h, w = im.shape[:2]
        H = np.diag([w / x["w"], h / x["h"], 1]) @ cv2.getPerspectiveTransform(LAY, np.float32(x["corners"])); put(I, A, im, H); c = persp(H, LAY)
        for n in range(N):
            W, HH = random.choice([(512, 512), (340, 512), (512, 360), (290, 512)])
            # the whole photo held differently, or a part of it around the window (sometimes cutting a bit off)
            m = np.ptp(c, 0) * U(-0.06, 0.5); b = [max(0, c[:, 0].min() - m[0]), max(0, c[:, 1].min() - m[1]), min(w, c[:, 0].max() + m[0]), min(h, c[:, 1].max() + m[1])] if random.random() < 0.6 else [0, 0, w, h]
            M = cv2.getPerspectiveTransform(np.float32([[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]]), camera(b[2] - b[0], b[3] - b[1], W, HH, 0.7, 1.3))
            put(I, A, spoil(cv2.warpPerspective(im, M, (W, HH), flags=cv2.INTER_AREA, borderValue=(U(0, 90),) * 3)), M @ H)
    return I, A

def model():
    import torch, torch.nn as nn, torch.nn.functional as F
    def blk(i, o, s=1, d=1): return nn.Sequential(nn.Conv2d(i, i, 3, s, d, d, groups=i, bias=False), nn.BatchNorm2d(i), nn.Conv2d(i, o, 1, bias=False), nn.BatchNorm2d(o), nn.ReLU())
    class Res(nn.Module):
        def __init__(s, c, d=1): super().__init__(); s.a = blk(c, c, 1, d); s.b = blk(c, c)
        def forward(s, x): return x + s.b(s.a(x))
    class Net(nn.Module):
        def __init__(s):
            super().__init__(); s.i = nn.Sequential(nn.Conv2d(3, 24, 3, 2, 1, bias=False), nn.BatchNorm2d(24), nn.ReLU())
            s.d1 = nn.Sequential(blk(24, 48, 2), Res(48)); s.d2 = nn.Sequential(blk(48, 96, 2), Res(96)); s.d3 = nn.Sequential(blk(96, 160, 2), Res(160), Res(160)); s.d4 = nn.Sequential(blk(160, 224, 2), Res(224), Res(224, 2), Res(224, 2))
            s.u3, s.u2, s.u1 = nn.Conv2d(224, 160, 1), nn.Conv2d(160, 96, 1), nn.Conv2d(96, 64, 1); s.k1 = nn.Conv2d(48, 64, 1); s.r3, s.r2, s.r1 = Res(160), Res(96), nn.Sequential(Res(64), Res(64)); s.o = nn.Conv2d(64, 3, 1)
        def forward(s, x):
            a = s.d1(s.i(x)); b = s.d2(a); c = s.d3(b); d = s.d4(c); up = lambda t: F.interpolate(t, scale_factor=2, mode="nearest")
            c = s.r3(c + up(s.u3(d))); b = s.r2(b + up(s.u2(c))); return s.o(s.r1(s.k1(a) + up(s.u1(b))))   # B, (x, y, window?), 64, 64
    return Net()

def corners(y):
    """one answer (3, G, G) → the layout → picture perspective (as statLoc does) or None"""
    p = 1 / (1 + np.exp(-y[2])); ys, xs = np.where(p > 0.5)
    if len(ys) < 40: return None
    a = np.stack([y[0][ys, xs] * 736, y[1][ys, xs] * 556], -1); b = np.stack([(xs + 0.5) * S / G, (ys + 0.5) * S / G], -1); H, _ = cv2.findHomography(np.float32(a), np.float32(b), cv2.RANSAC, 2.0); return H

def train(out, files, minutes):
    import torch, torch.nn.functional as F
    torch.set_num_threads(4); torch.set_flush_denormal(True); torch.manual_seed(1); np.random.seed(1); Z = [np.load(f) for f in files.split(",")]; I = np.concatenate([z["i"] for z in Z]); A = np.concatenate([z["a"] for z in Z]); n = len(I); hold = np.arange(0, n, 40); tr = np.setdiff1d(np.arange(n), hold)
    net = model(); LR = float(os.environ.get("LR", "3e-3")); print(n, "pictures", sum(p.numel() for p in net.parameters()), "weights", flush=True)
    if os.environ.get("INIT"): net.load_state_dict(torch.load(os.environ["INIT"]))
    net = net.to(memory_format=torch.channels_last); opt = torch.optim.AdamW(net.parameters(), LR, weight_decay=1e-3); BS = 32; t0 = time.time(); T = minutes * 60; ep = st = 0; tl = []
    X = lambda ix: torch.tensor(I[ix][..., ::-1].copy()).permute(0, 3, 1, 2).float().div(127.5).sub(1).contiguous(memory_format=torch.channels_last)
    while time.time() - t0 < T:
        ix = np.sort(np.random.choice(tr, BS, False)); f = (time.time() - t0) / T
        for g in opt.param_groups: g["lr"] = LR * (min(1, st / 200) * 0.5 * (1 + math.cos(math.pi * f)) + 0.005)
        x, a = X(ix), torch.tensor(A[ix].astype(np.float32)).permute(0, 3, 1, 2); y = net(x * (0.85 + 0.3 * torch.rand(BS, 1, 1, 1)) + 0.2 * (torch.rand(BS, 3, 1, 1) - 0.5)); m = a[:, 2:]
        loss = F.binary_cross_entropy_with_logits(y[:, 2:], m) + 8 * (F.smooth_l1_loss(y[:, :2], a[:, :2], reduction="none", beta=0.02) * m).sum() / m.sum().clamp(min=1)
        e = (y[:, :2] - a[:, :2]) * m; loss = loss + 4 * (e.sum((2, 3)) / m.sum((2, 3)).clamp(min=1)).abs().mean()   # the whole window a bit off puts a value in the wrong row
        opt.zero_grad(); loss.backward(); torch.nn.utils.clip_grad_norm_(net.parameters(), 5); opt.step(); st += 1; tl.append(loss.item())
        if st % 250 == 0: test(net, X, A, hold[:300]); print("step %d loss %.4f %ds" % (st, np.mean(tl[-250:]), time.time() - t0), flush=True); torch.save(net.state_dict(), out + ".pt")
    net.eval(); torch.save(net.state_dict(), out + ".pt"); test(net, X, A, hold)
    torch.onnx.export(net, torch.zeros(1, 3, S, S), out, input_names=["x"], output_names=["y"], opset_version=17, dynamo=False); print("saved", os.path.getsize(out))

def test(net, X, A, ix):
    """how far off the corners end up, in rows of the window (36 units): under 0.3 every value sits in its own field"""
    import torch
    net.eval(); e = []
    with torch.no_grad(): Y = np.concatenate([net(X(ix[i:i + 50])).numpy() for i in range(0, len(ix), 50)])
    c = (np.arange(G) + 0.5) * S / G; P = np.stack(np.meshgrid(c, c), -1)
    for y, a in zip(Y, A[ix].astype(np.float32)):
        m = a[..., 2] > 0
        if not m.any(): continue
        H = corners(y); d = 9
        if H is not None: q = cv2.perspectiveTransform((a[..., :2][m] * [736, 556])[None].astype(np.float64), H)[0]; w = np.sqrt(max(1, m.sum()) * 16 / (736 * 556)) * 36; d = np.percentile(np.linalg.norm(q - P[m], axis=1), 90) / w
        e.append(d)
    e = np.array(e); print("held out: within 0.3 row %.3f, 0.15 row %.3f, median %.3f" % ((e < 0.3).mean(), (e < 0.15).mean(), np.median(e)), end="  ", flush=True); net.train()

if __name__ == "__main__":
    if sys.argv[1] == "train": train(sys.argv[2], sys.argv[3], float(sys.argv[4]))
    else: cv2.setNumThreads(1); I, A = globals()[sys.argv[1]](sys.argv[2], int(sys.argv[4]), int(sys.argv[5])); np.savez(sys.argv[3], i=np.stack(I), a=np.stack(A)); print(len(I))
