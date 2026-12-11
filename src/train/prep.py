# the site's tessTip preprocessing: grayscale, inverted, scaled so the line pitch is ~48px (pitch guessed from the width)
import sys
from PIL import Image
def prep(path, out):
    im = Image.open(path).convert("RGB"); w = im.width
    est = 16 * max(0.6, w / 260); s = max(0.8, min(5, 48 / est))
    g = im.convert("L").point(lambda v: 255 - v).resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    g.save(out)
if __name__ == "__main__": prep(sys.argv[1], sys.argv[2])
