#!/usr/bin/env python3
"""The two game maps of the Christmas style (the town at the bottom and the snowy islands) as webp, a third of the size of the PNG from maplestory.io. Same size in pixels: style2.js and the CSS cut pieces out of it.
Run by hand (needs Pillow): python3 scripts/build_xmasmaps.py -> xmastown.webp, xmashill.webp."""
import io, os, urllib.request
from PIL import Image
for name, i in (("xmastown", 209080000), ("xmashill", 209000001)):
    r = urllib.request.Request(f"https://maplestory.io/api/GMS/83/map/{i}/render/plain", headers={"User-Agent": "Mozilla/5.0"})
    Image.open(io.BytesIO(urllib.request.urlopen(r, timeout=60).read())).convert("RGBA").save(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", name + ".webp"), quality=82, method=6)
