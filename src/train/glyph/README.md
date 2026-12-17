# Glyph matcher (glyph.js + glyphs.txt)

Reads the stat window's value strips by comparing each character with learned pictures of the game's digits/brackets/%/-/+/.
Used as an extra vote: phone path (photoStat, wins only together with an agreeing Tesseract read) and PC path (tessStat:
Tesseract + glyph agreeing outvote the pixel reader). Off: `window.__glyphOff = 1`.

Retrain (after new debug photos):
1. `MOBILE=1 DUMP=/tmp/cap_mob.json node cap.js <siteDir>` (cap.js = eval_photos.js that also saves the first black/white strip per cell)
2. `python3 -I dumpcells.py` -> /tmp/gl/cells.json (uses glyph2.py's labelling: only cells whose Tesseract read matches the truth)
3. `node gtrain.js /tmp/gl/cells.json cv` (leave-one-report-out check) or `node gtrain.js /tmp/gl/cells.json build ../../glyphs.txt`
Ship rule: MOBILE eval_photos.js must not get worse.
