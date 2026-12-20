# Builds NAME_FONT for ocr.js: the game draws names in Arial 12 px without smoothing, so every letter is rendered from Arial
# (FreeType, mono) and written as [row offset from the capitals' top, "rows"]. Prints the JSON to paste over NAME_FONT.
# usage: python3 -I genfont.py <Arial.TTF>   (Arial: corefonts arial32.exe from sourceforge, unpacked with cabextract)
import json, sys
from PIL import Image, ImageDraw, ImageFont
F = ImageFont.truetype(sys.argv[1], 12)
def glyph(ch):
    im = Image.new('1', (30, 24), 1); d = ImageDraw.Draw(im); d.fontmode = '1'; d.text((5, 4), ch, font=F, fill=0)
    px = [[im.getpixel((x, y)) == 0 for x in range(30)] for y in range(24)]
    ys = [y for y in range(24) if any(px[y])]; xs = [x for x in range(30) if any(px[y][x] for y in range(24))]
    return ys[0], '|'.join(''.join('#' if px[y][x] else '.' for x in range(xs[0], xs[-1] + 1)) for y in range(ys[0], ys[-1] + 1))
top = glyph('H')[0]
out = {ch: [glyph(ch)[0] - top, glyph(ch)[1]] for ch in 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'}
out['t'] = [0, '.#.|.#.|###|.#.|.#.|.#.|.#.|.#.|.##']   # the game's "t" sits one row lower than FreeType draws it
print(json.dumps(out, separators=(',', ':')))
