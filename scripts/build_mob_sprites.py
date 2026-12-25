#!/usr/bin/env python3
"""Build one sprite sheet with an idle and a death animation of every monster on the site.

Pictures come from maplestory.io (GMS). For every monster in src/raw.js:
  - its GMS id: MOB_GMS in src/mapspawns.js, else looked up by name in maplestory.io's mob list
  - idle  = the "stand" animation (or "fly" / "move" when it has no stand)
  - death = "die1" (or "die")
Each animation is read from maplestory.io's animated GIF (frames lined up, with their timings).
When the single-frame PNGs fit those frames they are used instead, because the PNGs keep soft
edges and fade-outs that a GIF can't hold.

Every animation becomes one strip of equal-sized frames (cropped to what the animation uses), and
the strips are packed into mobs/sprites.webp (lossless). mobs/sprites.json tells the site where:
  {"t": "<UTC time>", "W": sheet width, "H": sheet height,
   "m": {"<site monster id>": {"i": [x, y, w, h, [ms per frame...]], "d": [...]}}}
Frame k of an animation is at (x + k*(w+GAP), y); GAP transparent pixels keep scaled frames from bleeding. "i" = idle, "d" = death, "dh" = last death frame that has not faded out yet (only when not the last; spare, the site does not use it now),
"io" / "do" = [x, y] of the monster's anchor point (feet, from the game data) in the idle / death frames: the site lines both up on it.

Run by .github/workflows/mobsprites.yml (by hand, or when this script changes).
"""
import io, json, os, re, sys, time, urllib.request, urllib.error
from datetime import datetime, timezone
from PIL import Image, ImageChops, ImageStat

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "mobs")
API = "https://maplestory.io/api/{v}"
VERSIONS = ["GMS/83", "GMS/95", "GMS/111", "GMS/176"]   # v83 first (the site's other pictures), newer GMS for monsters v83 doesn't have
UA = "damagecheck.it sprite builder"
PAUSE = 0.4
SHEET_W = 2048
GAP = 2
IDLE = ["stand", "fly", "move"]   # a one-frame stand (snails) is no animation: then fly / move first
DEATH = ["die1", "die", "die2"]
SHIFT = {("55", "d"): 24, ("59", "d"): 24}   # Raffle, Rafflesia: the game moves them far to the right while they die, out of the site's small box: pixels back to the left


def get(url, tries=3):
    for n in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
            time.sleep(PAUSE)
            return data
        except urllib.error.HTTPError as e:
            if e.code in (400, 404):
                return None
            time.sleep(2 + 3 * n)
        except Exception:
            time.sleep(2 + 3 * n)
    return None


def get_json(url):
    b = get(url)
    try:
        return json.loads(b) if b else None
    except ValueError:
        return None


def site_monsters():
    raw = open(os.path.join(ROOT, "src", "raw.js"), encoding="utf-8").read()
    rows = re.findall(r'\["m(\d+)",\s*"([^"]+)"', raw)
    js = open(os.path.join(ROOT, "src", "mapspawns.js"), encoding="utf-8").read()
    gms = json.loads(re.search(r"const MOB_GMS = (\{[^}]*\})", js).group(1))
    return rows, gms


def base_name(n):
    return re.sub(r"\s*\(.*\)\s*$", "", n).strip()


_lists = {}
def find_by_name(name):
    """(version, id) of the first GMS monster with this name"""
    key = name.lower()
    for v in VERSIONS:
        if v not in _lists:
            lst = get_json(API.format(v=v) + "/mob") or []
            by = {}
            for m in lst:
                nm = str(m.get("name", "")).strip().lower()
                if nm and nm not in by:
                    by[nm] = m.get("id")
            _lists[v] = by
        if key in _lists[v]:
            return v, _lists[v][key]
    return None, None


def gif_frames(v, gid, anim):
    b = get(f"{API.format(v=v)}/mob/{gid}/render/{anim}?bgColor=")
    if not b:
        return None
    try:
        im = Image.open(io.BytesIO(b))
    except Exception:
        return None
    out = []
    try:
        for k in range(getattr(im, "n_frames", 1)):
            im.seek(k)
            out.append((im.convert("RGBA"), max(30, int(im.info.get("duration", 100) or 100))))
    except EOFError:
        pass
    return out or None


def png_frame(v, gid, anim, k):
    b = get(f"{API.format(v=v)}/mob/{gid}/render/{anim}/{k}")
    try:
        return Image.open(io.BytesIO(b)).convert("RGBA") if b else None
    except Exception:
        return None


def same_shape(png, gif_crop):
    """does this soft-edged PNG frame show the same picture as this (cropped) GIF frame?"""
    if abs(png.width - gif_crop.width) > 1 or abs(png.height - gif_crop.height) > 1:
        return 0
    w, h = min(png.width, gif_crop.width), min(png.height, gif_crop.height)
    a = png.getchannel("A").crop((0, 0, w, h)).point(lambda t: 255 if t > 127 else 0).tobytes()
    b = gif_crop.getchannel("A").crop((0, 0, w, h)).tobytes()
    return sum(1 for x, y in zip(a, b) if x == y) / max(1, w * h)


def locate(png, fr):
    """(colour difference, (x, y)) of the best place for this PNG on the GIF's canvas, by colour: for glows and fade-outs, of which a GIF only keeps some of the pixels"""
    rgb, mask = fr.convert("RGB"), fr.getchannel("A")
    spots = [(x, y) for y in range(fr.height - png.height + 1) for x in range(fr.width - png.width + 1)]
    def diff(at):
        c = Image.new("RGBA", fr.size)
        c.paste(png, at)
        return ImageStat.Stat(ImageChops.difference(c.convert("RGB"), rgb).convert("L"), mask).mean[0]
    return min(((diff(at), at) for at in spots), default=(255, None))


def animation(v, gid, info, names):
    books = (info or {}).get("framebooks") or {}
    order = [a for a in names if books.get(a, 0) >= 2] + [a for a in names if books.get(a, 0) == 1]
    for anim in order:
        frames = gif_frames(v, gid, anim)   # lined up on one canvas, with timings (may repeat frames back and forth)
        if not frames:
            continue
        pngs = [png_frame(v, gid, anim, k) for k in range(books[anim])]
        pngs = [p for p in pngs if p]
        good = []
        for k, (fr, ms) in enumerate(frames):
            box = fr.getbbox()
            best, score = None, 0.97
            if box:
                crop = fr.crop(box)
                for p in pngs:
                    sc = same_shape(p, crop)
                    if sc > score:
                        best, score = p, sc
            if not best and box:
                (d, at), p = min(((locate(p, fr), p) for p in ([pngs[k]] if len(pngs) == len(frames) else pngs)), key=lambda t: t[0])
                if d < 20:
                    best, box = p, at
            if best:   # the PNG keeps soft edges and fade-outs that a GIF can't hold
                c = Image.new("RGBA", fr.size)
                c.paste(best, (box[0], box[1]))
                good.append((c, ms))
            else:
                good.append((fr, ms))
        return anim, good
    return None, None


def origin(v, gid, anim):
    """the monster's anchor point (feet) in frame 0 of this animation, from the game data; follows a monster's link to another one's pictures"""
    wz = f"https://maplestory.io/api/wz/{v}/Mob/{str(gid).zfill(7)}.img"
    j = get_json(f"{wz}/{anim}/0/origin")
    if not (j and j.get("value")):
        l = get_json(f"{wz}/info/link")
        if l and l.get("value"):
            j = get_json(f"https://maplestory.io/api/wz/{v}/Mob/{str(l['value']).zfill(7)}.img/{anim}/0/origin")
    return j and j.get("value")


def anchor(v, gid, anim, first):
    """the anchor point inside the cropped strip frames ([x, y]), so idle and death line up on the same spot; None when unknown"""
    o, png = origin(v, gid, anim), png_frame(v, gid, anim, 0)
    fb, pb = first.getbbox(), png.getbbox() if png else None
    if not (o and fb and pb):
        return None
    return [fb[0] - pb[0] + o["x"], fb[1] - pb[1] + o["y"]]


def crop_strip(frames):
    """equal-size frames cropped to the area the animation uses; None when empty"""
    boxes = [f.getbbox() for f, _ in frames]
    boxes = [b for b in boxes if b]
    if not boxes:
        return None
    x0 = min(b[0] for b in boxes); y0 = min(b[1] for b in boxes)
    x1 = max(b[2] for b in boxes); y1 = max(b[3] for b in boxes)
    w, h = x1 - x0, y1 - y0
    return w, h, [f.crop((x0, y0, x1, y1)) for f, _ in frames], [ms for _, ms in frames]


def main():
    rows, gms = site_monsters()
    strips = []   # (mob id, key, w, h, imgs, delays)
    anchors = {}   # (mob id, key) -> [x, y] of the monster's feet in its strip frames
    missing = []
    for mid, name in rows:
        b = base_name(name)
        g = str(gms.get(b, ""))   # GMS id, "version:id" for monsters v83 doesn't have, or "region/version:id" (MCW = Classic World itself)
        v, gid = (g.split(":") if ":" in g else ("83", g)) if g else find_by_name(b)
        if v and "/" not in v:
            v = "GMS/" + v
        if not gid:
            missing.append(f"m{mid} {name}: not on maplestory.io")
            continue
        info = get_json(f"{API.format(v=v)}/mob/{gid}")
        got = 0
        for key, names in (("i", IDLE), ("d", DEATH)):
            anim, frames = animation(v, gid, info, names)
            s = crop_strip(frames) if frames else None
            if s:
                strips.append((mid, key) + s)
                got += 1
                o = anchor(v, gid, anim, s[2][0])
                if o:
                    o[0] += SHIFT.get((mid, key), 0)
                    anchors[(mid, key)] = o
        print(f"m{mid} {name}: {v} {gid}, {got} animations", flush=True)
        if got < 2:
            missing.append(f"m{mid} {name}: {got}/2 animations")

    if len(strips) < len(rows):   # far too little came back: keep the old sheet
        print("Too few animations; keeping the old sheet.", file=sys.stderr)
        print("\n".join(missing), file=sys.stderr)
        sys.exit(1)

    # shelf packing: tallest strips first, rows of SHEET_W wide
    order = sorted(strips, key=lambda s: (-s[3], -s[2] * len(s[4])))
    x = y = row_h = 0
    pos = []
    for s in order:
        sw = (s[2] + GAP) * len(s[4])
        if x and x + sw > SHEET_W:
            y += row_h + GAP; x = row_h = 0
        pos.append((s, x, y))
        x += sw; row_h = max(row_h, s[3])
    W = max(max(px + (s[2] + GAP) * len(s[4]) for s, px, _ in pos), 1)
    H = y + row_h
    sheet = Image.new("RGBA", (W, H))
    meta = {}
    for (mid, key, w, h, imgs, delays), px, py in pos:
        for k, im in enumerate(imgs):
            sheet.paste(im, (px + k * (w + GAP), py))
        meta.setdefault(mid, {})[key] = [px, py, w, h, delays]
        if (mid, key) in anchors:
            meta[mid][key + "o"] = anchors[(mid, key)]
        if key == "d":   # "dh": the last death frame still mostly there (later ones fade out)
            cnt = [sum(1 for v in im.getchannel("A").getdata() if v > 128) for im in imgs]
            ref = sorted(cnt)[len(cnt) // 2] or 1
            dh = max(k for k, c in enumerate(cnt) if c >= 0.6 * ref)
            if dh != len(imgs) - 1: meta[mid]["dh"] = dh

    os.makedirs(OUT_DIR, exist_ok=True)
    sheet.save(os.path.join(OUT_DIR, "sprites.webp"), "WEBP", lossless=True, quality=100, method=6)
    out = {"gap": GAP, "t": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%MZ"), "W": W, "H": H,
           "m": {k: meta[k] for k in sorted(meta, key=int)}}
    with open(os.path.join(OUT_DIR, "sprites.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    with open(os.path.join(OUT_DIR, "missing.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(missing) + ("\n" if missing else ""))
    print(f"Sheet {W}x{H}, {len(meta)} monsters, {os.path.getsize(os.path.join(OUT_DIR, 'sprites.webp')) // 1024} KB")
    if missing:
        print("Missing:\n" + "\n".join(missing))
    pics()


def pics():
    """mobs/pic/<id>.png: the first idle frame, 3x as large, for the monster pages (src/pages.js) and their link previews."""
    d = os.path.join(OUT_DIR, "pic")
    os.makedirs(d, exist_ok=True)
    sheet = Image.open(os.path.join(OUT_DIR, "sprites.webp")).convert("RGBA")
    with open(os.path.join(OUT_DIR, "sprites.json"), encoding="utf-8") as f:
        for mid, a in json.load(f)["m"].items():
            if "i" in a:
                x, y, w, h = a["i"][:4]
                sheet.crop((x, y, x + w, y + h)).resize((w * 3, h * 3), Image.NEAREST).save(os.path.join(d, mid + ".png"), optimize=True)


if __name__ == "__main__":
    pics() if "--pics" in sys.argv else main()   # --pics: only the still pictures, from the sheet that is there
