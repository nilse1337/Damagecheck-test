# Name font (PC stat window)

The CHARACTER STAT window draws the name in **Arial 12 px without smoothing** (checked letter by letter against 26 debug
scans, 20 Dec 2026: 33 of 36 letters seen were pixel-identical; "t" sits one row lower and "d" also comes with a flat
bottom, both in `ocr.js`).

`ocr.js` uses it two ways:
- `nameNative`: a sharp capture (the game's pixels blown up by a whole number, 1×, 2×, 3×…) is shrunk back to one dot per
  font pixel, then a beam search tries every spelling (letters may touch or overlap a dot, like "yt", "fy") and keeps the one
  that redraws the ink best. Used when it fits within 6 % of the ink (`readName.native`); the bar can't override it.
- the older shape matcher (`readName`'s grid) for blurry/stretched captures, now with these real letter shapes.

Rebuild NAME_FONT: `python3 -I genfont.py <Arial.TTF>` and paste the output over `NAME_FONT` in `ocr.js`.

Test: `node ../../test/eval_names.js <siteDir> <damagecheck-debug clone>` (truth: `../../test/name_truth.json`, folder →
name as the stat window shows it). 20 Dec 2026: 8/28 → 25/28 names right (the 3 left: two captures with smoothed text,
one with the mouse pointer over the name).
