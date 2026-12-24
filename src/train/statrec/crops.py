"""Pictures for reading the debug photos by eye (Claude labels them into truth.json): the left (pink) column of every photo's
stat window, 6 photos per picture, numbered like meta.json. usage: python3 crops.py <dump dir with meta.json> <out dir> [blue]
blue: the right column (Attack .. Jump) instead"""
import json, sys, os
from PIL import Image, ImageDraw
m = json.load(open(os.path.join(sys.argv[1], "meta.json"))); out = sys.argv[2]; blue = len(sys.argv) > 3; os.makedirs(out, exist_ok=True)
crops = []
for i, x in enumerate(m):
    im = Image.open(x["path"]); k = max(im.size) / 2200 if max(im.size) > 2300 else 1
    c = x.get("corners") or [[0, 0], [im.width / k, 0], [im.width / k, im.height / k], [0, im.height / k]]
    xs = [p[0] * k for p in c]; ys = [p[1] * k for p in c]; x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys); w, h = x1 - x0, y1 - y0
    box = (int(x0 + 0.45 * w), int(y0 + 0.05 * h), int(x1 + 0.05 * w), int(y0 + 0.8 * h)) if blue else (int(x0 - 0.05 * w), int(y0 + 0.05 * h), int(x0 + 0.5 * w), int(y0 + 0.62 * h))
    cr = im.crop(box); cr = cr.resize((520, max(1, int(520 * cr.height / max(1, cr.width)))))
    d = ImageDraw.Draw(cr); d.rectangle((0, 0, 40, 14), fill=(255, 255, 0)); d.text((2, 1), "#%d" % i, fill=(0, 0, 0)); crops.append(cr)
for g in range(0, len(crops), 6):
    grp = crops[g:g + 6]; hh = max(c.height for c in grp); o = Image.new("RGB", (3 * 520, 2 * hh), (255, 255, 255))
    for j, c in enumerate(grp): o.paste(c, ((j % 3) * 520, (j // 3) * hh))
    o.save(os.path.join(out, "c%02d.jpg" % (g // 6)), quality=88)
print(len(crops), "photos ->", out)
