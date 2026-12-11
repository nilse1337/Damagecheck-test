# Synthetic MSCW item-tooltip text lines for fine-tuning Tesseract.
# Renders tooltips in Chromium (Arial-compatible font), at every UI scale MSCW / Windows display scaling can give,
# then applies the same preprocessing the site uses (grayscale, inverted, scaled to ~48px line pitch) and cuts the lines.
import json, random, io, os, sys, glob
from PIL import Image, ImageFilter
from playwright.sync_api import sync_playwright

random.seed(int(sys.argv[2]) if len(sys.argv) > 2 else 1)
N_TIPS = int(sys.argv[1]) if len(sys.argv) > 1 else 50
OUT = sys.argv[3] if len(sys.argv) > 3 else "/home/claude/train/gt"; os.makedirs(OUT, exist_ok=True)
ITEMS = [it[0] for it in json.load(open("/home/claude/work/items.json"))]
TYPES = ["Hat","Top","Overall","Bottom","Gloves","Shoes","Cape","Shield","Earrings","One-Handed Sword","One-Handed Axe","One-Handed Blunt Weapon",
         "Two-Handed Sword","Two-Handed Axe","Two-Handed Blunt Weapon","Spear","Polearm","Wand","Staff","Bow","Crossbow","Dagger","Claw","Face Accessory","Eye Accessory","Pendant","Belt","Medal"]
SPEEDS = ["Fastest","Faster","Fast","Normal","Slow","Slower","Slowest"]
STATS = ["STR","DEX","INT","LUK","HP","MP","Weapon Attack","Magic Attack","Weapon Def.","Magic Def.","Accuracy","Avoidability","Speed","Jump","Critical Rate","Critical Damage"]
JOBS = ["BEGINNER","WARRIOR","MAGICIAN","BOWMAN","THIEF","PIRATE"]
BGS = [p for p in glob.glob("/home/claude/work/tt/*.png") + glob.glob("/home/claude/acc-sim/up/*.png")][:400]
SCALES = [0.8, 1.0, 1.0, 1.15, 1.25, 1.33, 1.5, 1.66, 1.75, 2.0, 2.25, 2.5]

def esc(s): return s.replace("&", "&amp;").replace("<", "&lt;")

def tooltip():
    """one tooltip: list of (html, ground-truth text)"""
    L = []
    nm = random.choice(ITEMS); plus = random.random() < 0.45
    t = nm + (f" (+{random.randint(1, 12)})" if plus else "")
    L.append((f'<div class="nm">{esc(t)}</div>', t))
    if random.random() < 0.35:
        t = random.choice(["Untradeable", "One-of-a-kind Item", "Cannot be traded", "Equip: Untradeable"])
        L.append((f'<div class="sub">{t}</div>', t))
    if random.random() < 0.4:
        for k in random.sample(["LEV", "STR", "DEX", "INT", "LUK", "FAM"], random.randint(1, 3)):
            v = random.randint(0, 120); t = f"REQ {k} : {v}"
            L.append((f'<div class="req">REQ {k} : {v}</div>', t))
    if random.random() < 0.25:
        js = random.sample(JOBS, random.randint(1, 5)); t = " ".join(js)
        L.append((f'<div class="job">{t}</div>', t))
    ty = random.choice(TYPES)
    L.append((f'<div class="ln"><i>•</i>Type: <b>{ty}</b></div>', f"Type: {ty}"))
    if random.random() < 0.5:
        sp = random.choice(SPEEDS); L.append((f'<div class="ln"><i>•</i>Attack Speed: <b>{sp}</b></div>', f"Attack Speed: {sp}"))
    for st in random.sample(STATS, random.randint(1, 6)):
        v = random.randint(1, 140); pct = "%" if st.startswith("Critical") and random.random() < 0.3 else ""
        if random.random() < 0.55:
            base = random.randint(0, v); add = v - base
            html = f'<div class="ln"><i>•</i>{st}: <b>+{v}{pct}</b> <span class="br">({base} <span class="up">+{add}</span>)</span></div>'
            t = f"{st}: +{v}{pct} ({base} +{add})"
        else:
            html = f'<div class="ln"><i>•</i>{st}: <b>+{v}{pct}</b></div>'; t = f"{st}: +{v}{pct}"
        L.append((html, t))
    if random.random() < 0.85:
        lab = random.choice(["Remaining Enhancements", "Remaining Enhancements", "Number of upgrades available"]); v = random.randint(0, 10)
        L.append((f'<div class="ln"><i>•</i>{lab}: <b>{v}</b></div>', f"{lab}: {v}"))
    return L

CSS = """
body{margin:0;background:#000}
#bg{position:absolute;inset:0;background-size:cover;filter:saturate(1.2)}
#tip{position:absolute;left:14px;top:12px;padding:8px 12px 10px;background:rgba(%d,%d,%d,%.2f);border:1px solid #c9d2ff55;border-radius:4px;
  font-family:%s;font-size:%dpx;letter-spacing:%.2fpx;color:VAL_COLOR;line-height:%dpx;-webkit-font-smoothing:antialiased;white-space:nowrap}
.nm{color:#ffb238;font-weight:700;font-size:%dpx}
.sub{color:#ff6b6b}
.req,.job{font-size:%dpx;color:#c8c8d8;letter-spacing:%.1fpx;font-family:%s}
.ln i{display:inline-block;width:3px;height:3px;background:#ff8a1e;transform:rotate(45deg);margin:0 5px 2px 1px;vertical-align:middle;color:transparent;overflow:hidden;font-size:1px}
b{color:#fff;font-weight:BOLD}.br{color:#c9c9d6}.up{color:#9ab4ff}
"""

def main():
    n = 0
    with sync_playwright() as p:
        b = p.chromium.launch()
        for ti in range(N_TIPS):
            lines = tooltip()
            fam = random.choice(['Arial'] * 8 + ['"Liberation Sans"', '"DejaVu Sans"'])
            fs = random.choice([11, 12, 12, 12, 13]); lh = fs + random.choice([5, 6, 7])
            navy = (random.randint(10, 35), random.randint(14, 40), random.randint(45, 95), random.uniform(0.62, 0.92))
            css = CSS % (navy + (fam, fs, random.uniform(-0.2, 0.4), lh, fs + 1, max(9, fs - 2), random.uniform(0, 1), random.choice(['Arial', '"DejaVu Sans Mono"', '"Liberation Mono"'])))
            css = css.replace("VAL_COLOR", random.choice(["#e9e9f2", "#fbe9d0", "#f4ecdf", "#ffffff", "#d9dce8"])).replace("BOLD", random.choice(["700", "700", "400"]))
            body = "".join(h for h, _ in lines)
            bgim = Image.open(random.choice(BGS)).convert("RGB")
            cw, ch = min(bgim.width, 520), min(bgim.height, 400); x0 = random.randint(0, bgim.width - cw); y0 = random.randint(0, bgim.height - ch)
            bgim = bgim.crop((x0, y0, x0 + cw, y0 + ch)); buf = io.BytesIO(); bgim.save(buf, "JPEG", quality=80)
            import base64; bg = "data:image/jpeg;base64," + base64.b64encode(buf.getvalue()).decode()
            sc = random.choice(SCALES); thin = random.random() < 0.5
            ctx = b.new_context(viewport={"width": 520, "height": 60 + lh * len(lines) + 40}, device_scale_factor=sc * (2 if thin else 1))
            pg = ctx.new_page()
            pg.set_content(f'<style>{css}</style><div id="bg" style="background-image:url({bg})"></div><div id="tip">{body}</div>')
            try: pg.wait_for_timeout(30)
            except Exception: pass
            boxes = pg.evaluate("()=>[...document.querySelectorAll('#tip > div')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height]})")
            png = pg.screenshot(); ctx.close()
            im = Image.open(io.BytesIO(png)).convert("RGB")
            if thin: im = im.resize((im.width // 2, im.height // 2), Image.BOX)
            if random.random() < 0.35:   # compressed screenshots
                q = random.randint(55, 92); buf = io.BytesIO(); im.save(buf, "JPEG", quality=q); im = Image.open(io.BytesIO(buf.getvalue())).convert("RGB")
            # the site: grayscale, inverted, scaled so the text pitch is ~48 px
            k = 48.0 / (lh * sc) * random.uniform(0.85, 1.15)
            g = im.convert("L").point(lambda v: 255 - v)
            g = g.resize((max(1, int(g.width * k)), max(1, int(g.height * k))), Image.LANCZOS)
            for (x, y, w, h), (_, t) in zip(boxes, lines):
                if not t.strip(): continue
                pad = 6
                X0, Y0 = max(0, int((x * sc) * k) - pad), max(0, int((y * sc) * k) - pad)
                X1, Y1 = int(((x + w) * sc) * k) + pad, int(((y + h) * sc) * k) + pad
                crop = g.crop((X0, Y0, min(g.width, X1), min(g.height, Y1)))
                name = f"{OUT}/s{sys.argv[2] if len(sys.argv) > 2 else 1}_{ti:05d}_{n:06d}"
                crop.save(name + ".png"); open(name + ".gt.txt", "w").write(t + "\n"); n += 1
        b.close()
    print("lines", n)

main()
