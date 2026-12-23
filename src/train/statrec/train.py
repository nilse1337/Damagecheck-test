"""Small CRNN-CTC that reads one stat-window field strip (gray, 32 px tall).
usage: python3 train.py out.onnx train.tsv[,more.tsv] [epochs] [samples per epoch] [phone eval tsv]
tsv lines: strip.png \t field \t text. Held out: every 10th source capture."""
import sys, random, re, os, time
import numpy as np, cv2, torch, torch.nn as nn, torch.nn.functional as F

ALPHA = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ()+-/%.,' "
C2I = {c: i + 1 for i, c in enumerate(ALPHA)}
H, W = 32, 256

def load(paths):
    rows = []
    for p in paths:
        for l in open(p, encoding="utf-8"):
            f, k, t = l.rstrip("\n").split("\t")
            if any(c not in C2I for c in t): continue
            im = cv2.imread(f, cv2.IMREAD_GRAYSCALE)
            if im is None: continue
            src = re.sub(r"_\d\d__.*|__.*", "", os.path.basename(f))   # s1_012_03 -> s1_012 (one capture)
            cap = src.split("_")[1] if src.startswith("s") and "_" in src else src
            rows.append((im, t, cap))
    return rows

def prep(im, aug):
    h, w = im.shape
    if aug:
        # misfit of the layout: shift / crop left & right, scale, tiny rotate, contrast, blur, noise, invert never
        x0 = random.randint(-6, 6); x1 = random.randint(-8, 12)
        a, b = max(0, x0), min(w, w + x1)
        im = im[:, a:b] if b - a > 20 else im
        if x0 < 0: im = np.pad(im, ((0, 0), (-x0, 0)), mode="edge")
        if x1 > 0: im = np.pad(im, ((0, 0), (0, x1)), mode="edge")
        dy = random.uniform(-2.5, 2.5); s = random.uniform(0.88, 1.12)
        M = np.float32([[1, random.uniform(-0.04, 0.04), 0], [0, s, dy + h * (1 - s) / 2]])
        im = cv2.warpAffine(im, M, (im.shape[1], h), borderMode=cv2.BORDER_REPLICATE)
        im = cv2.resize(im, (max(16, int(im.shape[1] * random.uniform(0.85, 1.15))), h))
        if random.random() < 0.3: im = cv2.GaussianBlur(im, (0, 0), random.uniform(0.4, 1.2))
        im = im.astype(np.float32)
        im = (im - im.mean()) * random.uniform(0.6, 1.3) + im.mean() + random.uniform(-20, 20)
        im += np.random.normal(0, random.uniform(0, 6), im.shape)
    im = norm(im.astype(np.float32))
    out = np.zeros((H, W), np.float32) + im[:, -3:].mean()
    out[:, :min(W, im.shape[1])] = im[:, :W]
    return out

def norm(im):
    lo, hi = np.percentile(im, 2), np.percentile(im, 98)
    return np.clip((im - lo) / max(8.0, hi - lo), 0, 1) * 2 - 1

class Net(nn.Module):
    def __init__(s):
        super().__init__()
        def blk(i, o): return nn.Sequential(nn.Conv2d(i, o, 3, padding=1, bias=False), nn.BatchNorm2d(o), nn.ReLU())
        s.f = nn.Sequential(blk(1, 32), nn.MaxPool2d(2), blk(32, 64), nn.MaxPool2d(2), blk(64, 96), blk(96, 96), nn.MaxPool2d((2, 1)),
                            blk(96, 128), blk(128, 128), nn.MaxPool2d((2, 1)), blk(128, 160), nn.MaxPool2d((2, 1)))   # 32 -> 1 tall, W/4 wide
        s.rnn = nn.LSTM(160, 96, bidirectional=True, batch_first=True)
        s.o = nn.Linear(192, len(ALPHA) + 1)
    def forward(s, x):                       # x: B,1,32,W  -> B,T,C (log-probs)
        y = s.f(x).squeeze(2).permute(0, 2, 1)
        y, _ = s.rnn(y)
        return F.log_softmax(s.o(y), -1)

def decode(lp):
    best = lp.argmax(-1).tolist(); out = []; prev = 0
    for b in best:
        if b != prev and b: out.append(ALPHA[b - 1])
        prev = b
    return "".join(out)

if __name__ == "__main__":
    torch.set_num_threads(4); random.seed(1); np.random.seed(1); torch.manual_seed(1)
    rows = load(sys.argv[2].split(",")) if not os.environ.get("EVAL_ONLY") else []; EP = int(sys.argv[3]) if len(sys.argv) > 3 else 12
    PER = int(sys.argv[4]) if len(sys.argv) > 4 else 0
    ph = load([sys.argv[5]]) if len(sys.argv) > 5 else []
    caps = sorted(set(r[2] for r in rows)); hold = set(caps[::10])
    tr = [r for r in rows if r[2] not in hold]; va = [r for r in rows if r[2] in hold]
    print(len(tr), "train", len(va), "val", flush=True)
    net = Net(); LR = float(os.environ.get("LR", "2e-3"))
    if os.environ.get("INIT"): net.load_state_dict(torch.load(os.environ["INIT"]))   # go on from a checkpoint (fine-tune)
    if os.environ.get("EVAL_ONLY"):   # just score a checkpoint on the phone set (the retrain Action compares old and new)
        net.eval(); ok = 0
        with torch.no_grad():
            for i in range(0, len(ph), 256):
                b = ph[i:i + 256]; lp = net(torch.tensor(np.stack([prep(r[0], False) for r in b]))[:, None]); ok += sum(decode(lp[j]) == b[j][1] for j in range(len(b)))
        print("PHONE %.4f %d" % (ok / max(1, len(ph)), len(ph))); sys.exit(0)
    opt = torch.optim.AdamW(net.parameters(), LR, weight_decay=1e-4)
    BS = 64; NB = (PER or len(tr)) // BS; steps = EP * NB; sch = torch.optim.lr_scheduler.OneCycleLR(opt, LR, total_steps=steps)
    ctc = nn.CTCLoss(zero_infinity=True)
    def evaluate(va):
        net.eval(); ok = 0
        with torch.no_grad():
            for i in range(0, len(va), 256):
                b = va[i:i + 256]; x = torch.tensor(np.stack([prep(r[0], False) for r in b]))[:, None]
                lp = net(x)
                ok += sum(decode(lp[j]) == b[j][1] for j in range(len(b)))
        net.train(); return ok / max(1, len(va))
    st = 0; t0 = time.time()
    for ep in range(EP):
        random.shuffle(tr); tl = 0
        for i in range(0, NB * BS, BS):
            b = tr[i:i + BS]
            x = torch.tensor(np.stack([prep(r[0], True) for r in b]))[:, None]
            tg = [torch.tensor([C2I[c] for c in r[1]]) for r in b]
            lp = net(x).permute(1, 0, 2)
            loss = ctc(lp, torch.cat(tg), torch.full((len(b),), lp.shape[0], dtype=torch.long), torch.tensor([len(t) for t in tg]))
            opt.zero_grad(); loss.backward(); nn.utils.clip_grad_norm_(net.parameters(), 5); opt.step()
            if st < steps - 1: sch.step()
            st += 1; tl += loss.item()
        print("ep %d loss %.3f val %.4f phone %.4f  %ds" % (ep, tl / NB, evaluate(va), evaluate(ph), time.time() - t0), flush=True)
        torch.save(net.state_dict(), sys.argv[1] + ".pt")
    net.eval()
    torch.onnx.export(net, torch.zeros(1, 1, H, W), sys.argv[1], input_names=["x"], output_names=["y"],
                      dynamic_axes={"x": {0: "b", 3: "w"}, "y": {0: "b", 1: "t"}}, opset_version=17, dynamo=False)
    print("saved", os.path.getsize(sys.argv[1]))
